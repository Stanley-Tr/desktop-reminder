const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { FileReminderRepository } = require('../src/infrastructure/file-reminder-repository');
const { TaskDocumentRepository } = require('../src/infrastructure/task-document-repository');
const { ChinaWorkdayScheduleRepository } = require('../src/infrastructure/china-workday-schedule-repository');
const { JsonStore } = require('../src/infrastructure/json-store');

test('file reminder repository reads and writes UTF-8 Markdown', async () => {
  await withTemporaryDirectory(async (directory) => {
    const filePath = path.join(directory, 'reminders.md');
    const repository = new FileReminderRepository(filePath);

    await repository.write('- [ ] 完成');

    assert.equal(await repository.read(), '- [ ] 完成');
  });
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

test('China workday schedule repository falls back only on ENOENT and still surfaces malformed user JSON', async () => {
  await withTemporaryDirectory(async (directory) => {
    const userPath = path.join(directory, 'china-workdays.json');
    const fallbackPath = path.join(directory, 'bundled-workdays.json');
    await fs.writeFile(fallbackPath, '["2026-08-18"]', 'utf8');

    const repo = new ChinaWorkdayScheduleRepository(userPath, { fallbackFilePath: fallbackPath });
    assert.deepEqual(await repo.read(), ['2026-08-18']);

    await fs.writeFile(userPath, '{invalid json', 'utf8');
    await assert.rejects(repo.read(), SyntaxError);
  });
});

test('task document repository reads only direct Markdown files in deterministic codepoint order and isolates file failures', async (t) => {
  await withTemporaryDirectory(async (directory) => {
    await fs.writeFile(path.join(directory, '工作.md'), '- [ ] First', 'utf8');
    await fs.writeFile(path.join(directory, 'UPPER.MD'), '- [ ] Uppercase', 'utf8');
    await fs.writeFile(path.join(directory, 'notes.txt'), '- [ ] Ignored', 'utf8');
    await fs.mkdir(path.join(directory, 'nested'));
    await fs.writeFile(path.join(directory, 'nested', 'hidden.md'), '- [ ] Hidden', 'utf8');
    await fs.mkdir(path.join(directory, 'ignored.md'));
    await fs.writeFile(path.join(directory, 'broken.md'), '- [ ] Unreadable', 'utf8');

    const repository = new TaskDocumentRepository(directory);
    const names = await repository.list();
    assert.deepEqual(names, ['UPPER.MD', 'broken.md', '工作.md']);
    const read = repository.read.bind(repository);
    t.mock.method(repository, 'read', (name) => {
      if (name === 'broken.md') {
        return Promise.reject(new Error('read denied'));
      }
      return read(name);
    });
    const diagnostics = t.mock.method(console, 'error', () => {});
    const result = await repository.readAll();

    const markdownByName = { '工作.md': '- [ ] First', 'UPPER.MD': '- [ ] Uppercase' };
    assert.deepEqual(result.documents, names
      .filter((name) => name !== 'broken.md')
      .map((name) => ({ name, markdown: markdownByName[name] })));
    assert.deepEqual(result.failedDocumentNames, ['broken.md']);
    assert.equal(diagnostics.mock.calls.length, 1);
    assert.equal(diagnostics.mock.calls[0].arguments[0], 'Unable to read Task Document: broken.md.');
  });
});

test('task document repository reads and writes named UTF-8 Markdown at the exact target path', async () => {
  await withTemporaryDirectory(async (directory) => {
    const name = '工作.mD';
    const targetPath = path.join(directory, name);
    const otherPath = path.join(directory, 'other.md');
    const otherBytes = Buffer.from('- [ ] 不改动\r\nUnknown text\r\n', 'utf8');
    await fs.writeFile(targetPath, '- [ ] 原内容', 'utf8');
    await fs.writeFile(otherPath, otherBytes);
    const repository = new TaskDocumentRepository(directory);
    const markdown = '- [ ] 完成 café 🙂\r\nUnknown text：保持。\r\n';

    assert.equal(await repository.read(name), '- [ ] 原内容');
    await repository.write(name, markdown);

    assert.equal(await repository.read(name), markdown);
    assert.deepEqual(await fs.readFile(targetPath), Buffer.from(markdown, 'utf8'));
    assert.deepEqual(await fs.readFile(otherPath), otherBytes);
    assert.deepEqual((await fs.readdir(directory)).sort(), ['other.md', name].sort());
  });
});

test('task document repository retries transient EPERM/EBUSY rename failures and cleans up temp files on failure', async () => {
  await withTemporaryDirectory(async (directory) => {
    const targetPath = path.join(directory, 'work.md');
    await fs.writeFile(targetPath, '- [ ] Original', 'utf8');

    let attempts = 0;
    const retryingRepository = new TaskDocumentRepository(directory, {
      writeOptions: {
        retryDelaysMs: [0, 0, 0],
        sleep: async () => {},
        fs: {
          writeFile: fs.writeFile,
          unlink: fs.unlink,
          rename: async (source, target) => {
            attempts += 1;
            if (attempts <= 2) {
              throw Object.assign(new Error('transient lock'), { code: attempts === 1 ? 'EPERM' : 'EBUSY' });
            }
            return fs.rename(source, target);
          }
        }
      }
    });

    await retryingRepository.write('work.md', '- [x] Updated');
    assert.equal(attempts, 3);
    assert.equal(await fs.readFile(targetPath, 'utf8'), '- [x] Updated');
    assert.deepEqual(await fs.readdir(directory), ['work.md']);

    const failingRepository = new TaskDocumentRepository(directory, {
      writeOptions: {
        retryDelaysMs: [0, 0],
        sleep: async () => {},
        fs: {
          writeFile: fs.writeFile,
          unlink: fs.unlink,
          rename: async () => {
            throw Object.assign(new Error('persistent lock'), { code: 'EBUSY' });
          }
        }
      }
    });

    await assert.rejects(failingRepository.write('work.md', '- [ ] Lost'), { code: 'EBUSY' });
    assert.equal(await fs.readFile(targetPath, 'utf8'), '- [x] Updated');
    assert.deepEqual(await fs.readdir(directory), ['work.md']);
  });
});

test('task document repository distinguishes an empty directory from a directory read failure', async (t) => {
  const diagnostics = t.mock.method(console, 'error', () => {});
  await withTemporaryDirectory(async (directory) => {
    const empty = new TaskDocumentRepository(directory);

    assert.deepEqual(await empty.list(), []);
    assert.deepEqual(await empty.readAll(), { documents: [], failedDocumentNames: [] });

    const missing = new TaskDocumentRepository(path.join(directory, 'missing'));
    await assert.rejects(missing.list(), { code: 'ENOENT' });
    await assert.rejects(missing.readAll(), { code: 'ENOENT' });
    assert.equal(diagnostics.mock.calls.length, 0);
  });
});

test('task document repository rejects invalid names before reading or writing any path', async () => {
  await withTemporaryDirectory(async (directory) => {
    const targetPath = path.join(directory, 'work.md');
    const originalBytes = Buffer.from('- [ ] 保持原样\r\n', 'utf8');
    await fs.writeFile(targetPath, originalBytes);
    const repository = new TaskDocumentRepository(directory);
    const invalidNames = [
      undefined, null, 1, {}, '', '.', '..', '.md', 'notes.txt',
      '..\\work.md', '../work.md', 'nested\\work.md', 'nested/work.md',
      'work.txt:evil.md', 'C:work.md', path.resolve(directory, 'work.md')
    ];

    for (const name of invalidNames) {
      await assert.rejects(async () => repository.read(name), TypeError);
      await assert.rejects(async () => repository.write(name, '- [x] Changed'), TypeError);
    }

    assert.deepEqual(await fs.readFile(targetPath), originalBytes);
    assert.deepEqual(await fs.readdir(directory), ['work.md']);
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
