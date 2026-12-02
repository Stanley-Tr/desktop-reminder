# Hardening & Hygiene Pass (261202-01)

## Preflight

- **Review Base SHA**: `f110b230424293b397fffed4d25a39e91f21a516`
- **Branch**: `fix/hardening-and-hygiene`
- **Authoritative Scope**: Resolve the 9 prioritized engineering, security, reliability, testing, repository hygiene, and documentation drift findings confirmed during `/grill-me`.
- **Out of Scope**: Visual redesign (separate `impeccable` track), 2027 China Workday Schedule data (user-maintained), new user-facing features or Markdown syntax changes.

## Approved Public Test Seams & Limitations

1. **Task Document & Operations seam** (`tests/infrastructure.test.js`, `tests/application-services.test.js`, `tests/task-operations.test.js`): temporary Task Document directories and controlled repository adapters. Cannot prove OS-level antivirus/external editor file locking outside simulated `EPERM`/`EBUSY` errors.
2. **Frontend state & adapter seam** (`tests/task-view-state.test.mjs`, `tests/frontend-adapter.test.mjs`, `tests/fake-backend.test.mjs`): production `task-view-state` and adapter modules with controlled promises. Cannot prove Electron IPC serialization or BrowserWindow navigation blocking.
3. **IPC & ordering harness seam** (`tests/preload-handlers.test.js`, `tests/e2e/task-operation-ordering.spec.js`): real production `preload.js` and Renderer with controlled test main process. Proves IPC channel completeness and invoke/event ordering; cannot prove Windows Shell behavior.
4. **Electron E2E & Preview seam** (`tests/e2e/desktop-reminder.spec.js`, `tests/e2e/frontend-preview.spec.js`): real Electron app with isolated temporary data/profile directories. Under Linux `xvfb-run`, cannot prove Windows Shell (`Win+D`, Tray visibility, `where.exe` browser resolution); those require GitHub Actions Windows CI or local Windows manual checks.
5. **ExternalEditor unit seam** (`tests/external-editor.test.js`, new): injectable `fs` and `spawn` adapters to prove `stat().isFile()`, `shell: false`, and Task Document name rejection. Cannot prove real Windows process launch.
6. **Pre-commit hook seam** (`tests/pre-commit.test.js`): isolated temporary Git repository executing real commits with `.githooks/pre-commit`.

## Architecture & Module Boundaries

1. **Write Critical Section vs Atomic Persistence**:
   - `TaskOperations` serializes `toggle` operations via an async queue so the full `read -> transform -> write` critical section cannot overlap and lose updates.
   - `TaskDocumentRepository.write` and `JsonStore.write` perform atomic writes (`unique .tmp` + `fs.rename` + cleanup on error + up to 3 short backoff retries on `EPERM`/`EBUSY`).
2. **Single Source of Truth for Task Document Name Validation**:
   - New pure module `src/shared/task-document-name.js` validates direct `.md` Task Document names across platforms (rejects `/`, `\`, `:`, `.`, `..`, empty, control chars, non-`.md`).
   - Reused by `src/main.js`, `src/infrastructure/task-document-repository.js`, `src/infrastructure/external-editor.js`, and `src/renderer/fake-backend.mjs`.
3. **IPC Contract Sync for `settings:get`**:
   - New read-only channel `settings:get` returns the startup-loaded settings without re-reading disk, re-registering global shortcuts, or broadcasting `settings:changed`.
   - Synchronized across `src/main.js`, `src/preload.js`, `src/renderer/backend-contract.d.ts`, `src/renderer/electron-backend.mjs`, `src/renderer/fake-backend.mjs`, ordering harness, and `tests/preload-handlers.test.js`.

## Slices & Acceptance Criteria

1. `issues/01-concurrency-atomic-write-errors.md`: Serialized writes, atomic write with retry/cleanup, deterministic `list()` codepoint sorting, catalog error code mapping (preserving raw Node code in `cause`/`causeCode`), updated E2E write-failure fixture.
2. `issues/02-startup-settings-load-and-ipc.md`: Silent defaults on `settings.json` `ENOENT`, `TaskOperations.load()` publishes `notifyOperationError` on `result.error`, `settings:get` IPC eliminates startup double reload/load.
3. `issues/03-window-security-csp-and-bounds.md`: `setWindowOpenHandler`/`will-navigate` in `WindowManager` and `frontend-preview.cjs`, `auxclick` link guard, strict CSP in `index.html`, debounced `moved`/`resized` bounds save + `before-quit` flush.
4. `issues/04-renderer-error-unification-and-a11y.md`: All renderer error display routed through `taskViewState.showOperationError`, `refreshExternalLinkAvailability` does not clobber `SETTINGS_RELOAD_FAILED`, `createTaskNoteTrigger` `aria-label` uses visible text.
5. `issues/05-tests-hooks-validation-and-editor.md`: Fix un-awaited nested test in `tests/infrastructure.test.js`, executable `.githooks/pre-commit`, shared filename validation, forward-slash `package.json` scripts, `ExternalEditor` `stat().isFile()` + `shell: false` + unit tests.
6. `issues/06-repo-hygiene-and-doc-alignment.md`: Untrack `data/state.json` (add to `.gitignore`), remove `data/state-Stanley.json`, archive 3 `.prototype.html` files to `docs/archive/`, align `README.md`, `docs/validation-guide.md`, `docs/implementation-architecture.md`, `docs/design-rationale.md`.
