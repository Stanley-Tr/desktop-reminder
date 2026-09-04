const assert = require('node:assert/strict');
const test = require('node:test');
const { ReminderService } = require('../src/application/reminder-service');
const { SettingsService } = require('../src/application/settings-service');
const { DEFAULT_SETTINGS } = require('../src/domain/settings');

test('reminder service reloads the persisted document after a successful toggle', async () => {
  const repository = createReminderRepository('- [ ] First\n- [ ] Second');
  const service = new ReminderService(repository, () => new Date(2026, 7, 4));
  const activeItems = (await service.load('active')).ungroupedItems;

  const result = await service.toggle('active', activeItems[1].reference);

  assert.equal(repository.content, '- [ ] First\n- [x] Second [completion::2026-08-04]');
  assert.deepEqual(result.ungroupedItems.map((item) => item.text), ['First']);
});

test('reminder service reloads actual disk content after a write failure', async () => {
  const repository = createReminderRepository('- [ ] First');
  repository.write = async () => {
    repository.content = '- [x] Changed outside the app';
    throw new Error('write failed');
  };
  const service = new ReminderService(repository);
  const reference = (await service.load('active')).ungroupedItems[0].reference;
  const error = console.error;
  console.error = () => {};

  try {
    const result = await service.toggle('active', reference);
    assert.deepEqual(result.ungroupedItems, []);
  } finally {
    console.error = error;
  }
});

test('reminder service returns the persisted all open view after a toggle', async () => {
  const repository = createReminderRepository('- [ ] Open\n- [ ] Future [start::2099-01-01]');
  const service = new ReminderService(repository, () => new Date(2026, 7, 4));
  const openItems = (await service.load('all-open')).ungroupedItems;

  const result = await service.toggle('all-open', openItems[0].reference);

  assert.deepEqual(result.ungroupedItems.map((item) => item.text), ['Future']);
});

test('reminder service returns the requested completed grouping after a restore', async () => {
  const repository = createReminderRepository([
    '- [x] Newer [completion::2026-08-05]',
    '- [x] Older [completion::2026-08-04]'
  ].join('\n'));
  const service = new ReminderService(repository);
  const dateGrouped = await service.load('completed', 'date');

  assert.deepEqual(dateGrouped.groups.map((group) => group.title), ['2026-08-05', '2026-08-04']);

  const result = await service.toggle('completed', dateGrouped.groups[0].items[0].reference, 'date');

  assert.deepEqual(result.groups.map((group) => group.title), ['2026-08-04']);
});

test('reminder service advances a recurring task and returns a blocking error code for invalid metadata', async () => {
  const repository = createReminderRepository([
    '- [ ] Workday [start::2026-08-14] [repeat::workday]',
    '- [ ] Invalid [start::2026-08-14] [start::2026-08-15] [repeat::week]'
  ].join('\n'));
  const service = new ReminderService(
    repository,
    () => new Date(2026, 7, 24),
    { read: async () => ['2026-08-17', '2026-08-18'] }
  );
  const items = (await service.load('active')).ungroupedItems;

  const successfulResult = await service.toggle('active', items[0].reference);
  assert.equal(successfulResult.operationErrorCode, undefined);
  assert.match(repository.content, /\[start::2026-08-17\] \[repeat::workday\]/);

  const invalidResult = await withoutConsoleError(
    () => service.toggle('active', items[1].reference)
  );
  assert.equal(invalidResult.operationErrorCode, 'RECURRENCE_START_MARKER_INVALID');
  assert.deepEqual(invalidResult.operationErrorReference, items[1].reference);
  assert.match(repository.content, /\[start::2026-08-14\] \[start::2026-08-15\] \[repeat::week\]/);
});

test('reminder service reload refreshes the workday schedule and reports invalid schedules', async () => {
  const repository = createReminderRepository('- [ ] Workday [start::2026-08-14] [repeat::workday]');
  const schedule = { value: ['2026-08-17'] };
  const service = new ReminderService(
    repository,
    () => new Date(2026, 7, 24),
    { read: async () => schedule.value }
  );
  const reference = (await service.load('active')).ungroupedItems[0].reference;

  schedule.value = ['2026-08-18', '2026-08-17'];
  const reloadResult = await withoutConsoleError(() => service.reload('active'));
  assert.equal(reloadResult.operationErrorCode, 'WORKDAY_SCHEDULE_INVALID');

  const blockedResult = await withoutConsoleError(() => service.toggle('active', reference));
  assert.equal(blockedResult.operationErrorCode, 'WORKDAY_SCHEDULE_INVALID');
  assert.match(repository.content, /\[start::2026-08-14\]/);
});

test('reminder service reloads actual disk state after an all open write failure', async () => {
  const repository = createReminderRepository('- [ ] Open');
  repository.write = async () => {
    repository.content = '- [x] Changed outside the app';
    throw new Error('write failed');
  };
  const service = new ReminderService(repository);
  const reference = (await service.load('all-open')).ungroupedItems[0].reference;
  const error = console.error;
  console.error = () => {};

  try {
    assert.deepEqual((await service.toggle('all-open', reference)).ungroupedItems, []);
  } finally {
    console.error = error;
  }
});

test('main task closure requires confirmation for two unfinished sub-tasks', async () => {
  const repository = createReminderRepository([
    '- [ ] Main',
    '    - [ ] First child',
    '    - [ ] Second child'
  ].join('\n'));
  const service = new ReminderService(repository, () => new Date(2026, 7, 4));
  const main = (await service.load('active')).ungroupedItems[0];

  assert.deepEqual(
    await service.toggleMainTask('active', main.reference, false),
    { confirmationRequired: true }
  );
  assert.equal(repository.content, '- [ ] Main\n    - [ ] First child\n    - [ ] Second child');

  const result = await service.toggleMainTask('active', main.reference, true);
  assert.equal(repository.content, [
    '- [x] Main [completion::2026-08-04]',
    '    - [x] First child [completion::2026-08-04]',
    '    - [x] Second child [completion::2026-08-04]'
  ].join('\n'));
  assert.deepEqual(result.ungroupedItems, []);
});

test('main task closure reloads actual disk content after a write failure', async () => {
  const repository = createReminderRepository('- [ ] Main\n    - [ ] Child');
  repository.write = async () => {
    repository.content = '- [x] Changed outside app\n    - [x] Child';
    throw new Error('write failed');
  };
  const service = new ReminderService(repository);
  const main = (await service.load('active')).ungroupedItems[0];
  const error = console.error;
  console.error = () => {};

  try {
    const result = await service.toggleMainTask('active', main.reference, false);
    assert.deepEqual(result.ungroupedItems, []);
  } finally {
    console.error = error;
  }
});

test('reminder service combines Task Documents in established views without source labels', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: '工作.md', markdown: '- [ ] Inbox\n## Team\n- [ ] Plan' },
    { name: '学习.md', markdown: '## Team\n- [x] Done [completion::2026-08-04]' }
  ]), () => new Date(2026, 7, 4));

  const active = await service.load('active');
  const allOpen = await service.load('all-open');
  const completed = await service.load('completed');

  assert.deepEqual(active.ungroupedItems.map((item) => item.text), ['Inbox']);
  assert.deepEqual(active.groups.map((group) => group.title), ['Team']);
  assert.deepEqual(active.groups[0].items.map((item) => item.text), ['Plan']);
  assert.equal(active.groups[0].items[0].reference.taskDocumentName, '工作.md');
  assert.deepEqual(allOpen.groups[0].items.map((item) => item.text), ['Plan']);
  assert.deepEqual(completed.groups[0].items.map((item) => item.text), ['Done']);
});

test('reminder service globally orders Completion-Date Groups after combining Task Documents', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'Earlier.md', markdown: '- [x] Earlier [completion::2026-08-24]' },
    { name: 'Later.md', markdown: [
      '- [x] Later [completion::2026-09-03]',
      '- [x] No date',
      ''
    ].join('\n') }
  ]));

  const completed = await service.load('completed', 'date');

  assert.deepEqual(completed.groups.map((group) => group.title), [
    '2026-09-03',
    '2026-08-24',
    'No recorded date'
  ]);
  assert.deepEqual(completed.groups[0].items.map((item) => item.text), ['Later']);
  assert.deepEqual(completed.groups[1].items.map((item) => item.text), ['Earlier']);
  assert.deepEqual(completed.groups[2].items.map((item) => item.text), ['No date']);
});

test('reminder service returns readable Task Documents with failed document names', async () => {
  const service = new ReminderService(createTaskDocumentRepository(
    [{ name: '工作.md', markdown: '- [ ] Visible' }],
    ['损坏.md']
  ));

  const result = await service.load('active');

  assert.deepEqual(result.ungroupedItems.map((item) => item.text), ['Visible']);
  assert.equal(result.operationErrorCode, 'TASK_DOCUMENT_LOAD_FAILED');
  assert.deepEqual(result.operationErrorDocumentNames, ['损坏.md']);
});

test('settings service returns defaults when its JSON store cannot load settings', async () => {
  const service = new SettingsService({
    read: async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    }
  });
  const error = console.error;
  console.error = () => {};

  try {
    assert.deepEqual(await service.load(), JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
  } finally {
    console.error = error;
  }
});

function createTaskDocumentRepository(documents, failedDocumentNames = []) {
  return {
    async readAll() {
      return { documents, failedDocumentNames };
    }
  };
}

function createReminderRepository(content) {
  return {
    content,
    async read() {
      return this.content;
    },
    async write(markdown) {
      this.content = markdown;
    }
  };
}

async function withoutConsoleError(callback) {
  const error = console.error;
  console.error = () => {};

  try {
    return await callback();
  } finally {
    console.error = error;
  }
}
