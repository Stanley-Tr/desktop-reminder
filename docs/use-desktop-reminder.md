# Use Desktop Reminder

This guide is for Windows users who maintain their Tasks in Markdown and configuration in JSON.
For behavior definitions, see [Desktop Reminder Reference](desktop-reminder-reference.md).

## Start the card

For daily use, double-click `Start Desktop Reminder.vbs`. For a diagnostic Terminal run:

```powershell
npm start
```

Press `Ctrl+Alt+R` to restore a hidden or minimized card.

## Create and reload reminders

After cloning, create local reminders from the template:

```powershell
Copy-Item data\reminders.example.md data\reminders.md
```

1. Select `Edit`.
2. Update `data\reminders.md`.
3. Save the file.
4. Select `...` > `Reload reminders`.

```markdown
## Work

- [ ] Prepare review
- [ ] Release feature
    - [ ] Review documentation
```

## Complete, restore, and review Tasks

Select a Task Checkbox to complete it. Select `Completed` in the view selector to restore it.
When closing a main Task with two or more unfinished direct sub-tasks, select `Confirm` or `Cancel`.

In Completed, review the default `By date` grouping. Use the adjacent selector to choose `By type`
when you want the original `##` grouping. The selection resets after restart.

## Schedule a Task

Use a start marker to defer an independent Task:

```markdown
- [ ] Submit report [start::2026-09-01]
```

Use a valid start marker plus one repeat marker for recurrence:

```markdown
- [ ] Weekly review [start::2026-08-24] [repeat::week]
```

For `[repeat::workday]`, maintain `data\china-workdays.json`, then select `Reload reminders`. If the
card shows a recurrence error, correct the marker or workday schedule and reload before retrying.

## Change settings

1. Edit `data\settings.json`.
2. Save the file.
3. Select `...` > `Reload settings`.

Set `editor.command` to the editor executable used by `Edit`, and set `shortcut.show` to the desired
global recovery shortcut. Invalid settings use built-in defaults.

## Recover and exit

For a card error, read its error code, correct the affected Markdown or configuration, and reload.
For further diagnosis, exit the card, run `npm start`, reproduce the problem, and read the Terminal
output.

Select `...` > `Exit` to close the card and save its current size and position.
