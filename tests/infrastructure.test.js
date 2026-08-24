const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { FileReminderRepository } = require('../src/infrastructure/file-reminder-repository');
const { ChinaWorkdayScheduleRepository } = require('../src/infrastructure/china-workday-schedule-repository');
const { JsonStore } = require('../src/infrastructure/json-store');

test('file reminder repository reads and writes UTF-8 Markdown', async () => {
  await withTemporaryDirectory(async (directory) => {
    const filePath = path.join(directory, 'reminders.md');
    const repository = new FileReminderRepository(filePath);

    await repository.write('- [ ] 完成');

    assert.equal(await repository.read(), '- [ ] 完成');
  });

  test('China workday schedule repository reads a JSON date array', async () => {
    await withTemporaryDirectory(async (directory) => {
      const filePath = path.join(directory, 'china-workdays.json');
      await fs.writeFile(filePath, '["2026-08-17"]', 'utf8');

      assert.deepEqual(
        await new ChinaWorkdayScheduleRepository(filePath).read(),
        ['2026-08-17']
      );
    });
  });
});

test('JSON store writes and reads structured state', async () => {
  await withTemporaryDirectory(async (directory) => {
    const filePath = path.join(directory, 'nested', 'state.json');
    const store = new JsonStore(filePath);
    const state = { window: { x: 10, y: 20, width: 360, height: 480 } };

    await store.write(state);

    assert.deepEqual(await store.read(), state);
  });
});

test('JSON store rejects invalid JSON so the caller can apply its fallback', async () => {
  await withTemporaryDirectory(async (directory) => {
    const filePath = path.join(directory, 'state.json');
    await fs.writeFile(filePath, '{', 'utf8');
    const store = new JsonStore(filePath);

    await assert.rejects(store.read(), SyntaxError);
  });
});

async function withTemporaryDirectory(callback) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-'));

  try {
    await callback(directory);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}
