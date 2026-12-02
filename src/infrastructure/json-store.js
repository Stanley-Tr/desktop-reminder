const fs = require('node:fs/promises');
const path = require('node:path');
const { atomicWriteFile } = require('./atomic-write');

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async read() {
    const content = await fs.readFile(this.filePath, 'utf8');
    return JSON.parse(content);
  }

  async write(value) {
    const content = `${JSON.stringify(value, null, 2)}\n`;

    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await atomicWriteFile(this.filePath, content);
  }
}

module.exports = { JsonStore };
