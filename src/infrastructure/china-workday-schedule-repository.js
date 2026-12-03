const fs = require('node:fs/promises');

class ChinaWorkdayScheduleRepository {
  constructor(filePath, { fallbackFilePath = null, fsApi = fs } = {}) {
    this.filePath = filePath;
    this.fallbackFilePath = fallbackFilePath;
    this.fsApi = fsApi;
  }

  async read() {
    try {
      return JSON.parse(await this.fsApi.readFile(this.filePath, 'utf8'));
    } catch (error) {
      if (error?.code === 'ENOENT' && this.fallbackFilePath && this.fallbackFilePath !== this.filePath) {
        return JSON.parse(await this.fsApi.readFile(this.fallbackFilePath, 'utf8'));
      }
      throw error;
    }
  }
}

module.exports = { ChinaWorkdayScheduleRepository };
