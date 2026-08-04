const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');

class ExternalEditor {
  constructor({ command, reminderPath }) {
    this.command = command;
    this.reminderPath = reminderPath;
  }

  setCommand(command) {
    this.command = command;
  }

  async open() {
    await fs.access(this.command);

    await new Promise((resolve, reject) => {
      const child = spawn(this.command, [this.reminderPath], {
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
