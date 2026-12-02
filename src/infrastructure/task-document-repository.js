const fs = require('node:fs/promises');
const path = require('node:path');
const { assertValidTaskDocumentName } = require('../shared/task-document-name');
const { atomicWriteFile } = require('./atomic-write');

class TaskDocumentRepository {
  constructor(directoryPath, options = {}) {
    this.directoryPath = directoryPath;
    this.writeOptions = options.writeOptions || {};
  }

  async readAll() {
    const taskDocumentNames = await this.list();
    const results = await Promise.all(taskDocumentNames.map((name) => this.readDocument(name)));

    return {
      documents: results
        .filter((result) => result.document)
        .map((result) => result.document),
      failedDocumentNames: results
        .filter((result) => result.failedDocumentName)
        .map((result) => result.failedDocumentName)
    };
  }

  async list() {
    const entries = await fs.readdir(this.directoryPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && path.extname(entry.name).toLowerCase() === '.md')
      .map((entry) => entry.name)
      .sort(compareCodepoint);
  }

  read(name) {
    return fs.readFile(this.resolveDocumentPath(name), 'utf8');
  }

  write(name, markdown) {
    return atomicWriteFile(this.resolveDocumentPath(name), markdown, this.writeOptions);
  }

  async readDocument(name) {
    try {
      return { document: { name, markdown: await this.read(name) } };
    } catch (error) {
      console.error(`Unable to read Task Document: ${name}.`, error);
      return { failedDocumentName: name };
    }
  }

  resolveDocumentPath(name) {
    assertValidTaskDocumentName(name);
    return path.join(this.directoryPath, name);
  }
}

function compareCodepoint(left, right) {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

module.exports = { TaskDocumentRepository };
