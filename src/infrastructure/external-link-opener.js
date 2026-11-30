const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const { isValidHttpUrl } = require('../shared/simple-markdown-links');
const { DEFAULT_BROWSER_COMMAND } = require('../domain/settings');

const DEFAULT_CHROME_PATH = DEFAULT_BROWSER_COMMAND;

class ExternalLinkOpener {
  constructor({ command = DEFAULT_CHROME_PATH, spawnProcess = spawn } = {}) {
    this.command = command;
    this.spawnProcess = spawnProcess;
  }

  setCommand(command) {
    this.command = command;
  }

  async checkAvailability() {
    if (typeof this.command !== 'string' || this.command.length === 0) {
      throw new TypeError('Browser command must be a non-empty executable path.');
    }
    const stats = await fs.stat(this.command);
    if (!stats.isFile()) {
      throw new TypeError('Browser command must point to an executable file.');
    }
  }

  async open(url) {
    if (!isValidHttpUrl(url)) {
      throw new TypeError('External link must be an absolute HTTP or HTTPS URL.');
    }
    await this.checkAvailability();

    await new Promise((resolve, reject) => {
      const child = this.spawnProcess(this.command, [url], {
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
