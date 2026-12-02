const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { assertValidTaskDocumentName } = require('../shared/task-document-name');

class ExternalEditor {
  constructor({ command, taskDocumentsPath, fsApi = fs, spawnProcess = spawn }) {
    this.command = command;
    this.taskDocumentsPath = taskDocumentsPath;
    this.fsApi = fsApi;
    this.spawnProcess = spawnProcess;
  }

  setCommand(command) {
    this.command = command;
  }

  async open(taskDocumentName) {
    assertValidTaskDocumentName(taskDocumentName);

    await assertRegularFile(this.fsApi, this.command, 'Configured editor command must point to an existing file.');
    const taskDocumentPath = path.join(this.taskDocumentsPath, taskDocumentName);
    await assertRegularFile(this.fsApi, taskDocumentPath, 'Task Document must be an existing file.');

    await new Promise((resolve, reject) => {
      const child = this.spawnProcess(this.command, [taskDocumentPath], {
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

async function assertRegularFile(fsApi, filePath, message) {
  const stats = await fsApi.stat(filePath);
  if (!stats.isFile()) {
    throw new Error(message);
  }
}

module.exports = { ExternalEditor };
