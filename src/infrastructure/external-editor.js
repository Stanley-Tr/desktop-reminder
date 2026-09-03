const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const path = require('node:path');

class ExternalEditor {
  constructor({ command, taskDocumentsPath }) {
    this.command = command;
    this.taskDocumentsPath = taskDocumentsPath;
  }

  setCommand(command) {
    this.command = command;
  }

  async open(taskDocumentName) {
    if (typeof taskDocumentName !== 'string'
      || path.basename(taskDocumentName) !== taskDocumentName
      || path.extname(taskDocumentName).toLowerCase() !== '.md') {
      throw new TypeError('Task Document name must be a direct Markdown file name.');
    }

    await fs.access(this.command);
    const taskDocumentPath = path.join(this.taskDocumentsPath, taskDocumentName);
    await fs.access(taskDocumentPath);

    await new Promise((resolve, reject) => {
      const child = spawn(this.command, [taskDocumentPath], {
        detached: true,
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

module.exports = { ExternalEditor };
