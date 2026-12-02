# 03 - Window Security Boundaries, CSP & Bounds Persistence

Status: resolved

## Scope
- Add `webContents.setWindowOpenHandler(() => ({ action: 'deny' }))` and `will-navigate` guards in `src/infrastructure/window-manager.js` and `scripts/frontend-preview.cjs`.
- Block middle-click (`auxclick`) default navigation on links in `src/renderer/renderer.mjs`.
- Add strict CSP `<meta>` tag in `src/renderer/index.html` (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`).
- Add debounced `moved`/`resized` (300ms) bounds persistence in `WindowManager` and fix `before-quit` in `src/main.js` so non-menu quits still flush `saveBounds()`.

## Acceptance Criteria
- External URLs cannot open new Electron windows or navigate the card window (including via middle-click).
- CSP loads cleanly with zero console CSP violations while CSSOM appearance variables still apply.
- Window bounds persist on move/resize and on non-menu quit.

## Comments
- Verified via `npm run check` (173/173 pass), `frontend-preview.spec.js` (10/10 pass), `task-operation-ordering.spec.js` (17/17 pass), and CSP appearance tests in `desktop-reminder.spec.js` with zero CSP console errors. Reviewed against `f110b230424293b397fffed4d25a39e91f21a516`.
