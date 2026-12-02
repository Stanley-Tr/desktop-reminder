import { createFrontendPreferences } from './frontend-preferences.mjs';

/**
 * Adapts the existing preload bridge without exposing its settings payload to task callers.
 * @typedef {import('./backend-contract').DesktopReminderBackend} Backend
 * @typedef {ReturnType<typeof createFrontendPreferences>} Preferences
 * @param {{reminders: Backend['reminders'], app: Backend['app'],
 * settings: {reload: () => Promise<Preferences>},
 * events: Omit<Backend['events'], 'onSettingsChanged'> & {
 * onSettingsChanged: (callback: (settings: Preferences) => void) => import('./backend-contract').Unsubscribe}}} bridge
 * @param {(preferences: ReturnType<typeof createFrontendPreferences>) => void} onPreferencesChanged
 * @returns {import('./backend-contract').DesktopReminderBackend}
 */
export function createElectronBackend(bridge, onPreferencesChanged) {
  if (!bridge || typeof onPreferencesChanged !== 'function') {
    throw new TypeError('A preload bridge and frontend preferences receiver are required.');
  }

  return {
    reminders: bridge.reminders,
    app: bridge.app,
    settings: {
      async get() {
        const settings = await bridge.settings.get();
        onPreferencesChanged(createFrontendPreferences(settings));
      },
      async reload() {
        const settings = await bridge.settings.reload();
        onPreferencesChanged(createFrontendPreferences(settings));
      }
    },
    events: {
      onRemindersChanged: bridge.events.onRemindersChanged,
      onViewChanged: bridge.events.onViewChanged,
      onOperationError: bridge.events.onOperationError,
      onSettingsChanged(callback) {
        if (typeof callback !== 'function') {
          throw new TypeError('Event callback must be a function.');
        }
        return bridge.events.onSettingsChanged((settings) => {
          onPreferencesChanged(createFrontendPreferences(settings));
          callback();
        });
      }
    }
  };
}
