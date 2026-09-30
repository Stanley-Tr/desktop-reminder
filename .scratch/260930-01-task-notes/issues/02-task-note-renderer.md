# Render Task Note Markers and Dialog

Type: task
Status: resolved
Blocked by: 01

Implement the Task Note view-model propagation and Renderer behavior defined in `../spec.md`.

## Scope

- Carry optional Task Note data through existing reminder payloads.
- Render marker buttons after Note Host text and before displayed dates.
- Render the in-card dialog and its close paths.
- Preserve keyboard accessibility and focus return.
- Keep marker activation separate from checkbox behavior.
- Add focused Renderer and Electron tests.

## Out of Scope

- Task Note parser grammar.
- Task Note source editing.

## Answer

Implemented the Task Note Renderer:

- Visible independent Tasks and Main Tasks render an accessible document marker after their text and before a displayed date; Sub-tasks and Tasks without notes do not.
- The marker opens an in-card modal reader with plain-text paragraphs, keyboard focus trapping, close button, backdrop, and Escape handling.
- Closing restores focus to the activating marker, reopening begins at the top, and marker activation does not mutate checkbox state or source text.
- Existing date-click checkbox activation remains intact for Tasks without notes.

Added Electron coverage for marker order and absence, independent and Main Task dialogs, close paths, focus restoration, scroll reset, plain-text rendering, source preservation, and date-click compatibility.
