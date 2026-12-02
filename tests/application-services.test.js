const assert = require('node:assert/strict');
const test = require('node:test');
const { ReminderService } = require('../src/application/reminder-service');
const { SettingsService } = require('../src/application/settings-service');
const { DEFAULT_SETTINGS } = require('../src/domain/settings');

test('combines the four views across Task Documents and qualifies actionable references', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'work.md', markdown: '- [ ] Ready [start::2026-09-08]\n- [ ] Future [start::2026-09-09]' },
    { name: 'home.md', markdown: '- [ ] Inbox\n- [x] Done [completion::2026-09-08]' }
  ]), () => new Date(2026, 8, 8));

  const active = (await service.load('active')).view.ungroupedItems;
  const upcoming = (await service.load('upcoming')).view.ungroupedItems;
  const inbox = (await service.load('inbox')).view.ungroupedItems;
  assert.deepEqual(active.map((item) => item.text), ['Ready']);
  assert.deepEqual(upcoming.map((item) => item.text), ['Future']);
  assert.deepEqual(inbox.map((item) => item.text), ['Inbox']);
  assert.equal(active[0].reference.taskDocumentName, 'work.md');
  assert.equal(upcoming[0].reference.taskDocumentName, 'work.md');
  assert.equal(inbox[0].reference.taskDocumentName, 'home.md');
  const done = (await service.load('completed', 'type')).view.ungroupedItems[0];
  assert.equal(done.text, 'Done');
  assert.equal(done.reference.taskDocumentName, 'home.md');
});

test('qualifies Sub-task references in every view without making Main Task context actionable', async () => {
  const service = new ReminderService(createTaskDocumentRepository([{
    name: 'work.md',
    markdown: [
      '## Project', '- Main',
      '    - [ ] Ready [start::2026-09-08]',
      '    - [ ] Future [start::2026-09-09]',
      '    - [ ] Inbox',
      '    - [x] Done [completion::2026-09-08]'
    ].join('\n')
  }]), () => new Date(2026, 8, 8));

  for (const [viewName, lineNumber] of [['active', 3], ['upcoming', 4], ['inbox', 5], ['completed', 6]]) {
    const { view, error } = await service.load(viewName);
    assert.equal(error, null);
    assert.equal(view.groups.length, 1);
    const [main, child] = view.groups[0].items;
    assert.equal(main.taskType, 'main-task');
    assert.equal(Object.hasOwn(main, 'reference'), false);
    assert.equal(child.taskType, 'sub-task');
    assert.deepEqual(child.reference, {
      lineNumber, expectedCompleted: viewName === 'completed', taskDocumentName: 'work.md'
    });
  }
});

test('keeps Upcoming Task Document source order across groups', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'one.md', markdown: '## One\n- [ ] First [start::2026-09-09]' },
    { name: 'two.md', markdown: '## Two\n- [ ] Second [start::2026-09-10]' },
    { name: 'three.md', markdown: '## One\n- [ ] Third [start::2026-09-11]' }
  ]), () => new Date(2026, 8, 8));

  const { view: upcoming } = await service.load('upcoming');

  assert.deepEqual(upcoming.groups.map((group) => group.items.map((item) => item.text)), [
    ['First'], ['Second'], ['Third']
  ]);
});

test('returns persisted view after a successful Task toggle', async (t) => {
  const repository = createTaskDocumentRepository([
    { name: 'work.md', markdown: '- [ ] First [start::2026-09-08]' }
  ]);
  const read = t.mock.method(repository, 'read');
  const write = t.mock.method(repository, 'write');
  const service = new ReminderService(repository, () => new Date(2026, 8, 8));
  const { view: active } = await service.load('active');

  const result = await service.toggle('active', active.ungroupedItems[0].reference);

  assert.equal(active.ungroupedItems[0].reference.taskDocumentName, 'work.md');
  assert.deepEqual(read.mock.calls.map((call) => call.arguments), [['work.md']]);
  assert.deepEqual(write.mock.calls.map((call) => call.arguments), [
    ['work.md', '- [x] First [start::2026-09-08] [completion::2026-09-08]']
  ]);
  assert.match(await repository.read('work.md'), /- \[x\] First \[start::2026-09-08\] \[completion::2026-09-08\]/);
  assert.deepEqual(result.view.ungroupedItems.map((item) => item.text), []);
  assert.equal(result.error, null);
});

test('reports an invalid workday count before an unavailable Workday Schedule', async (t) => {
  const repository = createTaskDocumentRepository([
    { name: 'work.md', markdown: '- [ ] Report [start::2026-10-01] [repeat::workday:0]' }
  ]);
  const read = t.mock.method(repository, 'read');
  const write = t.mock.method(repository, 'write');
  const service = new ReminderService(
    repository,
    () => new Date(2026, 9, 1),
    { async read() { throw new Error('schedule unavailable'); } }
  );
  const originalError = console.error;
  console.error = () => {};
  try {
    const { view: active } = await service.load('active');
    const result = await service.toggle('active', active.ungroupedItems[0].reference);

    assert.equal(result.error.code, 'RECURRENCE_REPEAT_MARKER_INVALID');
    assert.equal(result.error.reference.taskDocumentName, 'work.md');
    assert.deepEqual(read.mock.calls.map((call) => call.arguments), [['work.md']]);
    assert.equal(write.mock.calls.length, 0);
    assert.equal(await repository.read('work.md'), '- [ ] Report [start::2026-10-01] [repeat::workday:0]');
    assert.equal(result.view.ungroupedItems[0].reference.taskDocumentName, 'work.md');
  } finally {
    console.error = originalError;
  }
});

test('delegates Task Document listing without changing discovery order or reading content', async (t) => {
  const names = ['z-work.md', '工作.md', 'a-home.md'];
  const repository = createTaskDocumentRepository(names.map((name) => ({ name, markdown: '- [ ] Task' })));
  const list = t.mock.method(repository, 'list');
  const readAll = t.mock.method(repository, 'readAll');
  const read = t.mock.method(repository, 'read');

  assert.deepEqual(await new ReminderService(repository).listTaskDocuments(), names);
  assert.deepEqual(list.mock.calls.map((call) => call.arguments), [[]]);
  assert.equal(readAll.mock.calls.length, 0);
  assert.equal(read.mock.calls.length, 0);
});

test('propagates Task Document listing failures instead of returning an empty list', async (t) => {
  const repository = createTaskDocumentRepository([]);
  const failure = Object.assign(new Error('directory unavailable'), { code: 'EACCES' });
  t.mock.method(repository, 'list', async () => { throw failure; });

  await assert.rejects(new ReminderService(repository).listTaskDocuments(), (error) => error === failure);
});

test('an unnamed adapter load is diagnosed as a load error instead of succeeding', async (t) => {
  const diagnostics = t.mock.method(console, 'error', () => {});
  const repository = {
    read: t.mock.fn(async () => '- [ ] Legacy [start::2026-09-08]'),
    write: t.mock.fn(async () => {})
  };
  const service = new ReminderService(repository, () => new Date(2026, 8, 8));

  assert.deepEqual(await service.load('active'), {
    view: { groups: [], ungroupedItems: [] },
    error: { code: 'REMINDER_LOAD_FAILED' }
  });
  assert.equal(repository.read.mock.calls.length, 0);
  assert.equal(repository.write.mock.calls.length, 0);
  assert.equal(diagnostics.mock.calls.length, 1);
  assert.equal(diagnostics.mock.calls[0].arguments[0], 'Unable to load reminders.');
  assert.ok(diagnostics.mock.calls[0].arguments[1] instanceof TypeError);
});

test('an unnamed adapter listing rejects instead of succeeding with an empty list', async (t) => {
  const repository = {
    read: t.mock.fn(async () => '- [ ] Legacy'),
    write: t.mock.fn(async () => {})
  };

  await assert.rejects(new ReminderService(repository).listTaskDocuments(), TypeError);
  assert.equal(repository.read.mock.calls.length, 0);
  assert.equal(repository.write.mock.calls.length, 0);
});

test('orders combined Completed date groups newest first and undated last', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'one.md', markdown: '- [x] Earlier [completion::2026-08-24]' },
    { name: 'two.md', markdown: '- [x] Later [completion::2026-09-03]\n- [x] No date' }
  ]));

  assert.deepEqual((await service.load('completed', 'date')).view.groups.map((group) => group.title), [
    '2026-09-03', '2026-08-24', 'No recorded date'
  ]);
});

test('operation errors retain failed recovery document names in the explicit result', async (t) => {
  t.mock.method(console, 'error', () => {});
  const reference = { taskDocumentName: 'work.md', lineNumber: 1, expectedCompleted: false };
  const service = new ReminderService({
    async read(name) {
      assert.equal(name, 'work.md');
      return '- [x] Changed';
    },
    async readAll() {
      return { documents: [], failedDocumentNames: ['broken.md'] };
    }
  });

  assert.deepEqual(await service.toggle('active', reference), {
    view: { groups: [], ungroupedItems: [] },
    error: { code: 'REMINDER_TOGGLE_FAILED', reference, documentNames: ['broken.md'] }
  });
});

test('Reload retains failed document names when a workday error takes priority', async (t) => {
  t.mock.method(console, 'error', () => {});
  const service = new ReminderService({
    async readAll() { return { documents: [], failedDocumentNames: ['broken.md'] }; }
  }, undefined, { async read() { return []; } });

  assert.deepEqual(await service.reload('active'), {
    view: { groups: [], ungroupedItems: [] },
    error: { code: 'WORKDAY_SCHEDULE_INVALID', documentNames: ['broken.md'] }
  });
});

test('settings service returns defaults with SETTINGS_RELOAD_FAILED on invalid JSON and silent defaults on ENOENT', async () => {
  const invalidService = new SettingsService({ read: async () => { throw new SyntaxError('bad JSON'); } });
  const missingService = new SettingsService({
    read: async () => { throw Object.assign(new Error('missing'), { code: 'ENOENT' }); }
  });
  const originalError = console.error;
  let errorLogs = 0;
  console.error = () => { errorLogs += 1; };
  try {
    const invalidSettings = await invalidService.load();
    assert.deepEqual(invalidSettings, JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
    assert.equal(invalidSettings.operationErrorCode, 'SETTINGS_RELOAD_FAILED');
    assert.equal(errorLogs, 1);

    const missingSettings = await missingService.load();
    assert.deepEqual(missingSettings, JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
    assert.equal(missingSettings.operationErrorCode, undefined);
    assert.equal(errorLogs, 1);
  } finally {
    console.error = originalError;
  }
});

function createTaskDocumentRepository(documents) {
  const storedDocuments = documents.map((document) => ({ ...document }));
  return {
    async readAll() {
      return {
        documents: storedDocuments.map((document) => ({ ...document })),
        failedDocumentNames: []
      };
    },
    async list() { return storedDocuments.map(({ name }) => name); },
    async read(name) {
      const document = storedDocuments.find((document) => document.name === name);
      assert.ok(document, `Unknown Task Document: ${name}`);
      return document.markdown;
    },
    async write(name, markdown) {
      const document = storedDocuments.find((document) => document.name === name);
      assert.ok(document, `Unknown Task Document: ${name}`);
      document.markdown = markdown;
    }
  };
}
