const { createDefaultSettings, mergeSettings } = require('../domain/settings');

class SettingsService {
  constructor(settingsStore) {
    this.settingsStore = settingsStore;
  }

  async load() {
    try {
      return mergeSettings(await this.settingsStore.read());
    } catch (error) {
      console.error('Unable to load settings.', error);
      return createDefaultSettings();
    }
  }
}

module.exports = { SettingsService };
