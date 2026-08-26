# Use Desktop Reminder

These end-to-end recipes are for technical Windows users and maintainers. They give concrete inputs, actions, and expected results. The complete behavior contract is [Desktop Reminder Reference](desktop-reminder-reference.md).

## Start a session and recover the card

### Start with local reminder data

1. After a fresh checkout, create local data:

   ```powershell
   Copy-Item data\reminders.example.md data\reminders.md
   ```

2. Double-click `Start Desktop Reminder.vbs`.

**Expected:** exactly one card opens, no persistent Terminal appears, and Desktop Reminder has no Taskbar button. The initial view is `Active`.

For a diagnostic run, use:

```powershell
npm start
```

**Expected:** the same card opens while `console.error()` diagnostics remain in the Terminal.

### Recover a hidden/minimized card

1. Minimize the card, or press `Win+D`.
2. Press `Ctrl+Alt+R`, the default `CommandOrControl+Alt+R`.

**Expected:** a minimized card restores; a hidden card appears; an already visible card receives focus. If `settings.shortcut.show` was changed, use that shortcut.

### Verify single-instance behavior

1. Leave the card running.
2. Run `npm start` or launch `Start Desktop Reminder.vbs` again.

**Expected:** no second card or Tray icon opens; the existing card is brought to attention.

## Create and reload grouped reminders

1. Select `Edit`, or open `data\reminders.md` in a UTF-8 editor.
2. Save this content:

   ```markdown
   ## Work
   - [ ] Prepare release notes
   - [x] Send status [completion::2026-08-25]

   ## Personal
   - [ ] Buy milk
   ```

3. Select `...` > `Reload reminders`.

**Expected:** Active shows `Prepare release notes` and `Buy milk` under their headings. `Send status` is hidden. Completion metadata is not shown. Select `Completed` to see it.

Only `## Heading`, `- [ ] Text`, `- [x] Text`, and `- [X] Text` display. Unsupported Markdown is preserved but invisible.

## Complete and restore one Task

### Complete

Use this line:

```markdown
- [ ] Submit report [start::2026-08-26]
```

1. In `Active`, click its checkbox (not its text).
2. Inspect `reminders.md`.

**Expected:** the Task disappears immediately and becomes:

```markdown
- [x] Submit report [start::2026-08-26] [completion::YYYY-MM-DD]
```

`YYYY-MM-DD` is today’s local Windows date. The start marker stays where it was. Clicking text only selects it.

### Restore

1. Select `Completed`.
2. Uncheck `Submit report`.
3. Return to `Active`.

**Expected:** the file line becomes `- [ ] Submit report [start::2026-08-26]`; all lowercase completion markers are removed; the Task leaves Completed and appears in Active.

## Close and reopen a Task tree

1. Save and reload this input:

   ```markdown
   ## Release
   - [ ] Publish release
       - [ ] Final review
       - [ ] Notify stakeholders
       - [x] Archive draft [completion::2026-08-24]
   ```

2. Click `Publish release`.
3. Click `Cancel` in `Complete task?`.
4. Click `Publish release` again, then `Confirm`.

**Expected:** Cancel changes nothing. Confirm completes Main plus the two originally open children with one current date; `Archive draft` stays unchanged. The tree leaves Active and appears in Completed.

5. In Completed, uncheck `Final review`.

**Expected:** `Final review` and `Publish release` reopen; `Notify stakeholders` and `Archive draft` retain their states. The whole tree is visible in Active.

Keep children immediately after their Main and indented by one Tab or exactly four spaces. A blank/intervening line, two spaces, eight spaces, or deeper indentation creates independent Tasks instead.

## Use views and completed grouping

1. Add and reload:

   ```markdown
   - [ ] Next quarter planning [start::2099-01-01]
   ```

2. Select `Active`, then `All open`.

**Expected:** it is hidden in Active and visible in All open. A malformed `[start::invalid]` remains Active.

3. Select `Completed`.
4. Confirm the new selector reads `By date`; choose `By type`.

**Expected:** By date lists valid completion dates newest first and ends with `No recorded date` for missing/invalid/duplicate/differently-cased dates. By type groups by `##` heading. The grouping selector is hidden outside Completed; the choice remains only until exit.

## Defer and recur a Task

### Defer

1. Add and reload:

   ```markdown
   - [ ] Submit tax form [start::2099-04-01]
   ```

**Expected:** it is absent from Active, visible in All open, and shows no date. It becomes Active on/after its start without file changes.

### Weekly and monthly recurrence

1. Add and reload:

   ```markdown
   - [ ] Weekly review [start::2026-08-24] [repeat::week]
   - [ ] Month-end close [start::2026-01-31] [repeat::month]
   ```

2. Click each checkbox once.

**Expected before click:** Active/All open display `Weekly review 2026-08-24` and `Month-end close 2026-01-31`; metadata brackets are hidden.

**Expected after click:** both remain unchecked. Start dates become `2026-08-31` and `2026-02-28`; no completion marker is added. If the next date is overdue, click again to advance exactly one further period.

### Workday recurrence

1. Write `data\china-workdays.json`:

   ```json
   [
     "2026-08-25",
     "2026-08-26",
     "2026-08-27"
   ]
   ```

2. Add and reload:

   ```markdown
   - [ ] China workday review [start::2026-08-24] [repeat::workday]
   ```

3. Click the checkbox.

**Expected:** the Task stays unchecked and its start becomes `2026-08-25`, the first listed date strictly after the old start.

### Repair a recurrence error

1. Add and reload:

   ```markdown
   - [ ] Ambiguous review [start::2026-08-24] [start::2026-08-25] [repeat::week]
   ```

2. Click its checkbox.
3. Remove one start marker, save, and select `Reload reminders`.
4. Click it again.

**Expected:** step 2 writes nothing, shows `RECURRENCE_START_MARKER_INVALID`, and colors this Task red/bold. Dismissing only the banner leaves the highlight. Successful reload clears banner/highlight; the next click advances the sole start by seven days. Apply the same fix-save-reload-retry flow for invalid repeat markers, tree recurrence, invalid workday JSON, and exhausted workdays.

## Change settings, editor, and shortcut

1. Save this partial `data\settings.json`:

   ```json
   {
     "window": { "backgroundColor": "#FFF3D9", "backgroundOpacity": 0.9, "cornerRadius": 20 },
     "text": { "itemFontSize": 16 },
     "editor": { "command": "C:\\Program Files\\Notepad++\\notepad++.exe" },
     "shortcut": { "show": "CommandOrControl+Shift+R" }
   }
   ```

2. Select `...` > `Reload settings`.
3. Hide the card and press `Ctrl+Shift+R`.

**Expected:** valid supplied fields combine with defaults, visual changes apply, and the new shortcut recovers the card. `Edit` launches exactly the configured executable with the fixed reminders file. A missing executable gives `REMINDER_EDITOR_OPEN_FAILED`, never another editor.

Wrong individual fields use their documented defaults. Malformed/unreadable whole JSON gives `SETTINGS_RELOAD_FAILED` and applies all defaults. Reload changes the minimum size but does not reposition or resize the existing card.

## Save and reset card position

1. Drag from the background or heading and resize from an edge/corner.
2. Select `...` > `Exit`.
3. Start again.

**Expected:** last position and size return.

To reset bounds, close the app and delete state:

```powershell
Remove-Item data\state.json
```

**Expected:** the next card uses configured default dimensions at the primary display’s bottom-right work area. Invalid state has the same fallback and logs in a diagnostic Terminal run.

## Reload, use menus, and diagnose errors

1. Save `reminders.md` or `china-workdays.json`; select `...` > `Reload reminders`.
2. Save `settings.json`; select `...` > `Reload settings`.

**Expected:** saving alone does not trigger a watcher. A successful reminder reload clears displayed operation errors and Task highlights.

If a checkbox write fails, the card rereads actual disk content rather than pretending success. Correct the input named by its error code, reload, and retry. For detailed diagnosis:

```powershell
npm start
```

Reproduce the issue and inspect `console.error()` output.

Finally, right-click anywhere on the card. **Expected:** the browser menu is suppressed and native `View` has one checkmark. If Tray is visible, its right-click menu matches; its single-click does nothing. Choose `Exit` from either native menu or `...` to save bounds and terminate.
