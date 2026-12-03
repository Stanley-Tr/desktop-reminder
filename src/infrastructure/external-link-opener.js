const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const { isValidHttpUrl } = require('../shared/simple-markdown-links');
const { DEFAULT_BROWSER_COMMAND } = require('../domain/settings');
const { resolvePortableCommandPath } = require('./portable-command');

const DEFAULT_CHROME_PATH = DEFAULT_BROWSER_COMMAND;

class ExternalLinkOpener {
  constructor({
    command = DEFAULT_CHROME_PATH,
    baseDirectory = null,
    env = process.env,
    fsApi = fs,
    spawnProcess = spawn
  } = {}) {
    this.command = command;
    this.baseDirectory = baseDirectory;
    this.env = env;
    this.fsApi = fsApi;
    this.spawnProcess = spawnProcess;
  }

  setCommand(command) {
    this.command = command;
  }

  resolveCommandPath() {
    return resolvePortableCommandPath(this.command, {
      baseDirectory: this.baseDirectory,
      env: this.env
    });
  }

  async checkAvailability() {
    const resolvedCommand = this.resolveCommandPath();
    if (!resolvedCommand) {
      throw new TypeError('Browser command must be a non-empty executable path.');
    }
    const stats = await this.fsApi.stat(resolvedCommand);
    if (!stats.isFile()) {
      throw new TypeError('Browser command must point to an executable file.');
    }
    return resolvedCommand;
  }

  async open(url) {
    if (!isValidHttpUrl(url)) {
      throw new TypeError('External link must be an absolute HTTP or HTTPS URL.');
    }
    const resolvedCommand = await this.checkAvailability();

    await new Promise((resolve, reject) => {
      const child = this.spawnProcess(resolvedCommand, [url], {
        detached: true,
        shell: false,
        stdio: 'ignore',
        windowsHide: true
      });
      child.once('error', reject);
      child.once('spawn', () => {
        child.unref();
        resolve();
      });
    });
  }
}

module.exports = { DEFAULT_CHROME_PATH, ExternalLinkOpener };
