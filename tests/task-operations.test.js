const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { ReminderService } = require('../src/application/reminder-service');
const { ChinaWorkdayScheduleRepository } = require('../src/infrastructure/china-workday-schedule-repository');
const { TaskDocumentRepository } = require('../src/infrastructure/task-document-repository');
const { TaskOperations } = require('../src/infrastructure/task-operations');

test('Task operations return persisted views and preserve unrelated text on close and restore', async (t) => {
  const markdown = '- [ ] First [start::2026-11-03]\r\n[note]\r\nKeep this text.\r\n[/note]\r\nUnknown text\r\n';
  const { operations, repository, events } = await createFixture(t, { 'work.md': markdown });
  const active = await operations.load('active');

  assert.deepEqual(await operations.toggle('active', active.ungroupedItems[0].reference), emptyView());
  assert.equal(await repository.read('work.md'), markdown.replace(
    '- [ ] First [start::2026-11-03]',
    '- [x] First [start::2026-11-03] [completion::2026-11-03]'
  ));
  const completed = await operations.load('completed');
  const restored = await operations.toggle('active', completed.groups[0].items[0].reference);

  assert.equal(restored.ungroupedItems[0].text, 'First');
  assert.equal(await repository.read('work.md'), markdown);
  assert.deepEqual(Reflect.ownKeys(restored).sort(), ['groups', 'ungroupedItems']);
  assert.deepEqual(events, []);
});

for (const [style, newline] of [['LF', '\n'], ['CRLF', '\r\n'], ['CR', '\r']]) {
  test(`Task operations isolate identical named Tasks and preserve UTF-8 and ${style} bytes on close and restore`, async (t) => {
    const taskLine = '- [ ] 相同任务 [start::2026-11-03]';
    const markdown = [
      'Unknown UTF-8：café 🙂', taskLine, '[note]', '备注：保持原样。',
      '[/note]', 'Unknown tail：不要改。', ''
    ].join(newline);
    const otherMarkdown = ['Other UTF-8：文件 é', taskLine, 'Other unknown：不要改。', ''].join('\r\n');
    const { operations, repository, directory, events } = await createFixture(t, {
      'other.md': otherMarkdown,
      'work.md': markdown
    });
    const targetPath = path.join(directory, 'work.md');
    const otherPath = path.join(directory, 'other.md');
    const originalTargetBytes = await fs.readFile(targetPath);
    const originalOtherBytes = await fs.readFile(otherPath);
    const write = t.mock.method(repository, 'write');
    const active = await operations.load('active');
    const target = active.ungroupedItems.find((item) => item.reference.taskDocumentName === 'work.md');
    const other = active.ungroupedItems.find((item) => item.reference.taskDocumentName === 'other.md');
    assert.equal(target.text, other.text);
    assert.equal(target.reference.lineNumber, 2);
    assert.equal(other.reference.lineNumber, target.reference.lineNumber);
    const closedMarkdown = markdown.replace(
      taskLine,
      '- [x] 相同任务 [start::2026-11-03] [completion::2026-11-03]'
    );

    const closed = await operations.toggle('active', target.reference);

    assert.deepEqual(write.mock.calls.map((call) => call.arguments), [['work.md', closedMarkdown]]);
    assert.deepEqual(await fs.readFile(targetPath), Buffer.from(closedMarkdown, 'utf8'));
    assert.deepEqual(await fs.readFile(otherPath), originalOtherBytes);
    assert.equal(await repository.read('work.md'), closedMarkdown);
    assert.deepEqual(closed.ungroupedItems.map((item) => item.reference.taskDocumentName), ['other.md']);
    assert.equal(closed.ungroupedItems[0].completed, false);

    const completed = await operations.load('completed');
    assert.equal(completed.groups.length, 1);
    assert.equal(completed.groups[0].items.length, 1);
    const completedTarget = completed.groups[0].items[0];
    assert.equal(completedTarget.reference.taskDocumentName, 'work.md');
    assert.equal(completedTarget.reference.expectedCompleted, true);
    const restored = await operations.toggle('active', completedTarget.reference);

    assert.deepEqual(write.mock.calls.map((call) => call.arguments), [
      ['work.md', closedMarkdown], ['work.md', markdown]
    ]);
    assert.deepEqual(await fs.readFile(targetPath), originalTargetBytes);
    assert.deepEqual(await fs.readFile(otherPath), originalOtherBytes);
    assert.equal(await repository.read('work.md'), markdown);
    assert.deepEqual(restored.ungroupedItems.map((item) => item.reference.taskDocumentName).sort(), [
      'other.md', 'work.md'
    ]);
    assert.equal(restored.ungroupedItems.every((item) => item.completed === false), true);
    assert.deepEqual(Reflect.ownKeys(restored).sort(), ['groups', 'ungroupedItems']);
    assert.deepEqual(events, []);
  });
}

test('a direct reference without a Task Document name writes neither file and recovers the actual view', async (t) => {
  const diagnostics = t.mock.method(console, 'error', () => {});
  const { operations, repository, directory, events } = await createFixture(t, {
    'other.md': '- [ ] 相同任务 [start::2026-11-03]\r\nUnknown：保持。\r\n',
    'work.md': '- [ ] 相同任务 [start::2026-11-03]\nUnknown：保持。\n'
  });
  const targetPath = path.join(directory, 'work.md');
  const otherPath = path.join(directory, 'other.md');
  const originalTargetBytes = await fs.readFile(targetPath);
  const originalOtherBytes = await fs.readFile(otherPath);
  const read = t.mock.method(repository, 'read');
  const write = t.mock.method(repository, 'write');
  const reference = { lineNumber: 1, expectedCompleted: false };

  const recovered = await operations.toggle('active', reference);

  assert.deepEqual(read.mock.calls[0].arguments, [undefined]);
  assert.equal(write.mock.calls.length, 0);
  assert.deepEqual(await fs.readFile(targetPath), originalTargetBytes);
  assert.deepEqual(await fs.readFile(otherPath), originalOtherBytes);
  assert.deepEqual(recovered.ungroupedItems.map((item) => item.reference.taskDocumentName).sort(), [
    'other.md', 'work.md'
  ]);
  assert.equal(recovered.ungroupedItems.every((item) => item.completed === false), true);
  assert.deepEqual(events, [{ type: 'error', payload: { code: 'REMINDER_TOGGLE_FAILED', reference } }]);
  assert.equal(diagnostics.mock.calls[0].arguments[0], 'Unable to toggle reminder.');
  assert.ok(diagnostics.mock.calls[0].arguments[1] instanceof TypeError);
});

for (const [repeat, anchor, next] of [
  ['week', '2026-11-03', '2026-11-10'],
  ['month', '2026-10-31', '2026-11-30'],
  ['workday:2', '2026-11-02', '2026-11-04']
]) {
  test(`Task operations persist ${repeat} Recurring Close without completion`, async (t) => {
    const { operations, repository, events } = await createFixture(t, {
      'work.md': `- [ ] Repeat [start::${anchor}] [repeat::${repeat}]\n`
    });
    const active = await operations.load('active');

    await operations.toggle('active', active.ungroupedItems[0].reference);

    assert.equal(await repository.read('work.md'), `- [ ] Repeat [start::${next}] [repeat::${repeat}]\n`);
    assert.deepEqual(events, []);
  });
}

for (const [markdown, reference, code] of [
  ['- [x] Changed', taskReference(), 'REMINDER_TOGGLE_FAILED'],
  ['- [ ] Repeat [start::2026-11-03] [repeat::workday:0]', taskReference(), 'RECURRENCE_REPEAT_MARKER_INVALID'],
  ['- [ ] Repeat [start::invalid] [repeat::week]', taskReference(), 'RECURRENCE_START_MARKER_INVALID'],
  ['- [ ] Repeat [start::2026-11-03] [repeat::workday:9]', taskReference(), 'WORKDAY_SCHEDULE_EXHAUSTED'],
  ['- Main\n    - [ ] Repeat [start::2026-11-03] [repeat::week]', taskReference(2), 'RECURRENCE_TASK_NOT_INDEPENDENT']
]) {
  test(`Task operations reject ${code} without changing the document`, async (t) => {
    const diagnostics = t.mock.method(console, 'error', () => {});
    const { operations, repository, events } = await createFixture(t, { 'work.md': markdown });
    await operations.load('active');

    const view = await operations.toggle('active', reference);

    assert.equal(await repository.read('work.md'), markdown);
    assert.deepEqual(events, [{ type: 'error', payload: { code, reference } }]);
    assert.deepEqual(Reflect.ownKeys(view).sort(), ['groups', 'ungroupedItems']);
    assert.equal(diagnostics.mock.calls[0].arguments[0], 'Unable to toggle reminder.');
  });
}

test('write failures map raw Node codes to REMINDER_TOGGLE_FAILED and recover actual disk content', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]'
  });
  t.mock.method(repository, 'write', async () => {
    throw Object.assign(new Error('private write details'), { code: 'EACCES' });
  });

  const view = await operations.toggle('active', taskReference());

  assert.equal(view.ungroupedItems[0].completed, false);
  assert.equal(await repository.read('work.md'), '- [ ] First [start::2026-11-03]');
  assert.deepEqual(events, [{ type: 'error', payload: { code: 'REMINDER_TOGGLE_FAILED', reference: taskReference() } }]);
  assert.equal(JSON.stringify(events).includes('private write details'), false);
});

test('a removed target document maps ENOENT to REMINDER_TOGGLE_FAILED and reloads the remaining disk state', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, directory, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]'
  });
  await fs.unlink(path.join(directory, 'work.md'));

  assert.deepEqual(await operations.toggle('active', taskReference()), emptyView());
  assert.deepEqual(events, [{ type: 'error', payload: { code: 'REMINDER_TOGGLE_FAILED', reference: taskReference() } }]);
});

test('concurrent toggles on the same Task Document are serialized without losing updates', async (t) => {
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]\n- [ ] Second [start::2026-11-03]\n'
  });
  const write = repository.write.bind(repository);
  t.mock.method(repository, 'write', async (name, markdown) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return write(name, markdown);
  });

  await Promise.all([
    operations.toggle('active', taskReference(1)),
    operations.toggle('active', taskReference(2))
  ]);

  const saved = await repository.read('work.md');
  assert.match(saved, /^- \[x\] First/m);
  assert.match(saved, /^- \[x\] Second/m);
  assert.deepEqual(events, []);
});

test('a partial write failure returns the content actually left on disk, not the planned update', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]'
  });
  const write = repository.write.bind(repository);
  t.mock.method(repository, 'write', async (name) => {
    await write(name, '- [ ] Partial [start::2026-11-03]');
    throw new Error('write stopped after changing disk');
  });

  const view = await operations.toggle('active', taskReference());

  assert.equal(view.ungroupedItems[0].text, 'Partial');
  assert.equal(await repository.read('work.md'), '- [ ] Partial [start::2026-11-03]');
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'REMINDER_TOGGLE_FAILED', reference: taskReference() }
  }]);
});

test('successful write followed by failed readback is a load error without a Task target', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]'
  });
  t.mock.method(repository, 'readAll', async () => { throw new Error('readback failed'); });

  assert.deepEqual(await operations.toggle('active', taskReference()), emptyView());
  assert.match(await repository.read('work.md'), /^- \[x\] First/);
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'REMINDER_LOAD_FAILED', reference: undefined }
  }]);
});

test('operation error takes priority over failed recovery and both failures are diagnosed', async (t) => {
  const diagnostics = t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]'
  });
  t.mock.method(repository, 'write', async () => {
    throw Object.assign(new Error('write failed'), { code: 'EIO' });
  });
  t.mock.method(repository, 'readAll', async () => { throw new Error('recovery failed'); });

  assert.deepEqual(await operations.toggle('active', taskReference()), emptyView());
  assert.deepEqual(events, [{ type: 'error', payload: { code: 'REMINDER_TOGGLE_FAILED', reference: taskReference() } }]);
  assert.deepEqual(diagnostics.mock.calls.map((call) => call.arguments[0]), [
    'Unable to toggle reminder.', 'Unable to load reminders.'
  ]);
});

test('plain load preserves readable documents and publishes partial-load and directory-load errors', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]', 'broken.md': '- [ ] Hidden'
  });
  failDocumentRead(t, repository, 'broken.md');

  const view = await operations.load('active');

  assert.equal(view.ungroupedItems[0].text, 'First');
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['broken.md'] }
  }]);

  events.length = 0;
  t.mock.method(repository, 'readAll', async () => {
    throw Object.assign(new Error('missing tasks dir'), { code: 'ENOENT' });
  });
  assert.deepEqual(await operations.load('active'), emptyView());
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'REMINDER_LOAD_FAILED', documentNames: undefined }
  }]);
});

test('toggle partial readback errors omit document names from the existing event', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]', 'broken.md': '- [ ] Hidden'
  });
  failDocumentRead(t, repository, 'broken.md');

  assert.deepEqual(await operations.toggle('active', taskReference()), emptyView());
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'TASK_DOCUMENT_LOAD_FAILED', reference: undefined }
  }]);
});

test('plain load failure returns an empty view and publishes REMINDER_LOAD_FAILED', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t);
  t.mock.method(repository, 'readAll', async () => { throw new Error('directory unavailable'); });

  assert.deepEqual(await operations.load('active'), emptyView());
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'REMINDER_LOAD_FAILED', documentNames: undefined }
  }]);
});

test('Reload refreshes Task Document names before publishing success and returning', async (t) => {
  const { operations, events, menus, directory } = await createFixture(t);
  await fs.writeFile(path.join(directory, 'new.md'), '- [ ] Added [start::2026-11-03]');

  const view = await operations.reload('active');

  assert.equal(view.ungroupedItems[0].text, 'Added');
  assert.deepEqual(menus, [['new.md']]);
  assert.deepEqual(events, [{ type: 'changed' }]);
});

for (const errorCode of [null, 'WORKDAY_SCHEDULE_INVALID']) {
  test(`Reload waits for the menu before publishing ${errorCode || 'success'} or returning`, async (t) => {
    t.mock.method(console, 'error', () => {});
    const menuStarted = deferred();
    const menuFinished = deferred();
    const events = [];
    const { operations, schedulePath } = await createFixture(t, {}, {
      notifyChanged: () => events.push('changed'),
      notifyOperationError: (payload) => events.push(payload.code),
      refreshTaskDocumentMenu: async () => {
        menuStarted.resolve();
        await menuFinished.promise;
        events.push('menu');
      }
    });
    if (errorCode) {
      await fs.writeFile(schedulePath, '[]');
    }
    const result = operations.reload('active').then((view) => {
      events.push('returned');
      return view;
    });
    await menuStarted.promise;
    assert.deepEqual(events, []);

    menuFinished.resolve();
    assert.deepEqual(await result, emptyView());
    assert.deepEqual(events, ['menu', errorCode || 'changed', 'returned']);
  });
}

test('Reload publishes partial document failures with names after updating the menu', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events, menus } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]', 'broken.md': '- [ ] Hidden'
  });
  failDocumentRead(t, repository, 'broken.md');

  const view = await operations.reload('active');

  assert.equal(view.ungroupedItems[0].text, 'First');
  assert.deepEqual(menus[0].slice().sort(), ['broken.md', 'work.md']);
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['broken.md'] }
  }]);
});

test('Reload workday errors take priority while preserving failed document names', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events, schedulePath } = await createFixture(t, {
    'work.md': '- [ ] First [start::2026-11-03]', 'broken.md': '- [ ] Hidden'
  });
  failDocumentRead(t, repository, 'broken.md');
  await fs.writeFile(schedulePath, '[]');

  const view = await operations.reload('active');

  assert.equal(view.ungroupedItems[0].text, 'First');
  assert.deepEqual(events, [{
    type: 'error',
    payload: { code: 'WORKDAY_SCHEDULE_INVALID', documentNames: ['broken.md'] }
  }]);
});

test('workday cache changes only on Reload and recovers after an explicit successful Reload', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, schedulePath, events } = await createFixture(t, {
    'work.md': '- [ ] Repeat [start::2026-11-02] [repeat::workday]'
  });
  await operations.load('active');
  await fs.writeFile(schedulePath, '[]');
  const cached = await operations.load('active');

  const advanced = await operations.toggle('active', cached.ungroupedItems[0].reference);
  assert.equal(advanced.ungroupedItems[0].scheduleAnchor, '2026-11-03');
  await operations.reload('active');
  await fs.writeFile(schedulePath, '["2026-11-03","2026-11-04","2026-11-05"]');
  const blocked = await operations.toggle('active', advanced.ungroupedItems[0].reference);
  assert.equal(blocked.ungroupedItems[0].scheduleAnchor, '2026-11-03');
  await operations.reload('active');
  assert.deepEqual(await operations.toggle('active', blocked.ungroupedItems[0].reference), emptyView());
  assert.deepEqual(events.map((event) => event.type), ['error', 'error', 'changed']);
  assert.equal(events[0].payload.code, 'WORKDAY_SCHEDULE_INVALID');
  assert.equal(events[1].payload.code, 'WORKDAY_SCHEDULE_INVALID');
});

test('cold workday toggle retains its existing failure then loads the schedule during recovery', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { operations, repository, events } = await createFixture(t, {
    'work.md': '- [ ] Repeat [start::2026-11-02] [repeat::workday]'
  });

  const recovered = await operations.toggle('active', taskReference());

  assert.equal(recovered.ungroupedItems[0].scheduleAnchor, '2026-11-02');
  assert.equal(events[0].payload.code, 'WORKDAY_SCHEDULE_INVALID');
  await operations.toggle('active', recovered.ungroupedItems[0].reference);
  assert.equal(await repository.read('work.md'), '- [ ] Repeat [start::2026-11-03] [repeat::workday]');
  assert.equal(events.length, 1);
});

test('a menu callback failure propagates without success-shaped fallback or notification', async (t) => {
  const failure = new Error('menu callback failed');
  const { operations, events } = await createFixture(t, {}, {
    refreshTaskDocumentMenu: async () => { throw failure; }
  });

  await assert.rejects(operations.reload('active'), (error) => error === failure);
  assert.deepEqual(events, []);
});

async function createFixture(t, documents = {}, callbacks = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-operations-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const directory = path.join(root, 'tasks');
  await fs.mkdir(directory);
  for (const [name, markdown] of Object.entries(documents)) {
    await fs.writeFile(path.join(directory, name), markdown, 'utf8');
  }
  const schedulePath = path.join(root, 'china-workdays.json');
  await fs.writeFile(schedulePath, '["2026-11-03","2026-11-04","2026-11-05"]');
  const repository = new TaskDocumentRepository(directory);
  const reminderService = new ReminderService(
    repository, () => new Date(2026, 10, 3), new ChinaWorkdayScheduleRepository(schedulePath)
  );
  const events = [];
  const menus = [];
  const operations = new TaskOperations({
    reminderService,
    notifyChanged: () => {
      assert.equal(menus.length > 0, true);
      events.push({ type: 'changed' });
    },
    notifyOperationError: (payload) => events.push({ type: 'error', payload }),
    refreshTaskDocumentMenu: async () => menus.push(await reminderService.listTaskDocuments()),
    ...callbacks
  });
  return { operations, repository, events, menus, directory, schedulePath };
}

function taskReference(lineNumber = 1) {
  return { taskDocumentName: 'work.md', lineNumber, expectedCompleted: false };
}

function emptyView() {
  return { groups: [], ungroupedItems: [] };
}

function failDocumentRead(t, repository, failedName) {
  const read = repository.read.bind(repository);
  t.mock.method(repository, 'read', async (name) => {
    if (name === failedName) {
      throw new Error('document unavailable');
    }
    return read(name);
  });
}

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}
