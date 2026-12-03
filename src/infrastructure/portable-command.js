const path = require('node:path');

const WINDOWS_ABSOLUTE_PATH_PATTERN = /^(?:[A-Za-z]:[\\/]|\\\\)/;

function expandWindowsEnvVars(input, env = process.env) {
  if (typeof input !== 'string' || !input.includes('%') || !env || typeof env !== 'object') {
    return input;
  }

  const lookup = new Map();
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === 'string' && value.length > 0) {
      lookup.set(key.toUpperCase(), value);
    }
  }

  return input.replace(/%([^%]+)%/g, (match, name) => {
    const resolved = lookup.get(String(name).toUpperCase());
    return resolved !== undefined ? resolved : match;
  });
}

function isAbsoluteCommandPath(targetPath) {
  return path.isAbsolute(targetPath) || WINDOWS_ABSOLUTE_PATH_PATTERN.test(targetPath);
}

function resolvePortableCommandPath(command, { baseDirectory = null, env = process.env } = {}) {
  if (typeof command !== 'string') {
    return '';
  }

  const trimmed = command.trim();
  if (trimmed.length === 0) {
    return '';
  }

  const expanded = expandWindowsEnvVars(trimmed, env);
  if (isAbsoluteCommandPath(expanded) || !baseDirectory) {
    return expanded;
  }

  return path.resolve(baseDirectory, expanded);
}

module.exports = {
  expandWindowsEnvVars,
  resolvePortableCommandPath
};
