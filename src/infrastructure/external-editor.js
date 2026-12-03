const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { assertValidTaskDocumentName } = require('../shared/task-document-name');
const { resolvePortableCommandPath } = require('./portable-command');

class ExternalEditor {
  constructor({
    command,
    taskDocumentsPath,
    baseDirectory = null,
    env = process.env,
    fsApi = fs,
    spawnProcess = spawn
  }) {
    this.command = command;
    this.taskDocumentsPath = taskDocumentsPath;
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

  async open(taskDocumentName) {
    assertValidTaskDocumentName(taskDocumentName);

    const resolvedCommand = this.resolveCommandPath();
    if (!resolvedCommand) {
      throw new Error('Configured editor command must point to an existing file.');
    }
    await assertRegularFile(this.fsApi, resolvedCommand, 'Configured editor command must point to an existing file.');
    const taskDocumentPath = path.join(this.taskDocumentsPath, taskDocumentName);
    await assertRegularFile(this.fsApi, taskDocumentPath, 'Task Document must be an existing file.');

    await new Promise((resolve, reject) => {
      const child = this.spawnProcess(resolvedCommand, [taskDocumentPath], {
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
