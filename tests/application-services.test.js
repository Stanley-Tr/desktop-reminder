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

  assert.deepEqual((await service.load('active')).ungroupedItems.map((item) => item.text), ['Ready']);
  assert.deepEqual((await service.load('upcoming')).ungroupedItems.map((item) => item.text), ['Future']);
  assert.deepEqual((await service.load('inbox')).ungroupedItems.map((item) => item.text), ['Inbox']);
  const done = (await service.load('completed', 'type')).ungroupedItems[0];
  assert.equal(done.text, 'Done');
  assert.equal(done.reference.taskDocumentName, 'home.md');
});

test('keeps Upcoming Task Document source order across groups', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'one.md', markdown: '## One\n- [ ] First [start::2026-09-09]' },
    { name: 'two.md', markdown: '## Two\n- [ ] Second [start::2026-09-10]' },
    { name: 'three.md', markdown: '## One\n- [ ] Third [start::2026-09-11]' }
  ]), () => new Date(2026, 8, 8));

  const upcoming = await service.load('upcoming');

  assert.deepEqual(upcoming.groups.map((group) => group.items.map((item) => item.text)), [
    ['First'], ['Second'], ['Third']
  ]);
});

test('returns persisted view after a successful Task toggle', async () => {
  const repository = createReminderRepository('- [ ] First [start::2026-09-08]');
  const service = new ReminderService(repository, () => new Date(2026, 8, 8));
  const active = await service.load('active');

  const result = await service.toggle('active', active.ungroupedItems[0].reference);

  assert.match(repository.content, /- \[x\] First \[start::2026-09-08\] \[completion::2026-09-08\]/);
  assert.deepEqual(result.ungroupedItems.map((item) => item.text), []);
});

test('reports an invalid workday count before an unavailable Workday Schedule', async () => {
  const repository = createReminderRepository('- [ ] Report [start::2026-10-01] [repeat::workday:0]');
  const service = new ReminderService(
    repository,
    () => new Date(2026, 9, 1),
    { async read() { throw new Error('schedule unavailable'); } }
  );
  const originalError = console.error;
  console.error = () => {};
  try {
    const active = await service.load('active');
    const result = await service.toggle('active', active.ungroupedItems[0].reference);

    assert.equal(result.operationErrorCode, 'RECURRENCE_REPEAT_MARKER_INVALID');
    assert.equal(repository.content, '- [ ] Report [start::2026-10-01] [repeat::workday:0]');
  } finally {
    console.error = originalError;
  }
});

test('orders combined Completed date groups newest first and undated last', async () => {
  const service = new ReminderService(createTaskDocumentRepository([
    { name: 'one.md', markdown: '- [x] Earlier [completion::2026-08-24]' },
    { name: 'two.md', markdown: '- [x] Later [completion::2026-09-03]\n- [x] No date' }
  ]));

  assert.deepEqual((await service.load('completed', 'date')).groups.map((group) => group.title), [
    '2026-09-03', '2026-08-24', 'No recorded date'
  ]);
});

test('settings service returns defaults when its JSON store cannot load settings', async () => {
  const service = new SettingsService({ read: async () => { throw new SyntaxError('bad JSON'); } });
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await service.load(), JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
  } finally {
    console.error = originalError;
  }
});

function createTaskDocumentRepository(documents) {
  return { async readAll() { return { documents, failedDocumentNames: [] }; } };
}

function createReminderRepository(content) {
  return {
    content,
    async read() { return this.content; },
    async write(markdown) { this.content = markdown; }
  };
}
