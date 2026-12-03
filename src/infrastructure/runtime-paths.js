const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const { constants: fsConstants } = fsSync;
const path = require('node:path');

function parseDataDirArgument(argv = process.argv) {
  if (!Array.isArray(argv)) {
    return '';
  }

  for (let index = 1; index < argv.length; index += 1) {
    const arg = String(argv[index] || '');
    if (arg.startsWith('--data-dir=')) {
      const value = arg.slice('--data-dir='.length).trim();
      if (value) {
        return value;
      }
      continue;
    }
    if (arg === '--data-dir') {
      const next = String(argv[index + 1] || '').trim();
      if (next && !next.startsWith('--')) {
        return next;
      }
    }
  }

  return '';
}

function resolveRuntimePaths({
  isPackaged = false,
  env = process.env,
  argv = [],
  appRoot,
  execPath = process.execPath,
  resourcesPath = process.resourcesPath,
  platform = process.platform
}) {
  const baseDirectory = isPackaged ? path.dirname(execPath) : appRoot;
  const envDataDir = typeof env?.DESKTOP_REMINDER_DATA_DIR === 'string'
    ? env.DESKTOP_REMINDER_DATA_DIR.trim()
    : '';
  const cliDataDir = parseDataDirArgument(argv);

  let dataDirectory;
  if (envDataDir) {
    dataDirectory = path.resolve(envDataDir);
  } else if (cliDataDir) {
    dataDirectory = path.resolve(cliDataDir);
  } else if (isPackaged) {
    dataDirectory = path.join(baseDirectory, 'data');
  } else {
    dataDirectory = path.join(appRoot, 'data');
  }

  const trayIconFileName = platform === 'win32' ? 'tray-icon.ico' : 'tray-icon.png';
  const trayIconPath = isPackaged
    ? path.join(resourcesPath, 'assets', trayIconFileName)
    : path.join(appRoot, 'assets', trayIconFileName);

  const bundledDataDirectory = isPackaged
    ? path.join(resourcesPath, 'bundled-data')
    : path.join(appRoot, 'data');

  const envUserDataDir = typeof env?.DESKTOP_REMINDER_USER_DATA_DIR === 'string'
    ? env.DESKTOP_REMINDER_USER_DATA_DIR.trim()
    : '';
  const runtimeDirectory = isPackaged ? path.join(dataDirectory, '.runtime') : null;

  let userDataDirectory = null;
  let sessionDataDirectory = null;
  let crashDumpsDirectory = null;
  if (envUserDataDir) {
    userDataDirectory = path.resolve(envUserDataDir);
  } else if (isPackaged) {
    userDataDirectory = path.join(runtimeDirectory, 'user-data');
    sessionDataDirectory = path.join(runtimeDirectory, 'session-data');
    crashDumpsDirectory = path.join(runtimeDirectory, 'crash-dumps');
  }

  const logFilePath = isPackaged
    ? path.join(runtimeDirectory, 'logs', 'main.log')
    : null;

  return {
    baseDirectory,
    dataDirectory,
    trayIconPath,
    bundledDataDirectory,
    runtimeDirectory,
    userDataDirectory,
    sessionDataDirectory,
    crashDumpsDirectory,
    logFilePath
  };
}

function verifyDirectoryWritableSync(directory, fsSyncApi = fsSync) {
  const probeFile = path.join(
    directory,
    `.desktop-reminder-write-check.${process.pid}.${Date.now()}.tmp`
  );

  try {
    fsSyncApi.mkdirSync(directory, { recursive: true });
    fsSyncApi.writeFileSync(probeFile, '', 'utf8');
    fsSyncApi.unlinkSync(probeFile);
    return { writable: true, error: null };
  } catch (error) {
    try {
      fsSyncApi.unlinkSync(probeFile);
    } catch {
      // Ignore cleanup errors for failed write probe.
    }
    return { writable: false, error };
  }
}

async function bootstrapPackagedDataDirectory({
  isPackaged = false,
  dataDirectory,
  bundledDataDirectory,
  fsApi = fs
}) {
  if (!isPackaged) {
    return false;
  }

  let createdAny = false;
  const tasksDirectory = path.join(dataDirectory, 'tasks');
  if (!(await pathExists(fsApi, tasksDirectory))) {
    await fsApi.mkdir(tasksDirectory, { recursive: true });
    createdAny = true;
    if (await copyIfMissing(
      fsApi,
      path.join(bundledDataDirectory, 'reminders.example.md'),
      path.join(tasksDirectory, 'reminders.md')
    )) {
      createdAny = true;
    }
  } else {
    await fsApi.mkdir(dataDirectory, { recursive: true });
  }

  if (await copyIfMissing(
    fsApi,
    path.join(bundledDataDirectory, 'china-workdays.json'),
    path.join(dataDirectory, 'china-workdays.json')
  )) {
    createdAny = true;
  }

  if (await copyIfMissing(
    fsApi,
    path.join(bundledDataDirectory, 'settings.example.json'),
    path.join(dataDirectory, 'settings.example.json')
  )) {
    createdAny = true;
  }

  return createdAny;
}

async function pathExists(fsApi, targetPath) {
  try {
    await fsApi.stat(targetPath);
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function copyIfMissing(fsApi, sourcePath, targetPath) {
  if (!(await pathExists(fsApi, sourcePath))) {
    return false;
  }
  try {
    await fsApi.copyFile(sourcePath, targetPath, fsConstants.COPYFILE_EXCL);
    return true;
  } catch (error) {
    if (error?.code !== 'EEXIST') {
      throw error;
    }
    return false;
  }
}

module.exports = {
  parseDataDirArgument,
  resolveRuntimePaths,
  verifyDirectoryWritableSync,
  bootstrapPackagedDataDirectory
};
