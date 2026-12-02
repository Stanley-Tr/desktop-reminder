const fs = require('node:fs/promises');

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY']);
const DEFAULT_RETRY_DELAYS_MS = [20, 50, 80];

let tempFileCounter = 0;

async function atomicWriteFile(filePath, content, options = {}) {
  const fsApi = options.fs || fs;
  const retryDelaysMs = options.retryDelaysMs || DEFAULT_RETRY_DELAYS_MS;
  const sleep = options.sleep || defaultSleep;
  tempFileCounter += 1;
  const temporaryPath = `${filePath}.${process.pid}.${tempFileCounter}.tmp`;

  try {
    await fsApi.writeFile(temporaryPath, content, 'utf8');
    await renameWithRetry(fsApi, temporaryPath, filePath, retryDelaysMs, sleep);
  } catch (error) {
    await cleanupTemporaryFile(fsApi, temporaryPath);
    throw error;
  }
}

async function renameWithRetry(fsApi, sourcePath, targetPath, retryDelaysMs, sleep) {
  let attempt = 0;
  while (true) {
    try {
      await fsApi.rename(sourcePath, targetPath);
      return;
    } catch (error) {
      if (!RETRYABLE_RENAME_CODES.has(error?.code) || attempt >= retryDelaysMs.length) {
        throw error;
      }
      await sleep(retryDelaysMs[attempt]);
      attempt += 1;
    }
  }
}

async function cleanupTemporaryFile(fsApi, temporaryPath) {
  try {
    await fsApi.unlink(temporaryPath);
  } catch (cleanupError) {
    if (cleanupError?.code !== 'ENOENT') {
      console.error(`Unable to remove temporary file: ${temporaryPath}.`, cleanupError);
    }
  }
}

function defaultSleep(delayMs) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

module.exports = { atomicWriteFile };
