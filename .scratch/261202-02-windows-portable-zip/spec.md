# Windows Portable Zip Packaging (261202-02)

## Preflight

- **Review Base SHA**: `40b165c326f9f25a3e885a1efe41df0d034026b5`
- **Branch**: `feat/windows-portable-zip`
- **Authoritative Scope**:
  - Package Desktop Reminder as an unpacked, unzip-and-run Windows x64 portable `.zip` (`Desktop-Reminder-<version>-win-x64.zip`) via `electron-builder` (no installer, no single-file self-extracting `.exe` wrapper).
  - Resolve runtime paths via `src/infrastructure/runtime-paths.js`:
    - `DESKTOP_REMINDER_DATA_DIR` overrides everything;
    - Development (`!app.isPackaged`) retains `path.join(appRoot, 'data')` without auto-creating missing `data/tasks/`;
    - Packaged (`app.isPackaged`) uses `path.join(path.dirname(process.execPath), 'data')` alongside `Desktop Reminder.exe`, and loads unpacked `tray-icon.png` and `bundled-data/` from `process.resourcesPath`.
  - First-run bootstrap in packaged mode only: if `data/tasks/` does not exist yet, create `data/tasks/` and copy bundled `reminders.example.md` (`-> data/tasks/reminders.md`) and `china-workdays.json` (`-> data/china-workdays.json`) with `COPYFILE_EXCL` (never overwriting existing user files).
  - Generate `assets/app-icon.png` (`256x256`) from `assets/tray-icon.png` for Windows `.exe` icon requirements.
  - Add `.github/workflows/release.yml` (`workflow_dispatch` + `v*` tag push on `windows-latest`) and smoke-verify `npm run dist:dir` in `.github/workflows/validate.yml`.
  - Update `README.md` and `docs/design-rationale.md`.
- **Out of Scope**: NSIS installer, auto-updater, code signing certificates.

## Approved Public Test Seams & Limitations

1. **Runtime paths & bootstrap unit seam** (`tests/runtime-paths.test.js`): pure function tests for dev, env-override, and packaged path resolution, plus temporary-directory tests for first-run seeding and non-overwrite guarantees. Cannot prove real `electron-builder` packaging or Windows `.exe` launch.
2. **Windows CI packaging smoke seam** (`.github/workflows/validate.yml` running `npm run dist:dir` on `windows-latest`): proves `electron-builder` produces the unpacked Windows x64 directory with `Desktop Reminder.exe`, `resources/assets/tray-icon.png`, and `resources/bundled-data/`. Cannot prove Windows SmartScreen or manual double-click Tray UX (requires manual check on Windows 11).

## Acceptance Criteria

- `npm run check` passes 100% including `tests/runtime-paths.test.js`.
- Windows CI `Validate` passes `npm test` and `npm run dist:dir` with expected portable layout.
- `.github/workflows/release.yml` builds `Desktop-Reminder-<version>-win-x64.zip`, uploads workflow artifacts, and publishes GitHub Release on `v*` tags.
