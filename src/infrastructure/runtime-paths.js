const fs = require('node:fs/promises');
const { constants: fsConstants } = require('node:fs');
const path = require('node:path');

function resolveRuntimePaths({
  isPackaged = false,
  env = process.env,
  appRoot,
  execPath = process.execPath,
  resourcesPath = process.resourcesPath
}) {
  const configuredDirectory = env?.DESKTOP_REMINDER_DATA_DIR;
  let dataDirectory;
  if (configuredDirectory) {
    dataDirectory = path.resolve(configuredDirectory);
  } else if (isPackaged) {
    dataDirectory = path.join(path.dirname(execPath), 'data');
  } else {
    dataDirectory = path.join(appRoot, 'data');
  }

  const trayIconPath = isPackaged
    ? path.join(resourcesPath, 'assets', 'tray-icon.png')
    : path.join(appRoot, 'assets', 'tray-icon.png');

  const bundledDataDirectory = isPackaged
    ? path.join(resourcesPath, 'bundled-data')
    : path.join(appRoot, 'data');

  return { dataDirectory, trayIconPath, bundledDataDirectory };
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

  const tasksDirectory = path.join(dataDirectory, 'tasks');
  if (await pathExists(fsApi, tasksDirectory)) {
    return false;
  }

  await fsApi.mkdir(tasksDirectory, { recursive: true });
  await copyIfMissing(
    fsApi,
    path.join(bundledDataDirectory, 'reminders.example.md'),
    path.join(tasksDirectory, 'reminders.md')
  );
  await copyIfMissing(
    fsApi,
    path.join(bundledDataDirectory, 'china-workdays.json'),
    path.join(dataDirectory, 'china-workdays.json')
  );
  return true;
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
    return;
  }
  try {
    await fsApi.copyFile(sourcePath, targetPath, fsConstants.COPYFILE_EXCL);
  } catch (error) {
    if (error?.code !== 'EEXIST') {
      throw error;
    }
  }
}

module.exports = {
  resolveRuntimePaths,
  bootstrapPackagedDataDirectory
};
