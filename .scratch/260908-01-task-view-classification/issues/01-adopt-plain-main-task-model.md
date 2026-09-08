# 01 — Adopt plain Main Task model

**What to build:** Support Task Documents where a plain Markdown list item is a Main
Task when it owns directly indented checkbox Sub-tasks. Main Task context is not
actionable. Users can toggle each Sub-task independently, and Completed can show a
partially completed Task Tree under the latest valid completion date among its completed
Sub-tasks. Active and All open remain temporary compatibility views until Task
classification replaces them.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] A plain Main Task with direct checkbox Sub-tasks renders Main context without a checkbox.
- [ ] Sub-task completion changes only that Sub-task and preserves Main Task context.
- [ ] A Task Tree with one or more completed Sub-tasks appears in Completed, grouped by
      its latest valid Sub-task completion date or `No recorded date`.
- [ ] Legacy checkbox Main Tasks require manual conversion and are not silently rewritten.
- [ ] Existing independent Task and Recurring Task behavior remains intact.
