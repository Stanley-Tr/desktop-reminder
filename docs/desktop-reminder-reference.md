# Desktop Reminder Reference

Desktop Reminder is a lightweight Windows 11 desktop card for user-maintained Markdown Tasks.
This document defines its available product behavior. For task-oriented steps, see
[Use Desktop Reminder](use-desktop-reminder.md).

## Card controls

| Control | Purpose |
| --- | --- |
| `Edit` | Opens `data\reminders.md` with the configured editor. |
| View selector | Selects `Active`, `All open`, or `Completed`. |
| Completed grouping selector | Appears only in Completed and selects `By date` or `By type`. |
| `...` | Opens `Reload reminders`, `Reload settings`, and `Exit`. |

The card is resizable and is not always on top. It does not appear in the Taskbar.

## Views

### Active

The startup view. It displays open independent Tasks and visible open Task trees. An open,
independent Task with a valid future `[start::YYYY-MM-DD]` marker is hidden.

### All open

Displays all open independent Tasks, including future Tasks. An open main Task displays its direct
sub-tasks, including completed and future sub-tasks.

### Completed

Displays completed independent Tasks and complete Task trees whose main Task is completed.

`By date` is the default grouping. A valid Completion Date is exactly one lowercase
`[completion::YYYY-MM-DD]` marker containing a real calendar date. Valid dates appear newest first;
Markdown order remains unchanged within each group. A Task tree uses its main Task's date. Missing,
invalid, duplicate, or differently cased markers appear in `No recorded date`.

`By type` groups completed Tasks by their Markdown `##` heading. The choice lasts for the current
application run and resets to `By date` after restart.

## Reminder format

`data\reminders.md` is the source of reminder content and completion state.

```markdown
## Work

- [ ] Prepare review
- [x] Send summary [completion::2026-08-26]
```

| Syntax | Meaning |
| --- | --- |
| `## Heading` | A reminder group. |
| `- [ ] Task` | An open Task. |
| `- [x] Task` or `- [X] Task` | A completed Task. |
| One Tab or four spaces before a checklist line | A direct sub-task of the preceding main Task. |

Other Markdown is preserved in the file but is not displayed.

### Metadata

- Completing a Task writes a lowercase `[completion::YYYY-MM-DD]` marker using the local Windows
  date. Restoring it removes lowercase completion markers. Loading never rewrites historical data.
- `[start::YYYY-MM-DD]` is hidden from the card and only affects Active visibility.
- An eligible Recurring Task is open, independent, and has exactly one valid lowercase start marker
  plus one of `[repeat::workday]`, `[repeat::week]`, or `[repeat::month]`.
- Closing an eligible Recurring Task advances its start date without completing it. Active and All
  open display its Schedule Anchor. Invalid recurrence data blocks the close until corrected and
  reloaded.

### Task trees

Closing an open main Task completes its unfinished direct sub-tasks. The card requests confirmation
when two or more sub-tasks are unfinished. Restoring a completed sub-task also restores its main
Task, without changing its other sub-tasks.

## Configuration

`data\settings.json` controls window size and appearance, text and layout, Checkbox appearance,
empty-state text, `editor.command`, and the global `shortcut.show`. The default recovery shortcut is
`CommandOrControl+Alt+R` (`Ctrl+Alt+R` on Windows). Reload settings after editing; invalid fields use
built-in defaults.

`data\china-workdays.json` is required by `[repeat::workday]`. It must be a non-empty JSON array of
unique, strictly ascending, real `YYYY-MM-DD` dates. Desktop Reminder never downloads or repairs it.

`data\state.json` is automatically maintained and stores only the card's position and size.

## User-visible limitations

- Files are not watched; use `Reload reminders` or `Reload settings` after editing.
- There is no in-card editor, search, completion history, date picker, or persisted grouping choice.
- Tray availability depends on the Windows/Electron environment.
- `Win+D` can hide the card; use `Ctrl+Alt+R` to restore it.
