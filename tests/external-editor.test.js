const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const path = require('node:path');
const test = require('node:test');
const { ExternalEditor } = require('../src/infrastructure/external-editor');

test('ExternalEditor validates Task Document names before touching filesystem or spawning', async () => {
  let statCalls = 0;
  let spawnCalls = 0;
  const editor = new ExternalEditor({
    command: '/usr/bin/editor',
    taskDocumentsPath: '/tasks',
    fsApi: {
      stat: async () => {
        statCalls += 1;
        return { isFile: () => true };
      }
    },
    spawnProcess: () => {
      spawnCalls += 1;
      throw new Error('should not spawn');
    }
  });

  for (const badName of ['', '.', '..', '.md', 'notes.txt', '../work.md', '..\\work.md', 'work.txt:evil.md']) {
    await assert.rejects(editor.open(badName), TypeError);
  }
  assert.equal(statCalls, 0);
  assert.equal(spawnCalls, 0);
});

test('ExternalEditor rejects directories and spawns regular files with shell: false', async () => {
  const spawnArgs = [];
  let unrefCalled = false;
  const editor = new ExternalEditor({
    command: '/usr/bin/editor',
    taskDocumentsPath: '/tasks',
    fsApi: {
      stat: async (target) => ({ isFile: () => !target.endsWith('dir-editor') })
    },
    spawnProcess: (command, args, options) => {
      spawnArgs.push({ command, args, options });
      const child = new EventEmitter();
      child.unref = () => { unrefCalled = true; };
      queueMicrotask(() => child.emit('spawn'));
      return child;
    }
  });

  await editor.open('work.md');
  assert.equal(spawnArgs.length, 1);
  assert.equal(spawnArgs[0].command, '/usr/bin/editor');
  assert.deepEqual(spawnArgs[0].args, [path.join('/tasks', 'work.md')]);
  assert.equal(spawnArgs[0].options.shell, false);
  assert.equal(spawnArgs[0].options.detached, true);
  assert.equal(unrefCalled, true);

  editor.setCommand('/usr/bin/dir-editor');
  await assert.rejects(editor.open('work.md'), /existing file/);
});

test('ExternalEditor expands %VAR% placeholders and resolves relative paths against baseDirectory without fallback', async () => {
  const checkedPaths = [];
  const spawned = [];
  const baseDirectory = path.resolve('/portable-app');
  const expectedRelative = path.resolve(baseDirectory, 'tools/editor.exe');
  const expectedEnvPath = path.join('/opt/tools', 'notepad++.exe');

  const editor = new ExternalEditor({
    command: './tools/editor.exe',
    taskDocumentsPath: '/tasks',
    baseDirectory,
    env: { CustomTools: '/opt/tools' },
    fsApi: {
      stat: async (target) => {
        checkedPaths.push(target);
        if (target.includes('%MISSING%')) {
          throw Object.assign(new Error('not found'), { code: 'ENOENT' });
        }
        return { isFile: () => true };
      }
    },
    spawnProcess: (command, args) => {
      spawned.push({ command, args });
      const child = new EventEmitter();
      child.unref = () => {};
      queueMicrotask(() => child.emit('spawn'));
      return child;
    }
  });

  await editor.open('work.md');
  assert.equal(spawned[0].command, expectedRelative);

  editor.setCommand('%customtools%/notepad++.exe');
  await editor.open('work.md');
  assert.equal(spawned[1].command, expectedEnvPath);

  editor.setCommand('%MISSING%/notepad++.exe');
  await assert.rejects(editor.open('work.md'), { code: 'ENOENT' });
  assert.equal(spawned.length, 2);
  assert.ok(checkedPaths.some((target) => target.includes('%MISSING%')));
});
