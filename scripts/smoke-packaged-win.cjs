const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const EXPECTED_LOCALES = ['en-US.pak', 'zh-CN.pak'];

function parseArgs(argv) {
  const args = { bundleDir: null, zipPath: null, checksumPath: null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--bundle-dir' && argv[i + 1]) {
      args.bundleDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--zip' && argv[i + 1]) {
      args.zipPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--checksum' && argv[i + 1]) {
      args.checksumPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return args;
}

async function computeSha256(filePath) {
  const hash = crypto.createHash('sha256');
  const stream = fsSync.createReadStream(filePath);
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

function expandZipOnWindows(zipPath, destinationDir) {
  const result = spawnSync(
    'pwsh',
    [
      '-NoLogo',
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destinationDir.replace(/'/g, "''")}' -Force`
    ],
    { stdio: 'inherit' }
  );
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Expand-Archive failed with exit code ${result.status}`);
  }
}

async function verifyBundleStaticLayout(bundleDir) {
  const requiredPaths = [
    'Desktop Reminder.exe',
    'README-PORTABLE.txt',
    path.join('resources', 'assets', 'tray-icon.ico'),
    path.join('resources', 'assets', 'tray-icon.png'),
    path.join('resources', 'bundled-data', 'reminders.example.md'),
    path.join('resources', 'bundled-data', 'china-workdays.json'),
    path.join('resources', 'bundled-data', 'settings.example.json')
  ];

  for (const relativePath of requiredPaths) {
    await fs.stat(path.join(bundleDir, relativePath));
  }

  const localeEntries = (await fs.readdir(path.join(bundleDir, 'locales')))
    .filter((name) => name.endsWith('.pak'))
    .sort();
  assert.deepEqual(
    localeEntries,
    EXPECTED_LOCALES,
    `Expected pruned locales ${EXPECTED_LOCALES.join(', ')}, got ${localeEntries.join(', ')}`
  );
}

async function waitForCondition(checkFn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const ok = await checkFn();
      if (ok) {
        return;
      }
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

async function listMatchingAppDataEntries(dir) {
  if (!dir) {
    return [];
  }
  try {
    const entries = await fs.readdir(dir);
    return entries.filter((name) => /desktop\s*reminder/i.test(name)).sort();
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function assertNoNewAppDataEntries(dir, beforeEntries, label) {
  const beforeSet = new Set(beforeEntries);
  const afterEntries = await listMatchingAppDataEntries(dir);
  const created = afterEntries.filter((name) => !beforeSet.has(name));
  assert.deepEqual(
    created,
    [],
    `Expected zero new app entries in ${label} (${dir}), found: ${created.join(', ')}`
  );
}

async function stopWindowsProcess(child, timeoutMs = 8000) {
  if (child.exitCode !== null) {
    return;
  }

  const exited = new Promise((resolve) => {
    child.once('exit', () => resolve(true));
  });

  spawnSync('taskkill', ['/PID', String(child.pid)], { stdio: 'ignore' });
  const closedGracefully = await Promise.race([
    exited,
    new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs))
  ]);

  if (!closedGracefully && child.exitCode === null) {
    spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
    await Promise.race([
      exited,
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
  }
}

async function runSmoke() {
  if (process.platform !== 'win32') {
    throw new Error('scripts/smoke-packaged-win.cjs must be executed on Windows.');
  }

  const args = parseArgs(process.argv);
  const projectDir = path.resolve(__dirname, '..');
  const pkg = JSON.parse(await fs.readFile(path.join(projectDir, 'package.json'), 'utf8'));
  const expectedTopFolder = `Desktop-Reminder-${pkg.version}-win-x64`;

  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-smoke-'));
  try {
    let workingBundleDir;

    if (args.zipPath) {
      if (args.checksumPath) {
        const expectedHashLine = (await fs.readFile(args.checksumPath, 'utf8')).trim();
        const actualHash = await computeSha256(args.zipPath);
        assert.equal(
          expectedHashLine,
          `${actualHash}  ${path.basename(args.zipPath)}`,
          'SHA256SUMS.txt does not match portable zip archive'
        );
      }
      const extractDir = path.join(tempRoot, 'extracted');
      await fs.mkdir(extractDir, { recursive: true });
      expandZipOnWindows(args.zipPath, extractDir);

      const topEntries = await fs.readdir(extractDir);
      assert.deepEqual(
        topEntries,
        [expectedTopFolder],
        `Expected single top-level folder [${expectedTopFolder}] in zip, found [${topEntries.join(', ')}]`
      );
      workingBundleDir = path.join(extractDir, expectedTopFolder);
    } else {
      const sourceBundle = args.bundleDir || path.join(projectDir, 'dist', 'win-unpacked');
      workingBundleDir = path.join(tempRoot, 'portable-copy');
      await fs.cp(sourceBundle, workingBundleDir, { recursive: true });
    }

    await verifyBundleStaticLayout(workingBundleDir);

    const realAppData = process.env.APPDATA;
    const realLocalAppData = process.env.LOCALAPPDATA;
    const appDataBefore = await listMatchingAppDataEntries(realAppData);
    const localAppDataBefore = await listMatchingAppDataEntries(realLocalAppData);

    const exePath = path.join(workingBundleDir, 'Desktop Reminder.exe');
    const baseEnv = {
      ...process.env,
      DESKTOP_REMINDER_NO_ERROR_DIALOG: '1'
    };
    delete baseEnv.DESKTOP_REMINDER_DATA_DIR;
    delete baseEnv.DESKTOP_REMINDER_USER_DATA_DIR;

    // 1. Happy-path zero-trace portable launch
    const child = spawn(exePath, [], {
      cwd: workingBundleDir,
      env: baseEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });

    const dataDir = path.join(workingBundleDir, 'data');
    const logPath = path.join(dataDir, '.runtime', 'logs', 'main.log');
    try {
      await waitForCondition(async () => {
        if (child.exitCode !== null) {
          throw new Error(`Desktop Reminder.exe exited prematurely with code ${child.exitCode}. stderr: ${stderr}`);
        }
        await fs.stat(path.join(dataDir, 'tasks', 'reminders.md'));
        await fs.stat(path.join(dataDir, 'china-workdays.json'));
        await fs.stat(path.join(dataDir, 'settings.example.json'));
        await fs.stat(path.join(dataDir, '.runtime', 'user-data'));
        const logText = await fs.readFile(logPath, 'utf8');
        return logText.includes('Desktop Reminder window ready.');
      }, 30_000, 'portable bootstrap and window ready log');

      await assertNoNewAppDataEntries(realAppData, appDataBefore, 'APPDATA');
      await assertNoNewAppDataEntries(realLocalAppData, localAppDataBefore, 'LOCALAPPDATA');
    } finally {
      await stopWindowsProcess(child);
    }

    // 2. Unwritable data directory fails cleanly with non-zero exit and zero APPDATA pollution
    const blockingFile = path.join(tempRoot, 'not-a-directory');
    await fs.writeFile(blockingFile, 'blocker', 'utf8');
    const failResult = spawnSync(exePath, [`--data-dir=${blockingFile}`], {
      cwd: workingBundleDir,
      env: baseEnv,
      timeout: 15_000,
      encoding: 'utf8'
    });
    assert.notEqual(failResult.status, 0, 'Expected non-zero exit when --data-dir is not writable');
    await assertNoNewAppDataEntries(realAppData, appDataBefore, 'APPDATA (after read-only failure)');
    await assertNoNewAppDataEntries(realLocalAppData, localAppDataBefore, 'LOCALAPPDATA (after read-only failure)');

    console.log('Windows portable smoke test passed (Zero-Trace verified).');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
}

runSmoke().catch((error) => {
  console.error('Windows portable smoke test failed:', error);
  process.exit(1);
});
