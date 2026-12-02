# 05 - Tests, Hooks, Cross-Platform Filename Validation & ExternalEditor

Status: resolved

## Scope
- Fix un-awaited nested `test(...)` in `tests/infrastructure.test.js`.
- Make `.githooks/pre-commit` executable (`git update-index --chmod=+x`).
- Introduce shared `src/shared/task-document-name.js` and reuse it in `src/main.js`, `src/infrastructure/task-document-repository.js`, `src/infrastructure/external-editor.js`, and `src/renderer/fake-backend.mjs` (rejecting `/`, `\`, `:`, `.`, `..`, non-`.md`).
- Replace backslashes with forward slashes in `package.json` scripts.
- Harden `ExternalEditor` (`stat().isFile()`, explicit `shell: false`, injectable `fs`/`spawn` adapters) and add `tests/external-editor.test.js`.

## Acceptance Criteria
- `node --test` passes 100% on Linux Node 24 (including `tests/infrastructure.test.js`, `tests/pre-commit.test.js`, and `tests/external-editor.test.js`).
- `npm run check` and `npm run test:fast` work cross-platform.

## Comments
- Verified via `npm run check` (173/173 pass on Linux Node 24, 0 fail, 0 cancelled) and `desktop-reminder.spec.js` IPC invalid input rejection test passing on Linux. Reviewed against `f110b230424293b397fffed4d25a39e91f21a516`.
