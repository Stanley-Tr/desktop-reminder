const fs = require('node:fs/promises');
const path = require('node:path');

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async read() {
    const content = await fs.readFile(this.filePath, 'utf8');
    return JSON.parse(content);
  }

  async write(value) {
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    const content = `${JSON.stringify(value, null, 2)}\n`;

    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(temporaryPath, content, 'utf8');
    await fs.rename(temporaryPath, this.filePath);
  }
}

module.exports = { JsonStore };
