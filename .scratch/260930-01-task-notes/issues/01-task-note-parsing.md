# Parse Task Notes

Type: task
Status: resolved

Implement the Task Note domain model and exact source grammar from `../spec.md`.

## Scope

- Parse valid zero-indented `[note]` blocks for independent Tasks and Main Tasks.
- Preserve plain-text paragraphs.
- Exclude valid Task Note content from normal Task syntax interpretation.
- Apply the permissive invalid-syntax behavior.
- Preserve Task Note source content during existing checkbox mutations.
- Add focused domain tests.

## Out of Scope

- Renderer marker or dialog behavior.
- Documentation changes.

## Answer

Implemented the Task Note domain grammar and model in `markdown-reminders`:

- Valid notes attach to independent Tasks and Main Tasks, preserving multi-line paragraphs.
- Valid note blocks are excluded from Task, group, and Task Tree parsing.
- Empty, duplicate, malformed, and Sub-task note candidates retain existing parser behavior.
- Checkbox close and restore mutate only the checkbox line and preserve adjacent note source text.

Added focused domain coverage for parsing, projection, invalid syntax, syntax isolation, and source preservation.
