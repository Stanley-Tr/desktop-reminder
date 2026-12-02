# 04 - Renderer Error State Unification & Accessibility

Status: resolved

## Scope
- Route all error presentation in `src/renderer/renderer.mjs` through `taskViewState.showOperationError` instead of direct `presentOperationError` calls, preventing stale `operationErrorReference` highlights.
- Prevent `refreshExternalLinkAvailability()` from overwriting an active `SETTINGS_RELOAD_FAILED` error with `EXTERNAL_LINK_OPEN_FAILED`.
- Use visible link-stripped text for `createTaskNoteTrigger()` `aria-label` instead of raw Markdown `item.text`.

## Acceptance Criteria
- Non-task renderer errors clear any stale task error highlight via `taskViewState`.
- Reloading malformed `settings.json` when the browser is unavailable preserves `SETTINGS_RELOAD_FAILED`.
- Task Note button `aria-label` displays human-readable link labels rather than raw `[label](url)` syntax.

## Comments
- Verified via `npm run check` (173/173 pass), `frontend-preview.spec.js` (10/10 pass), and `task-operation-ordering.spec.js` (17/17 pass). Reviewed against `f110b230424293b397fffed4d25a39e91f21a516`.
