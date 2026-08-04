const fs = require('node:fs/promises');

class FileReminderRepository {
  constructor(filePath) {
    this.filePath = filePath;
  }

  read() {
    return fs.readFile(this.filePath, 'utf8');
  }

  write(markdown) {
    return fs.writeFile(this.filePath, markdown, 'utf8');
  }
}

module.exports = { FileReminderRepository };
