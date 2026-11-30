const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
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

test('uses the specified Chrome path when no command is provided', () => {
  const opener = new ExternalLinkOpener({ spawnProcess() {} });
  assert.equal(opener.command, DEFAULT_CHROME_PATH);
});
