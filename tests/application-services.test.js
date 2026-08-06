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
