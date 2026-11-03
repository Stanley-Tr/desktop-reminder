# Tray Double-Click Specification

Date: 2026-11-03

## Scope

Double-clicking the Windows tray icon must show the existing Desktop Reminder card, matching the user's native desktop expectations.

## Requirements

- Use Electron's native `double-click` event.
- Reuse `WindowManager.ensureVisible()` to restore a minimized card, show a hidden card, or focus a visible card.
- Do not create a second window, change the selected view, or modify Task Documents.
- Keep single-click behavior unchanged: no action.
- Preserve the tray tooltip, right-click menu, global show shortcut, and single-instance behavior.

## Verification

- Verify that a double-click calls the injected show-window action exactly once.
- Verify hidden, minimized, and visible window states through the existing window adapter.
- Verify that single-click does nothing and the existing tooltip and menu remain intact.
- On Windows, restart the application and double-click the actual tray icon to confirm restoration.
