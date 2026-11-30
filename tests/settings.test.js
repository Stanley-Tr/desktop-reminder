const assert = require('node:assert/strict');
const test = require('node:test');
const { DEFAULT_SETTINGS, createDefaultSettings, parseSettings } = require('../src/domain/settings');

test('uses complete built-in defaults for invalid JSON', () => {
  assert.deepEqual(parseSettings('{'), createDefaultSettings());
});

test('merges valid settings fields and falls back only invalid or missing fields', () => {
  const settings = parseSettings(JSON.stringify({
    window: { defaultWidth: 500, backgroundOpacity: 2, screenMargin: 12 },
    text: { fontFamily: 'Arial', itemColor: 'blue' },
    checkbox: { size: 20, accentColor: '#123ABC' },
    shortcut: { show: 'CommandOrControl+Shift+R' },
    unknown: { ignored: true }
  }));

  assert.equal(settings.window.defaultWidth, 500);
  assert.equal(settings.window.screenMargin, 12);
  assert.equal(settings.window.backgroundOpacity, DEFAULT_SETTINGS.window.backgroundOpacity);
  assert.equal(settings.text.fontFamily, 'Arial');
  assert.equal(settings.text.itemColor, DEFAULT_SETTINGS.text.itemColor);
  assert.equal(settings.checkbox.size, 20);
  assert.equal(settings.checkbox.accentColor, '#123ABC');
  assert.equal(settings.editor.command, DEFAULT_SETTINGS.editor.command);
  assert.equal(settings.shortcut.show, 'CommandOrControl+Shift+R');
  assert.equal(settings.emptyState.upcomingTitle, DEFAULT_SETTINGS.emptyState.upcomingTitle);
  assert.equal(Object.hasOwn(settings, 'unknown'), false);
});

test('falls back to the default show shortcut when the setting is empty', () => {
  const settings = parseSettings(JSON.stringify({ shortcut: { show: '' } }));

  assert.equal(settings.shortcut.show, DEFAULT_SETTINGS.shortcut.show);
});

test('uses the default browser command only when the browser setting is missing', () => {
  for (const candidate of [{}, { browser: {} }]) {
    assert.equal(parseSettings(JSON.stringify(candidate)).browser.command, DEFAULT_SETTINGS.browser.command);
  }

  assert.equal(parseSettings(JSON.stringify({
    browser: { command: 'D:\\Apps\\Browser\\browser.exe' }
  })).browser.command, 'D:\\Apps\\Browser\\browser.exe');
});

test('keeps explicit invalid browser commands unusable without discarding other settings', () => {
  for (const browser of [
    { command: '' },
    { command: 42 },
    { command: null },
    null,
    'not an object'
  ]) {
    const settings = parseSettings(JSON.stringify({
      browser,
      window: { defaultWidth: 512 }
    }));

    assert.equal(settings.browser.command, '');
    assert.equal(settings.window.defaultWidth, 512);
  }
});

test('returns independent settings objects', () => {
  const settings = createDefaultSettings();
  settings.window.defaultWidth = 999;

  assert.equal(createDefaultSettings().window.defaultWidth, DEFAULT_SETTINGS.window.defaultWidth);
});
