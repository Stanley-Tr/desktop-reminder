const assert = require('node:assert/strict');
const test = require('node:test');
const { createDefaultSettings } = require('../src/domain/settings');
const { createDefaultBounds, resolveWindowBounds } = require('../src/domain/window-bounds');

const workArea = { x: 0, y: 0, width: 1920, height: 1040 };

test('calculates bottom-right default bounds with the configured margin', () => {
  const bounds = createDefaultBounds(createDefaultSettings().window, workArea);

  assert.deepEqual(bounds, { x: 1536, y: 536, width: 360, height: 480 });
});

test('uses default bounds for invalid state data', () => {
  const settings = createDefaultSettings().window;

  assert.deepEqual(resolveWindowBounds({ x: 10, y: 10, width: 'wide', height: 200 }, settings, workArea),
    createDefaultBounds(settings, workArea));
});

test('enforces minimum dimensions for valid saved bounds', () => {
  const settings = createDefaultSettings().window;

  assert.deepEqual(resolveWindowBounds({ x: 10, y: 20, width: 100, height: 120 }, settings, workArea),
    { x: 10, y: 20, width: 260, height: 180 });
});

test('falls back when saved bounds are completely outside the primary work area', () => {
  const settings = createDefaultSettings().window;

  assert.deepEqual(resolveWindowBounds({ x: 2000, y: 20, width: 360, height: 480 }, settings, workArea),
    createDefaultBounds(settings, workArea));
});

test('keeps bounds that remain partially visible', () => {
  const settings = createDefaultSettings().window;

  assert.deepEqual(resolveWindowBounds({ x: -300, y: 10, width: 360, height: 480 }, settings, workArea),
    { x: -300, y: 10, width: 360, height: 480 });
});

test('falls back when saved bounds only leave an ungrabbable sliver on screen', () => {
  const settings = createDefaultSettings().window;

  assert.deepEqual(resolveWindowBounds({ x: -355, y: 10, width: 360, height: 480 }, settings, workArea),
    createDefaultBounds(settings, workArea));
  assert.deepEqual(resolveWindowBounds({ x: 100, y: 1035, width: 360, height: 480 }, settings, workArea),
    createDefaultBounds(settings, workArea));
});

test('preserves bounds located on a connected secondary display and falls back when disconnected', () => {
  const settings = createDefaultSettings().window;
  const secondaryWorkArea = { x: 1920, y: 0, width: 1920, height: 1040 };
  const secondaryBounds = { x: 2200, y: 120, width: 360, height: 480 };

  assert.deepEqual(
    resolveWindowBounds(secondaryBounds, settings, workArea, [workArea, secondaryWorkArea]),
    secondaryBounds
  );

  assert.deepEqual(
    resolveWindowBounds(secondaryBounds, settings, workArea, [workArea]),
    createDefaultBounds(settings, workArea)
  );
});
