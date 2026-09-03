const fs = require('node:fs/promises');
const path = require('node:path');

class TaskDocumentRepository {
  constructor(directoryPath) {
    this.directoryPath = directoryPath;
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
      .map((entry) => entry.name);
  }

  read(name) {
    return fs.readFile(this.resolveDocumentPath(name), 'utf8');
  }

  write(name, markdown) {
    return fs.writeFile(this.resolveDocumentPath(name), markdown, 'utf8');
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
    if (typeof name !== 'string'
      || path.basename(name) !== name
      || path.extname(name).toLowerCase() !== '.md') {
      throw new TypeError('Task Document name must be a direct Markdown file name.');
    }

    return path.join(this.directoryPath, name);
  }
}

module.exports = { TaskDocumentRepository };
