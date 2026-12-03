const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createPortableLogger } = require('../src/infrastructure/portable-logger');

test('portable logger writes timestamped entries and rotates when exceeding maxBytes', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-log-'));
  try {
    const logFilePath = path.join(tempRoot, '.runtime', 'logs', 'main.log');
    const errors = [];
    const logger = createPortableLogger({
      logFilePath,
      maxBytes: 90,
      now: () => new Date('2026-12-03T01:02:03.000Z'),
      consoleApi: {
        warn() {},
        error(message, detail) {
          errors.push({ message, detail });
        }
      }
    });

    logger.info('App started', { version: '1.0.0' });
    logger.error('Init failed', new Error('boom'));
    const firstBackupCheck = await fs.readFile(logFilePath, 'utf8');
    assert.match(firstBackupCheck, /\[2026-12-03T01:02:03\.000Z\] \[INFO\] App started/);
    assert.equal(errors.length, 1);

    // Next write triggers rotation because existing file size >= 90 bytes
    logger.info('After rotation');
    const rotated = await fs.readFile(`${logFilePath}.1`, 'utf8');
    const current = await fs.readFile(logFilePath, 'utf8');
    assert.match(rotated, /Init failed/);
    assert.match(current, /After rotation/);
    assert.doesNotMatch(current, /App started/);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('portable logger stays silent when log filesystem fails', () => {
  const logger = createPortableLogger({
    logFilePath: '/nonexistent/main.log',
    fsApi: {
      mkdirSync() {
        throw new Error('read-only fs');
      }
    },
    consoleApi: { warn() {}, error() {} }
  });

  assert.doesNotThrow(() => logger.info('test'));
  assert.doesNotThrow(() => logger.error('test', new Error('fail')));
});
