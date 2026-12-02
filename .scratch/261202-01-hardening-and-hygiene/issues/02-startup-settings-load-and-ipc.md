# 02 - Startup Settings, Missing tasks/ Handling & settings:get IPC

Status: resolved

## Scope
- Treat `ENOENT` in `SettingsService.load()` as silent default settings (no `SETTINGS_RELOAD_FAILED`); malformed JSON or non-`ENOENT` errors still report `SETTINGS_RELOAD_FAILED`.
- Publish `notifyOperationError` in `TaskOperations.load()` when `result.error` is present (consistent with `reload()`), so missing `data/tasks/` reports `REMINDER_LOAD_FAILED` instead of silent empty state.
- Add read-only `settings:get` IPC channel and use it in renderer `initialize()` to eliminate startup double disk read, shortcut re-registration, and duplicate `load()`.
- Sync `src/main.js`, `src/preload.js`, `src/renderer/backend-contract.d.ts`, `src/renderer/electron-backend.mjs`, `src/renderer/fake-backend.mjs`, ordering harness, and `tests/preload-handlers.test.js`.

## Acceptance Criteria
- Missing `data/settings.json` starts cleanly with defaults and no error banner.
- Missing `data/tasks/` publishes `REMINDER_LOAD_FAILED` on initial load.
- Startup reads `settings.json` once and does not broadcast `settings:changed` or double-load tasks.
- Ordering harness contract check and Electron ordering suite pass.

## Comments
- Verified via `npm run check` (173/173 pass), `tests/preload-handlers.test.js`, and `tests/e2e/task-operation-ordering.spec.js` (17/17 pass on Linux `xvfb-run`). Reviewed against `f110b230424293b397fffed4d25a39e91f21a516`.
