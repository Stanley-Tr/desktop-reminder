const fsSync = require('node:fs');
const path = require('node:path');

const DEFAULT_MAX_LOG_BYTES = 512 * 1024;

function createPortableLogger({
  logFilePath = null,
  maxBytes = DEFAULT_MAX_LOG_BYTES,
  fsApi = fsSync,
  now = () => new Date(),
  consoleApi = console
} = {}) {
  function write(level, message, detail) {
    const line = formatLogLine(now(), level, message, detail);

    if (level === 'ERROR') {
      if (detail !== undefined) {
        consoleApi.error(message, detail);
      } else {
        consoleApi.error(message);
      }
    } else if (level === 'WARN') {
      if (detail !== undefined) {
        consoleApi.warn(message, detail);
      } else {
        consoleApi.warn(message);
      }
    }

    if (!logFilePath) {
      return;
    }

    try {
      const logDir = path.dirname(logFilePath);
      fsApi.mkdirSync(logDir, { recursive: true });
      rotateIfNeeded(fsApi, logFilePath, maxBytes);
      fsApi.appendFileSync(logFilePath, `${line}\n`, 'utf8');
    } catch {
      // Logging is strictly best-effort and must never interrupt app lifecycle.
    }
  }

  return {
    logFilePath,
    info(message, detail) {
      write('INFO', message, detail);
    },
    warn(message, detail) {
      write('WARN', message, detail);
    },
    error(message, error) {
      write('ERROR', message, error);
    }
  };
}

function rotateIfNeeded(fsApi, logFilePath, maxBytes) {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return;
  }

  let stats;
  try {
    stats = fsApi.statSync(logFilePath);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return;
    }
    throw error;
  }

  if (stats.size < maxBytes) {
    return;
  }

  const backupPath = `${logFilePath}.1`;
  try {
    fsApi.unlinkSync(backupPath);
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error;
    }
  }
  fsApi.renameSync(logFilePath, backupPath);
}

function formatLogLine(timestamp, level, message, detail) {
  const iso = timestamp instanceof Date && !Number.isNaN(timestamp.getTime())
    ? timestamp.toISOString()
    : new Date().toISOString();
  const base = `[${iso}] [${level}] ${String(message)}`;
  if (detail === undefined || detail === null) {
    return base;
  }
  if (detail instanceof Error) {
    const stack = detail.stack || detail.message || String(detail);
    return `${base} ${stack}`;
  }
  if (typeof detail === 'object') {
    try {
      return `${base} ${JSON.stringify(detail)}`;
    } catch {
      return `${base} ${String(detail)}`;
    }
  }
  return `${base} ${String(detail)}`;
}

module.exports = {
  DEFAULT_MAX_LOG_BYTES,
  createPortableLogger
};
