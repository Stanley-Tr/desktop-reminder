const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  parseDataDirArgument,
  resolveRuntimePaths,
  verifyDirectoryWritableSync,
  bootstrapPackagedDataDirectory
} = require('../src/infrastructure/runtime-paths');

test('parseDataDirArgument supports --data-dir=<path> and --data-dir <path>', () => {
  assert.equal(parseDataDirArgument(['app.exe', '--data-dir=/tmp/a']), '/tmp/a');
  assert.equal(parseDataDirArgument(['app.exe', '--data-dir', '/tmp/b']), '/tmp/b');
  assert.equal(parseDataDirArgument(['app.exe', '--data-dir', '--other']), '');
  assert.equal(parseDataDirArgument(['app.exe']), '');
});

test('resolveRuntimePaths resolves dev, packaged .runtime isolation, CLI --data-dir, env overrides, and platform tray icon', () => {
  const appRoot = path.resolve('/repo');
  const execPath = path.resolve('/portable/Desktop Reminder.exe');
  const resourcesPath = path.resolve('/portable/resources');

  const devPaths = resolveRuntimePaths({
    isPackaged: false,
    env: {},
    argv: ['electron', '.'],
    appRoot,
    execPath,
    resourcesPath,
    platform: 'linux'
  });
  assert.equal(devPaths.baseDirectory, appRoot);
  assert.equal(devPaths.dataDirectory, path.join(appRoot, 'data'));
  assert.equal(devPaths.trayIconPath, path.join(appRoot, 'assets', 'tray-icon.png'));
  assert.equal(devPaths.bundledDataDirectory, path.join(appRoot, 'data'));
  assert.equal(devPaths.userDataDirectory, null);
  assert.equal(devPaths.sessionDataDirectory, null);
  assert.equal(devPaths.crashDumpsDirectory, null);
  assert.equal(devPaths.logFilePath, null);

  const packagedWinPaths = resolveRuntimePaths({
    isPackaged: true,
    env: {},
    argv: ['Desktop Reminder.exe'],
    appRoot,
    execPath,
    resourcesPath,
    platform: 'win32'
  });
  const expectedData = path.join(path.dirname(execPath), 'data');
  assert.equal(packagedWinPaths.baseDirectory, path.dirname(execPath));
  assert.equal(packagedWinPaths.dataDirectory, expectedData);
  assert.equal(packagedWinPaths.trayIconPath, path.join(resourcesPath, 'assets', 'tray-icon.ico'));
  assert.equal(packagedWinPaths.bundledDataDirectory, path.join(resourcesPath, 'bundled-data'));
  assert.equal(packagedWinPaths.userDataDirectory, path.join(expectedData, '.runtime', 'user-data'));
  assert.equal(packagedWinPaths.sessionDataDirectory, path.join(expectedData, '.runtime', 'session-data'));
  assert.equal(packagedWinPaths.crashDumpsDirectory, path.join(expectedData, '.runtime', 'crash-dumps'));
  assert.equal(packagedWinPaths.logFilePath, path.join(expectedData, '.runtime', 'logs', 'main.log'));

  const cliOverride = path.resolve('/cli/data');
  const cliPaths = resolveRuntimePaths({
    isPackaged: true,
    env: {},
    argv: ['Desktop Reminder.exe', `--data-dir=${cliOverride}`],
    appRoot,
    execPath,
    resourcesPath,
    platform: 'linux'
  });
  assert.equal(cliPaths.dataDirectory, cliOverride);
  assert.equal(cliPaths.userDataDirectory, path.join(cliOverride, '.runtime', 'user-data'));

  const envOverride = path.resolve('/env/data');
  const envUserData = path.resolve('/env/user-data');
  const envPaths = resolveRuntimePaths({
    isPackaged: true,
    env: {
      DESKTOP_REMINDER_DATA_DIR: envOverride,
      DESKTOP_REMINDER_USER_DATA_DIR: envUserData
    },
    argv: ['Desktop Reminder.exe', '--data-dir', cliOverride],
    appRoot,
    execPath,
    resourcesPath,
    platform: 'linux'
  });
  assert.equal(envPaths.dataDirectory, envOverride);
  assert.equal(envPaths.userDataDirectory, envUserData);
  assert.equal(envPaths.sessionDataDirectory, null);
  assert.equal(envPaths.crashDumpsDirectory, null);
  assert.equal(envPaths.logFilePath, path.join(envOverride, '.runtime', 'logs', 'main.log'));
});

test('verifyDirectoryWritableSync succeeds on writable directory and reports error on unwritable target', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-writable-'));
  try {
    const targetDir = path.join(tempRoot, 'data');
    const okResult = verifyDirectoryWritableSync(targetDir);
    assert.equal(okResult.writable, true);
    assert.equal(okResult.error, null);
    assert.deepEqual(await fs.readdir(targetDir), []);

    const deniedError = Object.assign(new Error('permission denied'), { code: 'EACCES' });
    const failResult = verifyDirectoryWritableSync(targetDir, {
      mkdirSync() {},
      writeFileSync() {
        throw deniedError;
      },
      unlinkSync() {}
    });
    assert.equal(failResult.writable, false);
    assert.equal(failResult.error, deniedError);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('bootstrapPackagedDataDirectory is a no-op in development mode', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-paths-'));
  try {
    const dataDirectory = path.join(tempRoot, 'data');
    const bundledDataDirectory = path.join(tempRoot, 'bundled');
    await fs.mkdir(bundledDataDirectory, { recursive: true });
    await fs.writeFile(path.join(bundledDataDirectory, 'reminders.example.md'), '- [ ] Sample\n', 'utf8');

    const created = await bootstrapPackagedDataDirectory({
      isPackaged: false,
      dataDirectory,
      bundledDataDirectory
    });
    assert.equal(created, false);
    await assert.rejects(fs.stat(path.join(dataDirectory, 'tasks')), { code: 'ENOENT' });
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('bootstrapPackagedDataDirectory seeds fresh packaged data/ once, heals missing support files on upgrade, and never overwrites user files', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-paths-'));
  try {
    const dataDirectory = path.join(tempRoot, 'data');
    const bundledDataDirectory = path.join(tempRoot, 'bundled');
    await fs.mkdir(bundledDataDirectory, { recursive: true });
    await fs.writeFile(path.join(bundledDataDirectory, 'reminders.example.md'), '- [ ] Bundled\n', 'utf8');
    await fs.writeFile(path.join(bundledDataDirectory, 'china-workdays.json'), '["2026-08-17"]\n', 'utf8');
    await fs.writeFile(path.join(bundledDataDirectory, 'settings.example.json'), '{"shortcut":{"show":"Ctrl+Alt+R"}}\n', 'utf8');

    const firstRun = await bootstrapPackagedDataDirectory({
      isPackaged: true,
      dataDirectory,
      bundledDataDirectory
    });
    assert.equal(firstRun, true);
    assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), '- [ ] Bundled\n');
    assert.equal(await fs.readFile(path.join(dataDirectory, 'china-workdays.json'), 'utf8'), '["2026-08-17"]\n');
    assert.equal(await fs.readFile(path.join(dataDirectory, 'settings.example.json'), 'utf8'), '{"shortcut":{"show":"Ctrl+Alt+R"}}\n');

    await fs.writeFile(path.join(dataDirectory, 'tasks', 'reminders.md'), '- [ ] User task\n', 'utf8');
    await fs.writeFile(path.join(dataDirectory, 'china-workdays.json'), '["2027-01-04"]\n', 'utf8');

    const secondRun = await bootstrapPackagedDataDirectory({
      isPackaged: true,
      dataDirectory,
      bundledDataDirectory
    });
    assert.equal(secondRun, false);
    assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), '- [ ] User task\n');
    assert.equal(await fs.readFile(path.join(dataDirectory, 'china-workdays.json'), 'utf8'), '["2027-01-04"]\n');

    // Simulate upgrade where tasks/ exists but china-workdays.json was removed
    await fs.unlink(path.join(dataDirectory, 'china-workdays.json'));
    const upgradeRun = await bootstrapPackagedDataDirectory({
      isPackaged: true,
      dataDirectory,
      bundledDataDirectory
    });
    assert.equal(upgradeRun, true);
    assert.equal(await fs.readFile(path.join(dataDirectory, 'china-workdays.json'), 'utf8'), '["2026-08-17"]\n');
    assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), '- [ ] User task\n');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});
