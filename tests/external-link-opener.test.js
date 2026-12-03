const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { ExternalLinkOpener, DEFAULT_CHROME_PATH } = require('../src/infrastructure/external-link-opener');

test('opens a validated URL using the configured browser as a separate argument', async () => {
  const calls = [];
  const child = new EventEmitter();
  child.unref = () => {};
  const opener = new ExternalLinkOpener({
    command: process.execPath,
    spawnProcess(command, args, options) {
      calls.push({ command, args, options });
      queueMicrotask(() => child.emit('spawn'));
      return child;
    }
  });
  const url = 'https://example.com/[start::2026-12-01]';

  await opener.open(url);

  assert.deepEqual(calls, [{
    command: process.execPath,
    args: [url],
    options: { detached: true, shell: false, stdio: 'ignore', windowsHide: true }
  }]);
});

test('uses a browser command updated by settings reload', async () => {
  const child = new EventEmitter();
  child.unref = () => {};
  const calls = [];
  const opener = new ExternalLinkOpener({
    command: 'C:\\missing\\browser.exe',
    spawnProcess(command, args) {
      calls.push({ command, args });
      queueMicrotask(() => child.emit('spawn'));
      return child;
    }
  });
  opener.setCommand(process.execPath);

  await opener.open('https://example.com');

  assert.deepEqual(calls, [{ command: process.execPath, args: ['https://example.com'] }]);
});

test('rejects invalid URLs before starting a browser', async () => {
  let spawnCount = 0;
  const opener = new ExternalLinkOpener({
    command: process.execPath,
    spawnProcess() {
      spawnCount += 1;
      return new EventEmitter();
    }
  });

  for (const url of ['file:///C:/Windows/win.ini', 'https:///missing-host', 'https://example.com/a b']) {
    await assert.rejects(opener.open(url), TypeError);
  }
  assert.equal(spawnCount, 0);
});

test('checks browser availability and reports a process launch failure', async () => {
  const child = new EventEmitter();
  child.unref = () => {};
  const opener = new ExternalLinkOpener({
    command: process.execPath,
    spawnProcess() {
      queueMicrotask(() => child.emit('error', new Error('not launched')));
      return child;
    }
  });

  await assert.rejects(opener.open('https://example.com'), /not launched/);
});

test('reports missing browser executables during availability checks', async () => {
  const opener = new ExternalLinkOpener({ command: 'C:\\missing\\browser.exe' });
  await assert.rejects(opener.checkAvailability(), { code: 'ENOENT' });
});

test('rejects a directory as the configured browser executable', async () => {
  const opener = new ExternalLinkOpener({ command: os.tmpdir() });
  await assert.rejects(opener.checkAvailability(), /executable file/);
});

test('uses the specified Chrome path when no command is provided', () => {
  const opener = new ExternalLinkOpener({ spawnProcess() {} });
  assert.equal(opener.command, DEFAULT_CHROME_PATH);
});

test('ExternalLinkOpener expands %VAR% placeholders and resolves relative paths against baseDirectory without fallback', async () => {
  const spawned = [];
  const baseDirectory = path.resolve('/portable-app');
  const expectedRelative = path.resolve(baseDirectory, 'browser/chrome.exe');
  const expectedEnvPath = path.join('/apps/browser', 'chrome.exe');

  const opener = new ExternalLinkOpener({
    command: 'browser/chrome.exe',
    baseDirectory,
    env: { LocalAppData: '/apps/browser' },
    fsApi: {
      stat: async (target) => {
        if (target.includes('%UNKNOWN%')) {
          throw Object.assign(new Error('not found'), { code: 'ENOENT' });
        }
        return { isFile: () => true };
      }
    },
    spawnProcess(command, args) {
      spawned.push({ command, args });
      const child = new EventEmitter();
      child.unref = () => {};
      queueMicrotask(() => child.emit('spawn'));
      return child;
    }
  });

  await opener.open('https://example.com');
  assert.equal(spawned[0].command, expectedRelative);

  opener.setCommand('%LOCALAPPDATA%/chrome.exe');
  await opener.open('https://example.com/2');
  assert.equal(spawned[1].command, expectedEnvPath);

  opener.setCommand('%UNKNOWN%/chrome.exe');
  await assert.rejects(opener.checkAvailability(), { code: 'ENOENT' });
  assert.equal(spawned.length, 2);
});
