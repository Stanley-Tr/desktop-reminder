import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultSettings } from '../src/domain/settings.js';
import { createElectronBackend } from '../src/renderer/electron-backend.mjs';
import { createFrontendPreferences } from '../src/renderer/frontend-preferences.mjs';
import { createFakeBackend } from '../src/renderer/fake-backend.mjs';
import { mountDesktopReminder } from '../src/renderer/renderer.mjs';

test('frontend and adapters import without DOM, Electron or backend initialization', () => {
  assert.equal(typeof mountDesktopReminder, 'function');
  assert.equal(globalThis.window, undefined);
  assert.equal(globalThis.document, undefined);
});

test('frontend defaults match existing settings without host configuration or mutable aliases', () => {
  const settings = createDefaultSettings();
  assert.deepEqual(createFrontendPreferences(), createFrontendPreferences(settings));
  const preferences = createFrontendPreferences(settings);
  assert.deepEqual(Object.keys(preferences.window).sort(), [
    'backgroundColor', 'backgroundOpacity', 'cornerRadius', 'outerPadding'
  ]);
  assert.equal(preferences.editor, undefined);
  assert.equal(preferences.shortcut, undefined);
  preferences.text.itemFontSize = 99;
  preferences.emptyState.activeTitle = 'Changed';
  assert.equal(settings.text.itemFontSize, 15);
  assert.notEqual(createFrontendPreferences().emptyState.activeTitle, 'Changed');
});

test('production and fake expose the same semantic interface, without presentation or transport', () => {
  const { bridge } = createBridge();
  const production = createElectronBackend(bridge, () => {});
  const { backend: fake } = createFakeBackend();
  assert.deepEqual(Object.keys(production).sort(), Object.keys(fake).sort());
  for (const group of Object.keys(production)) {
    assert.deepEqual(Object.keys(production[group]).sort(), Object.keys(fake[group]).sort());
    for (const method of Object.values(production[group])) {
      assert.equal(typeof method, 'function');
    }
  }
  assert.equal(production.reminders, bridge.reminders);
  assert.equal(production.app, bridge.app);
  assert.equal(production.invoke, undefined);
  assert.equal(production.preferences, undefined);
});

test('settings results become separate frontend preferences and the contract returns void', async () => {
  const { bridge, settings } = createBridge();
  const received = [];
  const backend = createElectronBackend(bridge, (value) => received.push(value));
  assert.equal(await backend.settings.reload(), undefined);
  assert.deepEqual(received, [createFrontendPreferences(settings)]);
  assert.equal(received[0].editor, undefined);
  assert.equal(received[0].window.defaultWidth, undefined);
});

test('settings event updates preferences before notifying a payload-free subscriber', () => {
  const { bridge, settings, emit } = createBridge();
  const order = [];
  const backend = createElectronBackend(bridge, (preferences) => {
    order.push(['preferences', preferences.text.itemFontSize]);
  });
  const unsubscribe = backend.events.onSettingsChanged((...args) => {
    order.push(['event', ...args]);
  });
  emit('settingsChanged', { ...settings, text: { ...settings.text, itemFontSize: 19 } });
  assert.deepEqual(order, [['preferences', 19], ['event']]);
  unsubscribe();
  unsubscribe();
  emit('settingsChanged', settings);
  assert.equal(order.length, 2);
  assert.throws(() => backend.events.onSettingsChanged(null), /callback/);
});

test('settings event/reply ordering is preserved, not deduplicated by the adapter', async () => {
  const { bridge, settings, emit } = createBridge();
  let resolve;
  bridge.settings.reload = () => new Promise((accept) => { resolve = accept; });
  const received = [];
  const backend = createElectronBackend(bridge, (value) => received.push(value.text.itemFontSize));
  backend.events.onSettingsChanged(() => {});
  const reloading = backend.settings.reload();
  emit('settingsChanged', { ...settings, text: { ...settings.text, itemFontSize: 19 } });
  resolve({ ...settings, text: { ...settings.text, itemFontSize: 21 } });
  await reloading;
  assert.deepEqual(received, [19, 21]);
});

test('rejections remain rejections without default settings or fake successful updates', async () => {
  const { bridge } = createBridge();
  bridge.settings.reload = async () => { throw new Error('Settings unavailable'); };
  const received = [];
  const backend = createElectronBackend(bridge, (value) => received.push(value));
  await assert.rejects(backend.settings.reload(), /Settings unavailable/);
  assert.deepEqual(received, []);
  assert.throws(() => createElectronBackend(undefined, () => {}), /preload bridge/);
  assert.throws(() => createElectronBackend(bridge, undefined), /receiver/);
});

function createBridge() {
  const settings = createDefaultSettings();
  const listeners = new Map();
  const subscribe = (name, callback) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(callback);
    return () => listeners.get(name).delete(callback);
  };
  const { backend } = createFakeBackend();
  const bridge = {
    reminders: backend.reminders,
    app: backend.app,
    settings: { get: async () => settings, reload: async () => settings },
    events: {
      onRemindersChanged: backend.events.onRemindersChanged,
      onViewChanged: backend.events.onViewChanged,
      onOperationError: backend.events.onOperationError,
      onSettingsChanged: (callback) => subscribe('settingsChanged', callback)
    }
  };
  return {
    bridge,
    settings,
    emit: (name, payload) => listeners.get(name)?.forEach((callback) => callback(payload))
  };
}
