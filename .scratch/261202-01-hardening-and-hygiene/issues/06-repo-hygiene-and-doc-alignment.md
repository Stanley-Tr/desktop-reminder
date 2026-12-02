# 06 - Repository Hygiene & Documentation Alignment

Status: resolved

## Scope
- Untrack `data/state.json` (`git rm --cached`) and add `data/state.json` to `.gitignore`.
- Remove tracked stray `data/state-Stanley.json`.
- Move `src/domain/task-groups.prototype.html`, `src/renderer/task-documents.prototype.html`, and `src/renderer/task-note-presentation.prototype.html` to `docs/archive/`.
- Align drifted documentation in `README.md`, `docs/validation-guide.md`, `docs/implementation-architecture.md`, and `docs/design-rationale.md`.

## Acceptance Criteria
- `data/state.json` and `data/state-Stanley.json` are no longer tracked; no `.prototype.html` files remain in `src/`.
- Docs accurately reflect sorted `TaskDocumentRepository.list()`, `settings:get`, task links / `browser.command`, Window Drag Handle, current preview scenarios, and valid repository paths.

## Comments
- Verified via `git status`, `npm run check`, and diff review against `f110b230424293b397fffed4d25a39e91f21a516`. 2027 China Workday Schedule intentionally skipped (user-maintained).
