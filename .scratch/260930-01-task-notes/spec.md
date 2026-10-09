# Task Notes

**Status:** proposed

## Goal

Let a user preserve long-form context, rationale, and intent for an independent Task or a Task Tree without making the desktop Task Tree verbose.

## Problem Statement

Task text must remain short enough to scan in the desktop card. A short Task text does not preserve the reason for the Task, its constraints, or the original decision context. That context is easy to lose over time.

## Definitions

- **Task Note:** Plain multi-line text attached to one Note Host.
- **Note Host:** Either an independent checkbox Task or a Task Tree's Main Task.
- **Independent Task:** A checkbox Task with no Main Task.
- **Main Task:** The existing plain list item that provides context for directly indented Sub-tasks. A Main Task is not itself a checkbox Task.
- **Sub-task:** An existing directly indented checkbox Task in a Task Tree. A Sub-task cannot be a Note Host.
- **Task Document:** An existing user-maintained Markdown source file in `data/tasks/`.

## Scope

### Included

1. A Task Note is authored in the existing Task Document, then appears after `Reload reminders`.
2. A Task Note may belong to:
   - an independent checkbox Task; or
   - a Task Tree's Main Task.
3. A compact note marker identifies a visible Note Host with a Task Note.
4. Selecting the marker opens the Task Note in an in-card detail dialog.
5. The marker appears immediately after the visible Task or Main Task text and before any displayed start date or schedule anchor.
6. Task Notes are plain text. Paragraph breaks are preserved, but Task Note content is not parsed as Task syntax or metadata.
7. Existing Task behavior remains unchanged when a Task Document contains no valid Task Note.

### Excluded

- In-card editing of a Task Note.
- A separate note file, database, or new persistent state.
- Task Notes on Sub-tasks.
- Rich Markdown rendering, inline checkbox behavior, links, images, or nested Task syntax inside a Task Note.
- Automatic repair, warning banners, or blocked reloads for malformed Task Note syntax.
- Persistent dialog state, persistent scroll position, or file watching.

## Source Format

A valid Task Note uses exact lowercase, zero-indented delimiter lines immediately after its Note Host.

### Independent Task

```md
- [ ] Complete technical-sharing outline
[note]
Record the purpose, intended audience, and constraints here.

Use additional paragraphs when needed.
[/note]
```

### Task Tree

```md
- Graduation project
[note]
This note describes the whole Task Tree, not an individual Sub-task.
[/note]
    - [ ] Define the research question
    - [ ] Collect validation data
```

### Validity Rules

- `[note]` is the physical line immediately after the Note Host line.
- `[note]` and `[/note]` each occupy a zero-indented line by themselves.
- The first following zero-indented `[/note]` closes the Task Note.
- Blank lines inside a valid Task Note are preserved as paragraph separators.
- All non-delimiter lines inside a valid Task Note are literal plain text. They do not create headings, Tasks, metadata, or Task Trees.
- A valid Task Note has at least one non-blank body line.
- A Note Host has at most one valid Task Note.

### Invalid Syntax

Task Note syntax is intentionally permissive:

- An attempted Task Note with a missing closing delimiter, an empty body, a duplicate Task Note, invalid delimiter indentation, or a Sub-task host does not create a Task Note.
- Invalid syntax does not block `Reload reminders`, show a warning, alter source text, or change existing Task behavior.
- For invalid syntax, existing parser behavior applies to the physical source lines. In particular, Desktop Reminder does not infer a Task Note or silently rewrite source data.

## Rendering and Interaction

### Marker

- Only a visible Note Host with a valid Task Note renders a marker.
- The marker follows the Note Host text with compact spacing.
- For an independent Task with a displayed start date or schedule anchor, ordering is:

  ```text
  Task text [note marker] YYYY-MM-DD
  ```

- The marker is not shown for a Sub-task.
- A Main Task marker follows the Main Task text and follows the existing Task Tree visibility rule: it appears only where the Main Task is already projected because at least one Sub-task is visible.
- The marker is a separate accessible button. Activating it must never close, restore, or otherwise mutate a Task.
- A Note Host without a valid Task Note has no marker and keeps the existing text layout.

### Detail Dialog

- Activating a marker opens an in-card modal detail dialog.
- The dialog identifies the Note Host and displays the Task Note as plain text with preserved paragraphs.
- The dialog is initially closed after load, reload, view change, and application start.
- Each opening starts at the top of the Task Note. Scroll position is not restored.
- The dialog closes through its close button, clicking its backdrop, or pressing `Escape`.
- Dialog focus behavior must be keyboard accessible and return focus to the activating marker on close.
- The dialog never changes Task completion, recurrence, source files, or visible Task membership.

## Compatibility Constraints

- Existing Task Documents remain the only source of Task and Task Note data.
- Existing checkbox mutations continue to modify only the checkbox line and existing completion or recurrence markers. They must preserve adjacent valid Task Note source text byte-for-byte except for the existing checkbox-line mutation.
- Existing Task references remain document-qualified and line-based. After `Reload reminders`, references are recomputed from the edited Task Documents as they are today.
- A Task Document without valid Task Notes must render and behave exactly as before this feature.
- Existing Active, Completed, Upcoming, Inbox, completion grouping, recurrence, Main Task/Sub-task, source-tooltip, external editor, and error-banner behavior remains in force.
- No new Renderer filesystem access, new persistent store, source migration, or new write IPC method is permitted.

## Interfaces and Data Contract

The existing reminders load and reload payload gains optional Task Note data for eligible Note Hosts.

```js
{
  text: "Complete technical-sharing outline",
  note: {
    paragraphs: [
      "Record the purpose, intended audience, and constraints here.",
      "Use additional paragraphs when needed."
    ]
  }
}
```

- `note` is absent when no valid Task Note exists.
- `note.paragraphs` preserves source paragraph order.
- Task references do not contain Task Note text and remain unchanged in shape.
- A Main Task exposes equivalent optional Task Note data through the Task Tree view model.

## Requirements

- **REQ-001:** Parse valid Task Notes attached to independent Tasks and Main Tasks.
- **REQ-002:** Suppress Task Note delimiters and valid Task Note body lines from normal Task parsing and card text.
- **REQ-003:** Preserve Task Note paragraphs exactly enough to reproduce their line and paragraph structure in the detail dialog.
- **REQ-004:** Ignore invalid Task Note candidates without failing reload or changing existing parser semantics.
- **REQ-005:** Render a marker only for visible Note Hosts with valid Task Notes.
- **REQ-006:** Render the marker after Note Host text and before any displayed date.
- **REQ-007:** Open a keyboard-accessible in-card detail dialog from the marker.
- **REQ-008:** Support close button, backdrop click, and `Escape` for the dialog.
- **REQ-009:** Keep marker activation separate from checkbox completion and restoration.
- **REQ-010:** Preserve all existing Task behavior and source mutation rules.
- **REQ-011:** Document the new source syntax and its deliberate plain-text limitations.

## Acceptance Criteria

- **AC-001:** Given a valid independent-Task Task Note, when reminders load, then the independent Task has a marker and its source note text is absent from Task text.
- **AC-002:** Given a valid Main Task Task Note, when one or more of its Sub-tasks are visible in a view, then the projected Main Task has a marker and opens the Main Task's note.
- **AC-003:** Given a valid Task Note, when the marker is activated, then an in-card dialog displays its paragraphs without Task or metadata interpretation.
- **AC-004:** Given an open Task Note dialog, when the user clicks the backdrop, the close button, or presses `Escape`, then the dialog closes without changing Task state.
- **AC-005:** Given an independent Task with a displayed date and Task Note, when it renders, then the marker is after Task text and before the date.
- **AC-006:** Given a valid Task Note, when a checkbox Task is closed or restored, then its Task Note source block remains unchanged.
- **AC-007:** Given malformed Task Note syntax, when reminders reload, then reload succeeds under existing parser behavior and no marker is rendered for that invalid candidate.
- **AC-008:** Given a Sub-task followed by a Task Note candidate, when reminders reload, then no Sub-task marker is rendered.
- **AC-009:** Given a Task Document with no valid Task Note, when reminders reload, then existing rendered output and Task behavior are unchanged.
- **AC-010:** Given a dialog closed after scrolling, when the same marker is opened again, then the dialog starts at the top.

## Test Strategy

- **Domain unit tests:** Valid and invalid note syntax, paragraph preservation, Main Task attachment, Sub-task rejection, interaction with headings/checkbox-looking body text, and checkbox mutation preservation.
- **Application tests:** Aggregated multi-document note data and document-qualified references after reload.
- **Renderer tests:** Marker placement, marker absence, date ordering, dialog content, close paths, focus restoration, and no checkbox mutation from marker activation.
- **Electron end-to-end tests:** Independent and Main Task note flows across existing Task views, including date-bearing Tasks.
- **Regression tests:** Existing domain, application, infrastructure, renderer, and Electron suites remain green.

## Rationale

Task Notes preserve durable context while preserving the desktop card's scan-first purpose. Keeping notes in Task Documents maintains local ownership and external-editor workflow. The marker follows Task text because a leading document icon does not optically align with Chinese Task text in the compact card. A dialog supports long notes without expanding the Task Tree.

## Dependencies

- Existing Task Document repository and Markdown parser.
- Existing reminders load/reload IPC payload and Renderer event flow.
- Existing external-editor and manual `Reload reminders` workflow.
- Existing Node test runner and Playwright Electron test suite.

