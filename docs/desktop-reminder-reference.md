# Desktop Reminder Reference

Desktop Reminder is a lightweight Windows desktop card for a user-maintained Markdown checklist. This is the complete observable product contract, independent of implementation technology. For recipes, see [Use Desktop Reminder](use-desktop-reminder.md).

## Terms and data

- **Task**: a recognized checklist line.
- **Independent Task**: a Task outside a Task tree.
- **Main Task** and **sub-task**: a tree parent and its direct child.
- **Today**: the local Windows date in `YYYY-MM-DD`.
- **Data directory**: normally `data\`, containing `reminders.md`, `china-workdays.json`, `settings.json`, and `state.json`.

Task text is not an identifier; duplicate text is valid. A checkbox operation identifies a current document line and expected checked state. A stale reference must fail, never toggle a similarly named Task.

## Card, window, and lifetime

| Area | Required behavior |
| --- | --- |
| Card | Borderless, translucent, rounded, resizable card. Background opacity does not make text transparent. |
| Placement | With missing/invalid/off-screen state, use configured dimensions at the primary display work area's bottom right, respecting the configured margin. |
| Drag and resize | Drag background, headings, blank area, or empty state. Resize edges/corners. Checkboxes, text, buttons, menus, banners, and dialogs do not drag. Text is selectable/copyable. |
| Window presence | Not always-on-top; ordinary windows can cover it. It is absent from the Taskbar and should be absent from `Alt+Tab` where Windows permits. |
| Scroll/layout | Text wraps, with no horizontal scrollbar. Overflow uses the ordinary vertical scrollbar; checkbox aligns with first text line. |
| Recovery shortcut | Register `settings.shortcut.show`, default `CommandOrControl+Alt+R` (`Ctrl+Alt+R` on Windows). It restores a minimized card, shows a hidden card, or focuses an already visible card. If configured registration fails, try the default; if that fails, log and continue. |
| Instance/exit | Only one instance. A second launch creates no second card/Tray icon and brings the existing card to attention. `Exit` and closing the card save bounds, remove Tray, and terminate. |
| Displays | Recovery uses the primary display. Partly visible saved bounds remain; only wholly non-overlapping bounds fall back. |

The Tray icon is a best-effort menu entry and may be invisible in some Windows environments. Clicking it does nothing; there is no Tray Hide/Show command. `Win+D` may hide the card; use the global shortcut to recover it.

## Controls, menus, and keyboard interaction

| Control | Behavior |
| --- | --- |
| `Edit` | Opens the fixed `data\reminders.md` with the configured editor executable. |
| View selector | Shows current view and directly chooses `Active`, `All open`, or `Completed`. The selected card-menu item has an accent state. |
| Completed grouping | Appears only in Completed; chooses `By date` or `By type`. It starts at `By date` and persists only for the current app run. |
| `...` | Contains only `Reload reminders`, `Reload settings`, separator, `Exit`. |

Opening one card menu closes another. A trigger click, outside click, or `Escape` closes card menus; `Escape` does not dismiss a banner or completion dialog. At minimum width, controls wrap and the Completed grouping menu remains in the card.

Right-click anywhere on the card (including text, checkbox, heading, blank area, and empty state) suppresses the browser menu and opens:

```text
Edit reminders
View > Active / All open / Completed
Reload reminders
Reload settings
────────────
Exit
```

The native `View` submenu has exactly one native checkmark. The available Tray uses the same menu. Right-click never toggles a checkbox. Every launch begins in `Active`; neither view nor grouping is stored.

## Reminder Markdown (`data\reminders.md`)

`reminders.md` is the sole reminder-content and completion-state source, stored as UTF-8. Loading/reloading never repairs, reorders, or normalizes it. A checkbox changes only controlled checklist line(s), preserves unknown lines and order, and preserves existing `CRLF`, `LF`, or `CR` endings.

| Source form | Meaning |
| --- | --- |
| `## Heading` | Group heading only at column 1 with exactly `##` then one space. It applies to later recognized Tasks until another heading. Empty headings are allowed. |
| `- [ ] Text` | Open Task. |
| `- [x] Text`, `- [X] Text` | Completed Task. App writes use lowercase `x`. |
| Leading whitespace before a supported checklist | Recognized Task, normally independent; indentation is retained when written. |
| Everything else | Preserved but not displayed: paragraphs, other heading levels, malformed checklists, unsupported checkbox values, and other Markdown. |

A checklist needs exactly `- `, `[ ]`/`[x]`/`[X]`, and one following space; text may be empty. Tasks before a heading are ungrouped and render before heading groups.

### Task trees

A tree begins only at a column-1 checklist. Its children are only immediately consecutive following checklist lines with **exactly** one Tab or four spaces. A blank line, ordinary line, heading, top-level Task, two/eight-space indentation, deeper indentation, or malformed line ends the run. Trees have one child level only.

```markdown
- [ ] Plan
	- [ ] First
    - [x] Second

  - [ ] Two spaces
        - [ ] Eight spaces
```

`Plan`, `First`, and `Second` form one tree; the last two are independent Tasks.

## Inline metadata

Only lowercase metadata is special. All recognized metadata is hidden from Task text; removing it also removes adjacent horizontal separator whitespace so visible words do not gain double spaces. Differently cased forms, such as `[Start::2026-09-01]`, remain visible ordinary text.

| Marker | Recognition | Write behavior |
| --- | --- | --- |
| `[completion::anything]` | Every lowercase marker, regardless of position/value. | Completing removes all and appends one current marker; restoring removes all. |
| `[start::anything]` | First lowercase marker left-to-right supplies start value; all lowercase starts are hidden. | Normal toggles retain it in place. |
| `[repeat::anything]` | All lowercase repeat markers are hidden. Only `workday`, `week`, `month` are supported recurrence values. | Only a valid recurrence replaces its unique start marker. |

Completing an ordinary open Task produces `- [x]`, removes all lowercase completion markers, and appends `[completion::YYYY-MM-DD]` for Today. Restoring produces `- [ ]` and removes all lowercase completion markers, so there is no history. Start/repeat/unknown text, indentation, order, and line endings remain. An empty Task becomes `- [x] [completion::YYYY-MM-DD]`. Historical completed lines without metadata remain restorable. Loading never backfills dates.

## Views

All views retain source order except Completed date sections. A heading appears only when it has visible Tasks. An empty view keeps the card open and displays that view's configured empty-state title/message.

### Active

- Shows only open independent Tasks.
- Hides an independent Task only when its first lowercase start value has shape `YYYY-MM-DD` and is lexically later than Today. This deliberately does not require a real date: `2026-99-99` is not filtered.
- Shows an open tree when it has at least one unfinished child not future-filtered, **or** all children are completed.
- A visible tree includes Main and all direct children, including completed/future children. Main start metadata does not decide tree visibility.

### All open

Shows every open independent Task, including future ones. It shows an open tree with all direct children, regardless of child completion/start; a completed Main hides the whole tree. Completed independent Tasks are hidden.

### Completed

Shows completed independent Tasks and an entire tree only when its Main is completed. A completed child of an open Main is not independently shown. Start metadata does not filter this view.

`By date` is the default:

1. An independent Task needs exactly one lowercase `[completion::YYYY-MM-DD]` containing a real calendar date.
2. A tree uses its Main's date, never a child's.
3. Valid dates sort newest first; source order remains within each date.
4. Missing, invalid, duplicate, historical, or differently cased completion markers go in final `No recorded date`.

`By type` uses current `##` headings and source order; ungrouped completed Tasks remain before heading groups. Changing grouping never changes Markdown.

## Tree checkbox actions

| Action | Result |
| --- | --- |
| Toggle sub-task | Ordinary one-line toggle, except the restoration rule below. |
| Complete open Main with 0–1 unfinished child | Complete Main plus every originally unfinished direct child, using one Today date. Existing completed children do not change. |
| Complete open Main with 2+ unfinished children | Show modal `Complete task?`; it blocks card interaction. `Cancel` writes nothing. `Confirm` rereads/revalidates then bulk-completes. |
| Restore completed Main | Restore only Main; leave children unchanged. |
| Restore completed child of completed tree | Restore that child and Main; leave other children unchanged. |

A Main or sub-task carrying a lowercase repeat marker is blocked rather than handled as ordinary completion.

## Start dates and recurrence

Start dates affect only Active filtering. They do not reorder Tasks, affect All open/Completed, or display themselves.

A valid recurring Task is an **open independent Task** with exactly one lowercase start marker containing a real calendar date and exactly one lowercase repeat marker with `workday`, `week`, or `month`. In Active/All open it displays its raw start as a Schedule Anchor after Task text, at item font size in lighter color. The anchor is nonbreaking and may move as a whole to the next line. Completed, normal, invalid, Main, and sub-task items show no anchor.

```markdown
- [ ] Weekly review [start::2026-08-24] [repeat::week]
```

Clicking a valid recurring checkbox leaves `- [ ]`, creates no completion marker, and replaces only its unique start marker:

| Repeat | Next start |
| --- | --- |
| `week` | Seven calendar days later. |
| `month` | Same next-month day, or month end (`2026-01-31` → `2026-02-28`). |
| `workday` | First listed workday strictly later than current start. Current start need not be a workday. |

Each click advances one period. A resulting due/overdue start remains Active and can be clicked again. Any open Task with a lowercase repeat marker routes to recurrence validation. Missing/duplicate/invalid starts, duplicate/unsupported repeats, tree use, invalid workdays, or no later workday block the write—never guess or complete normally.

## China workdays (`data\china-workdays.json`)

This user-maintained, read-only file serves `[repeat::workday]`:

```json
[
  "2026-08-24",
  "2026-08-25",
  "2026-08-26"
]
```

It must be a non-empty JSON array of real `YYYY-MM-DD` strings in strict ascending order without duplicates. Invalid dates, nonstrings, duplicate/descending dates, empty/non-array JSON, unreadable JSON, or no date later than the Task start invalidates workday recurrence. Unlisted dates are not workdays. The app never downloads, generates, repairs, or writes this file. `Reload reminders` rereads it.

## Settings (`data\settings.json`)

Settings are a JSON object. Unknown fields are ignored. Missing/invalid individual fields fall back to defaults while valid siblings apply; unreadable/invalid whole JSON uses all defaults. The application does not rewrite user settings.

| Field | Valid input | Default |
| --- | --- | --- |
| `window.defaultWidth`, `defaultHeight`, `minimumWidth`, `minimumHeight` | finite number `> 0` | `360`, `480`, `260`, `180` |
| `window.initialPosition` | `"bottom-right"` | `"bottom-right"` |
| `window.screenMargin` | finite number `>= 0` | `24` |
| `window.backgroundColor` | six-digit hex color | `"#DCE6F2"` |
| `window.backgroundOpacity` | finite `0..1` | `0.88` |
| `window.cornerRadius`, `outerPadding` | finite number `>= 0` | `24`, `18` |
| `text.fontFamily` | non-empty string | `-apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", sans-serif` |
| `text.itemFontSize`, `groupFontSize`, `groupFontWeight` | finite number `> 0` | `15`, `17`, `650` |
| `text.itemColor`, `groupColor` | six-digit hex color | `"#40516B"`, `"#29405F"` |
| `layout.groupSpacing`, `itemSpacing`, `checkboxTextSpacing` | finite number `>= 0` | `18`, `8`, `10` |
| `checkbox.size` | finite number `> 0` | `18` |
| `checkbox.accentColor`, `hoverColor` | six-digit hex color | `"#4A79B8"`, `"#315F9E"` |
| `emptyState.activeTitle`, `activeMessage`, `allOpenTitle`, `allOpenMessage`, `completedTitle`, `completedMessage` | string; empty allowed | `"✓ All done"`, `"今天的提醒都完成了"`, `"All clear"`, `"No open reminders"`, `"No completed items"`, `"还没有已完成的提醒"` |
| `editor.command` | non-empty executable path string | `"C:\\Program Files\\Notepad++\\notepad++.exe"` |
| `shortcut.show` | non-empty host shortcut string | `"CommandOrControl+Alt+R"` |

`Reload settings` immediately applies appearance, empty text, editor command, shortcut, and minimum size. It does not move/resize an existing card; default size/position matter only when creating with unusable state.

## Runtime state (`data\state.json`)

`state.json` is disposable, automatically maintained on Exit:

```json
{
  "window": { "x": 1200, "y": 500, "width": 360, "height": 480 }
}
```

All four members must be finite JSON numbers; width/height must exceed zero. Saved dimensions are raised to current minimums. Missing, malformed, invalid, or wholly off-primary-work-area state falls back to default bounds. Deleting it is safe. It stores no Tasks, settings, view, grouping, errors, or history.

## Reload, persistence, and errors

There are no file watchers. Save then explicitly reload for predictable refresh; view changes and successful checkbox actions also reread on-disk reminders. `Reload reminders` rereads reminders and workdays; `Reload settings` rereads settings only.

A checkbox rereads, validates its controlled target, writes UTF-8, then reparses persisted content before updating the card. On write failure it logs `console.error()`, rereads disk, and never presents a fictional success. There is no locking, merge, or conflict resolution.

Recoverable user-command errors log and show a dismissible inline banner with stable code and Chinese guidance. When a controlled target exists, it becomes red/bold. Dismissing leaves highlight; successful `Reload reminders` clears banner/highlight. Errors without a target highlight no Task.

| Code | Outcome |
| --- | --- |
| `RECURRENCE_TASK_NOT_INDEPENDENT` | Repeat marker on Main/sub-task; no write. |
| `RECURRENCE_START_MARKER_INVALID` | Not exactly one real lowercase start date; no write. |
| `RECURRENCE_REPEAT_MARKER_INVALID` | Not exactly one supported lowercase repeat; no write. |
| `WORKDAY_SCHEDULE_INVALID` | Workday contract failure; no workday write. |
| `WORKDAY_SCHEDULE_EXHAUSTED` | No later workday; no write. |
| `REMINDER_TOGGLE_FAILED` | Write/reference failure; reload disk state. |
| `REMINDER_LOAD_FAILED` | Reminder read failure; affected load is empty; explicit reload reports it. |
| `REMINDER_EDITOR_OPEN_FAILED` | Configured editor unavailable; no fallback editor. |
| `SETTINGS_RELOAD_FAILED` | Settings read failure; apply defaults. |

## Limitations and non-goals

- No in-card editor, Settings UI, search, date picker, completion history, automatic reload, or persisted grouping.
- No full Markdown display; no tree depth beyond direct children; no progress/automatic parent state.
- No start/repeat metadata repair, automatic scheduling, date download, workday generation, calendar regions, or recurrence beyond workday/week/month.
- No file locks, merge/conflict handling, or concurrent-edit safety.
- No Always-on-Top, WorkerW desktop embedding, custom scrollbar, multi-display placement contract, installer, auto-start/update, or guaranteed Tray visibility.
