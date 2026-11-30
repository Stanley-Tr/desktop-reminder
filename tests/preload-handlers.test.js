const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {
  assertPreloadHandlers,
  createOrderingIpcHandlers
} = require('./helpers/ordering-harness.cjs');

const preload = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload.js'), 'utf8');

test('ordering harness rejects a missing real preload handler with its channel name', () => {
  const handlers = createOrderingIpcHandlers({});
  assertPreloadHandlers(preload, handlers);
  delete handlers['app:check-external-link-availability'];

  assert.throws(
    () => assertPreloadHandlers(preload, handlers),
    /Missing preload IPC handlers: app:check-external-link-availability/
  );
});
