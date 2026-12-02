const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  resolveRuntimePaths,
  bootstrapPackagedDataDirectory
} = require('../src/infrastructure/runtime-paths');

test('resolveRuntimePaths uses repo data/ in dev, exe-adjacent data/ when packaged, and respects env override', () => {
  const appRoot = path.resolve('/repo');
  const execPath = path.resolve('/portable/Desktop Reminder.exe');
  const resourcesPath = path.resolve('/portable/resources');

  const devPaths = resolveRuntimePaths({
    isPackaged: false,
    env: {},
    appRoot,
    execPath,
    resourcesPath
  });
  assert.equal(devPaths.dataDirectory, path.join(appRoot, 'data'));
  assert.equal(devPaths.trayIconPath, path.join(appRoot, 'assets', 'tray-icon.png'));
  assert.equal(devPaths.bundledDataDirectory, path.join(appRoot, 'data'));

  const packagedPaths = resolveRuntimePaths({
    isPackaged: true,
    env: {},
    appRoot,
    execPath,
    resourcesPath
  });
  assert.equal(packagedPaths.dataDirectory, path.join(path.dirname(execPath), 'data'));
  assert.equal(packagedPaths.trayIconPath, path.join(resourcesPath, 'assets', 'tray-icon.png'));
  assert.equal(packagedPaths.bundledDataDirectory, path.join(resourcesPath, 'bundled-data'));

  const overrideDirectory = path.resolve('/custom/data');
  const overridePaths = resolveRuntimePaths({
    isPackaged: true,
    env: { DESKTOP_REMINDER_DATA_DIR: overrideDirectory },
    appRoot,
    execPath,
    resourcesPath
  });
  assert.equal(overridePaths.dataDirectory, overrideDirectory);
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

test('bootstrapPackagedDataDirectory seeds fresh packaged data/ once and never overwrites user files', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-paths-'));
  try {
    const dataDirectory = path.join(tempRoot, 'data');
    const bundledDataDirectory = path.join(tempRoot, 'bundled');
    await fs.mkdir(bundledDataDirectory, { recursive: true });
    await fs.writeFile(path.join(bundledDataDirectory, 'reminders.example.md'), '- [ ] Bundled\n', 'utf8');
    await fs.writeFile(path.join(bundledDataDirectory, 'china-workdays.json'), '["2026-08-17"]\n', 'utf8');

    const firstRun = await bootstrapPackagedDataDirectory({
      isPackaged: true,
      dataDirectory,
      bundledDataDirectory
    });
    assert.equal(firstRun, true);
    assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), '- [ ] Bundled\n');
    assert.equal(await fs.readFile(path.join(dataDirectory, 'china-workdays.json'), 'utf8'), '["2026-08-17"]\n');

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
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});
