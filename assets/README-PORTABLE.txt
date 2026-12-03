Desktop Reminder — Windows Portable Edition
===========================================

Quick Start
-----------
1. Extract this folder to any writable location (do NOT run directly from inside a zip preview).
2. Double-click `Desktop Reminder.exe`.
3. On first launch, the app creates a self-contained `data\` folder right next to `Desktop Reminder.exe`:
   - `data\tasks\reminders.md`      : Your Markdown task documents (source of truth)
   - `data\china-workdays.json`     : Workday calendar for recurring workday tasks
   - `data\settings.example.json`   : Reference configuration (copy to `data\settings.json` to customize)
   - `data\state.json`              : Saved window position and size
   - `data\.runtime\`               : Isolated Electron/Chromium profile, cache, and rolling `logs\main.log`

Zero-Trace Portability
----------------------
- All user data, Chromium cache, and diagnostic logs stay inside `data\`.
- Nothing is written to `%APPDATA%` or `%LOCALAPPDATA%`.
- Copy the entire folder to back up or move to another Windows PC.
- To store data elsewhere, pass `--data-dir=D:\path\to\data` or set `DESKTOP_REMINDER_DATA_DIR`.

Configuring Editor & Browser Across Machines
--------------------------------------------
In `data\settings.json`, `editor.command` and `browser.command` support:
- Absolute paths (e.g. `C:\\Program Files\\Notepad++\\notepad++.exe`)
- Windows environment variables (e.g. `%LOCALAPPDATA%\\Programs\\Microsoft VS Code\\Code.exe`, `%WINDIR%\\System32\\notepad.exe`)
- Relative paths resolved from the `Desktop Reminder.exe` folder (e.g. `.\\tools\\notepad++\\notepad++.exe`)

If a configured executable does not exist, Desktop Reminder reports an error instead of silently falling back to another program.

Upgrading
---------
1. Exit Desktop Reminder (`...` menu -> `Exit` or Tray -> `Exit`).
2. Extract the new release and copy your existing `data\` folder into the new folder (or overwrite program files while keeping `data\`).
3. Your `data\tasks\` and `data\settings.json` are never overwritten.

Shortcuts & Diagnostics
-----------------------
- Default global restore shortcut: `Ctrl+Alt+R`
- Rolling diagnostic log: `data\.runtime\logs\main.log`
