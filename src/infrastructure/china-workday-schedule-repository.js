const fs = require('node:fs/promises');

class ChinaWorkdayScheduleRepository {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async read() {
    return JSON.parse(await fs.readFile(this.filePath, 'utf8'));
  }
}

module.exports = { ChinaWorkdayScheduleRepository };
