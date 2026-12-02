const { createDefaultSettings, mergeSettings } = require('../domain/settings');

class SettingsService {
  constructor(settingsStore) {
    this.settingsStore = settingsStore;
  }

  async load() {
    try {
      return mergeSettings(await this.settingsStore.read());
    } catch (error) {
      if (error?.code === 'ENOENT') {
        return createDefaultSettings();
      }
      console.error('Unable to load settings.', error);
      const settings = createDefaultSettings();
      Object.defineProperty(settings, 'operationErrorCode', {
        value: 'SETTINGS_RELOAD_FAILED',
        enumerable: false
      });
      return settings;
    }
  }
}

module.exports = { SettingsService };
