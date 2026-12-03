# Windows Portable Hardening — Stage 1 (261203-01)

Status: approved (user confirmed Preflight scope, test seams, and review base SHA)

## Preflight

- **Review Base SHA**: `ae2e4631101f99fe12504eb3e9052783a98cdf6d`
- **Target Branch**: `feat/portable-hardening`
- **Authoritative Scope**:
  1. **Zero-Trace Portable Isolation (`src/infrastructure/runtime-paths.js`, `src/main.js`)**:
     - Support `--data-dir=<path>` / `--data-dir <path>` CLI override (`DESKTOP_REMINDER_DATA_DIR` > `--data-dir` > packaged exe-adjacent `data/` > dev `appRoot/data`).
     - In packaged mode (`app.isPackaged`), when `DESKTOP_REMINDER_USER_DATA_DIR` is not set, redirect `userData`, `sessionData`, and `crashDumps` into `<dataDirectory>/.runtime/` **before** calling `app.requestSingleInstanceLock()`, so the app writes zero profile/cache data to `%APPDATA%` / `%LOCALAPPDATA%` and separate portable copies do not collide on single-instance locks.
     - Preserve existing dev-mode and `DESKTOP_REMINDER_USER_DATA_DIR` test-override behavior unchanged.
     - Verify `dataDirectory` writability during packaged startup; on read-only / permission-denied directories, show a native `dialog.showErrorBox` with actionable guidance and exit non-zero cleanly instead of hanging silently.
  2. **Portable External Command Resolution (`src/infrastructure/portable-command.js`, `src/infrastructure/external-editor.js`, `src/infrastructure/external-link-opener.js`)**:
     - Preserve the existing security contract (`docs/validation-guide.md`, `docs/desktop-reminder-reference.md`): **no silent fallback** to other editors or browsers when the configured command is missing or invalid.
     - Support Windows `%VAR%` environment variable expansion (e.g., `%LOCALAPPDATA%`, `%WINDIR%`, `%ProgramFiles%`) and relative paths resolved against the portable executable directory (or repo root in dev), while still enforcing regular-file checks and `shell: false`.
     - Bundle `settings.example.json` in `bundled-data/` and seed `data/settings.example.json` with `COPYFILE_EXCL` on packaged startup without touching or creating `settings.json`.
  3. **Multi-Monitor Window Bounds Resilience (`src/domain/window-bounds.js`, `src/infrastructure/window-manager.js`)**:
     - Extend `resolveWindowBounds` with an optional `allWorkAreas` parameter (backwards-compatible with single-`workArea` callers).
     - Validate saved bounds across all connected displays (`screen.getAllDisplays()`) and require a minimum visible intersection (`>= 48px` width and `>= 18px` height) so windows migrated across monitor setups never get stranded off-screen or as an ungrabbable 1–5px sliver; fall back to primary display bottom-right when off-screen.
  4. **Lifecycle Hardening, Native Startup Errors & Rolling Log (`src/infrastructure/portable-logger.js`, `src/infrastructure/tray-manager.js`, `src/main.js`)**:
     - Add bounded size-rotating file logging under `<dataDirectory>/.runtime/logs/main.log` (max 512 KB, 1 rotated backup `main.log.1`, best-effort so log I/O never crashes the app).
     - Handle `uncaughtException`, `unhandledRejection`, fatal `whenReady()` errors (native `dialog.showErrorBox` + log + `app.exit(1)`), and `render-process-gone` recovery/reporting.
     - Wrap `TrayManager.create()` in safe error handling so a failing shell tray never blocks window startup.
  5. **Upgrade-Safe Workday Schedule (`src/infrastructure/runtime-paths.js`, `src/infrastructure/china-workday-schedule-repository.js`)**:
     - Always ensure missing `data/china-workdays.json` and `data/settings.example.json` are seeded with `COPYFILE_EXCL` on packaged startup even when `data/tasks/` already exists (never overwriting existing user files).
     - Allow `ChinaWorkdayScheduleRepository` to fall back to `bundled-data/china-workdays.json` only on `ENOENT` (malformed user JSON still surfaces an explicit error).
  6. **Packaging Polish & Release Integrity (`package.json`, `scripts/`, `assets/`, `.github/workflows/`)**:
     - Generate reproducible multi-resolution Windows `.ico` icons (`assets/app-icon.ico` and `assets/tray-icon.ico`) for crisp HiDPI rendering.
     - Add `scripts/after-pack.cjs` (`build.afterPack`) to prune unused Chromium `locales/*.pak` files, retaining only `en-US.pak` and `zh-CN.pak`.
     - Package the portable `.zip` with a clean single top-level directory (`Desktop-Reminder-<version>-win-x64/`) and a concise `README-PORTABLE.txt`.
     - Update `.github/workflows/release.yml` to verify `v<package.json version>` tag alignment and publish `SHA256SUMS.txt` alongside the `.zip`.
     - Add a Windows packaged-binary smoke test script (`scripts/smoke-packaged-win.cjs`) run in `.github/workflows/validate.yml` and `.github/workflows/release.yml` verifying real `.exe` launch, `data/` seeding, `.runtime/` isolation, zero `%APPDATA%` / `%LOCALAPPDATA%` pollution, and clean termination.
- **Out of Scope**:
  - Architecture rewrite (Tauri / WebView2 / Rust / native rewrite);
  - Authenticode code signing certificates;
  - Changes to Task Markdown syntax, views, card `...` menu items, or IPC contract.

## Approved Public Test Seams & Limitations

1. **Runtime paths, CLI override, writability & bootstrap unit seam (`tests/runtime-paths.test.js`)**:
   - Tests path resolution precedence (`env` > `--data-dir` > packaged > dev), packaged `.runtime/` derivation, read-only directory detection, upgrade-safe seeding when `data/tasks/` already exists, and non-overwrite guarantees.
   - *Cannot prove*: real Electron `app.setPath` timing or Windows NTFS ACL behavior.
2. **Portable command resolution seam (`tests/external-editor.test.js`, `tests/external-link-opener.test.js`)**:
   - Tests `%VAR%` expansion, relative-path resolution against base directory, unexpanded/missing variable rejection, and strict no-fallback preservation.
   - *Cannot prove*: third-party Windows binary execution semantics.
3. **Multi-monitor bounds & logger/tray resilience unit seams (`tests/window-bounds.test.js`, `tests/tray-manager.test.js`, `tests/portable-logger.test.js`, `tests/infrastructure.test.js`)**:
   - Tests multi-display visibility, sliver fallback, log rotation bounds, tray-init failure recovery, and `ENOENT`-only workday schedule fallback.
   - *Cannot prove*: live Windows multi-DPI scaling or shell tray visibility quirks.
4. **Full local test suite (`npm test`)**:
   - Proves syntax checks, all Node unit tests, and Playwright Electron E2E tests (including isolated profile concurrency and ordering harness) remain green.
   - *Cannot prove*: `electron-builder` packaging output or Windows `.exe` runtime behavior on Linux.
5. **Windows CI packaged-exe smoke seam (`scripts/smoke-packaged-win.cjs` in `.github/workflows/validate.yml` & `.github/workflows/release.yml`)**:
   - Runs the actual built `Desktop Reminder.exe` on `windows-latest`, verifies `data/` and `data/.runtime/` creation, asserts zero new files under `%APPDATA%` / `%LOCALAPPDATA%` for the app, verifies locale pruning, zip single-root layout, and clean exit.
   - *Cannot prove*: Windows SmartScreen reputation prompts or human visual inspection on physical HiDPI monitors.

## Acceptance Criteria

- All existing and new Node unit tests pass (`npm run check`), and Playwright Electron E2E suite passes (`npm test` on Windows CI / supported runner).
- Packaged mode writes zero files to `%APPDATA%` / `%LOCALAPPDATA%` for Desktop Reminder; all Chromium profile, session, crash dump, and log files live under `<dataDirectory>/.runtime/`.
- Relative paths and `%VAR%` paths work in `editor.command` and `browser.command` while preserving strict no-fallback validation.
- Multi-monitor saved window bounds are preserved on secondary screens and reset when off-screen or reduced to an ungrabbable sliver.
- Startup failures and read-only directories display a native error dialog, log to `main.log`, and exit non-zero cleanly.
- Missing `china-workdays.json` falls back to bundled data on `ENOENT` and is seeded safely on upgrade without overwriting user files.
- `dist` portable zip has a single top-level directory, pruned locales (`en-US`/`zh-CN` only), multi-resolution `.ico`, `README-PORTABLE.txt`, `SHA256SUMS.txt` on release, and passes Windows CI real-`.exe` smoke verification.

## Review & Verification

- **Reviewed Scope**: Working tree on `feat/portable-hardening` against Review Base SHA `ae2e4631101f99fe12504eb3e9052783a98cdf6d`.
- **Self-Review Findings & Dispositions**:
  1. `scripts/smoke-packaged-win.cjs` initially overrode `env.APPDATA`/`LOCALAPPDATA`, which would not catch Win32 `SHGetKnownFolderPath` writes. **Fixed**: replaced with before/after snapshot delta assertions on the real OS `APPDATA` and `LOCALAPPDATA` directories.
  2. `src/main.js` did not pre-create `.runtime` subdirectories or redirect Electron's `logs` path before `app.setPath(...)`. **Fixed**: pre-creates `userData`, `sessionData`, `crashDumps`, and `logs` directories and calls `app.setPath('logs', ...)` before `app.requestSingleInstanceLock()`.
- **Local Verification**:
  - `npm run check`: **188 / 188 passed** (0 failures).
  - `xvfb-run -a npm run test:e2e` (Linux Xvfb): 51 / 54 passed; the 3 Linux-only failures are Windows-specific `where.exe` lookup (`desktop-reminder.spec.js:158`) and Linux `.check()` post-click race (`:456`, `:480`). Full Windows E2E + real packaged `.exe` Zero-Trace smoke verification to be confirmed on `windows-latest` CI.

