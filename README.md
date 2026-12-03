# Desktop Reminder

A lightweight Windows 11 desktop reminder card built with Electron and Vanilla JavaScript.

> This README is the operational entry point. Product behavior and architecture are specified under `docs/`.

## Status

Desktop Reminder supports multi-document `data/tasks/` Markdown Task Documents, four views (`Active`, `Completed`, `Upcoming`, `Inbox`), Completed date/type grouping, Task Trees, read-only Task Notes, simple inline Markdown task links opened in a configured browser, recurring Tasks with Schedule Anchor display, serialized atomic writes, strict CSP/navigation boundaries, inline operation errors, the silent launcher, and a configurable global show shortcut. On this Windows 11 / Electron 43 development environment, the Tray icon may not be visible; it is treated as a best-effort menu entry.

## Environment

Validated development environment:

```text
Windows 11
Node.js 24.x
npm 11.x
Electron 43.x
Notepad++
```

## Install

```powershell
npm install
```

## Development Run

```powershell
npm start
```

Use this mode when diagnosing problems because `console.log()` and `console.error()` are visible in the Terminal.

## Frontend Preview

```powershell
npm run preview
```

The development-only launcher `scripts\frontend-preview.cjs` runs the real frontend with a fake backend.
It does not start the production backend or read or write user data.
See the [validation guide](docs/validation-guide.md) for preview scenarios and frontend checks.

## Daily Run

Double-click:

```text
Start Desktop Reminder.vbs
```

Expected result:

- no persistent Terminal window;
- no Desktop Reminder window on the Taskbar;
- `Ctrl+Alt+R` restores the reminder card when it is hidden or minimized;
- the Tray icon, when visible, provides its context menu; double-click restores or focuses the existing card, while single-click does nothing.

## Portable Package (`.zip`)

To build an unzip-and-run Windows x64 portable package locally on Windows:

```powershell
npm run dist:win
```

This creates a single-root archive `dist/Desktop-Reminder-<version>-win-x64.zip` plus `dist/SHA256SUMS.txt` (no installer, pruned to `en-US` and `zh-CN` Chromium locales). Extract it to any writable folder and run `Desktop Reminder.exe`:

- **Zero-Trace isolation**: User data (`data/tasks/`, `data/settings.json`, `data/state.json`, `data/china-workdays.json`) and Electron runtime state (`data/.runtime/user-data/`, `session-data/`, `crash-dumps/`, rolling `logs/main.log`) stay strictly inside `data/` next to `Desktop Reminder.exe`, with zero writes to `%APPDATA%` or `%LOCALAPPDATA%`. Override the data root via `DESKTOP_REMINDER_DATA_DIR` or `--data-dir=<path>`.
- **First-run & upgrade safety**: On first launch without `data/tasks/`, the app creates `data/tasks/` and seeds `reminders.md`, `china-workdays.json`, and `settings.example.json` from `resources/bundled-data/`. Existing user files are never overwritten, and missing `china-workdays.json` automatically heals on upgrade / falls back on `ENOENT`.
- **Portable command paths**: `editor.command` and `browser.command` in `settings.json` support Windows `%VAR%` environment variable expansion (e.g., `%LOCALAPPDATA%`, `%WINDIR%`) and relative paths resolved from the `Desktop Reminder.exe` folder, while preserving strict validation with no silent fallback.
- **CI verification & release**: `.github/workflows/validate.yml` and `.github/workflows/release.yml` build the portable `.zip` on `windows-latest` and run `scripts/smoke-packaged-win.cjs` against the extracted `Desktop Reminder.exe` to verify Zero-Trace `%APPDATA%` isolation, locale pruning, checksum integrity, and unwritable-directory exit handling. Pushing a matching `v<version>` tag publishes both the `.zip` and `SHA256SUMS.txt` to GitHub Releases.

## Reminder Format

Task Documents in `data\tasks\` are private local data and are not committed to Git.
After a fresh clone, create a Task Document from the tracked template:

```powershell
New-Item -ItemType Directory -Force data\tasks
Copy-Item data\reminders.example.md data\tasks\reminders.md
```

Then edit `data\tasks\reminders.md` with Notepad++:

```markdown
## 英语

- [ ] 每天至少学习 5 个新词
- [x] 完成今日复习

## 工作

- [ ] 先完成可运行版本
```

Only the following checkbox Task syntax is supported:

- `## ` group headings;
- `- [ ] ` active items;
- `- [x] ` and `- [X] ` completed items.

A plain list item becomes non-actionable Main Task context only when it is immediately
followed by one or more directly indented (one Tab or four spaces) checkbox Sub-tasks:

```markdown
- Release
    - [ ] Ship
    - [ ] Announce
```

Main Tasks have no checkbox and never change document state. Legacy checkbox Main syntax
is not a tree and is not converted automatically.

### Task Notes

An independent checkbox Task or a plain Main Task may carry one optional Task Note. Place
the exact, zero-indented lowercase delimiters immediately after its host:

```markdown
- [ ] Coordinate launch [start::2026-09-08]
[note]
Keep the decision rationale and constraints here.

Blank lines create separate plain-text paragraphs.
[/note]
```

For a Task Tree, place the note before its directly indented Sub-tasks:

```markdown
- Release
[note]
This context applies to the entire Task Tree.
[/note]
    - [ ] Ship
```

The note must contain at least one non-blank body line. Only an independent Task or a
Main Task can host it; a Sub-task cannot. Task Note bodies are literal plain text: headings,
checkbox-looking lines, metadata, links, and other Markdown are neither interpreted nor
interactive. Empty, duplicate, indented, or unclosed note candidates are ignored without
changing the document or blocking reload.

After saving the Task Document, choose `Reload reminders`. A compact marker appears after
the eligible host text and before its displayed date; selecting it opens the note in the
card. Closing or restoring a checkbox Task changes only its Task line, leaving an adjacent
valid Task Note byte-for-byte intact.

When a Checkbox marks an item complete, the app appends
`[completion::YYYY-MM-DD]` using the local Windows date. This inline metadata is
hidden from the card. Restoring an item removes all lowercase
`[completion::...]` metadata from that item; loading and reloading never modify
it.

After saving the file, use `Reload reminders` from the card or Tray context menu.

### Start and repeat metadata

Lowercase metadata is hidden from the card, except that a valid open independent recurring Task shows its Schedule Anchor as a date-only value:

```markdown
- [ ] Weekly review [start::2026-08-24] [repeat::week]
- [ ] Workday review [start::2026-08-24] [repeat::workday]
- [ ] Three-workday review [start::2026-08-24] [repeat::workday:3]
- [ ] Month-end review [start::2026-01-31] [repeat::month]
```

- The first lowercase `[start::YYYY-MM-DD]` classifies an unchecked Task: real dates on or
  before today are Active, real future dates are Upcoming, and missing or invalid starts
  are Inbox. Completed checkbox Tasks appear only in Completed.
- A recurring Task must be an independent, unchecked Task with exactly one valid lowercase start marker and one supported lowercase repeat marker.
- In Active, a valid recurring Task displays its raw `YYYY-MM-DD` Schedule Anchor after its
  Task text. Upcoming displays every Task's start date once; Inbox and Completed rows show
  no inline dates.
- Closing `[repeat::week]` adds seven calendar days; `[repeat::month]` uses the same day next month or that month's last day; `[repeat::workday]` uses the next date in `data\china-workdays.json`; `[repeat::workday:N]` uses its Nth later date, where N is a positive integer. `[repeat::workday:1]` equals `[repeat::workday]`.
- A recurring close updates only the start marker and keeps the Task unchecked. If the next date is still today or overdue, it remains in Active view.
- Invalid recurring metadata or an invalid workday schedule blocks the close. Correct the data, then use `Reload reminders`.

### China workday schedule

`data\china-workdays.json` is user-maintained local data. It must be a non-empty JSON array of unique, strictly ascending, real `YYYY-MM-DD` Chinese workday dates:

```json
[
  "2026-08-24",
  "2026-08-25",
  "2026-08-26"
]
```

The application reads this file but never downloads, generates, repairs, or writes it. `Reload reminders` reloads both reminder and workday data.

## Configuration

`data/settings.json` is optional (missing file silently uses defaults). Edit `data/settings.json` to configure:

- default and minimum window size;
- initial bottom-right position and screen margin;
- background color, opacity, corner radius, and padding;
- group and item typography;
- spacing;
- basic Checkbox appearance;
- empty-state text;
- `editor.command`, the external editor executable path (default: Notepad++);
- `browser.command`, the browser executable path used to open simple inline `[label](https://...)` task links;
- `shortcut.show`, the global show shortcut (default: `CommandOrControl+Alt+R`).

After saving, use `Reload settings`.

`data/state.json` is gitignored, updated automatically on window move/resize and exit, and stores only the last window position and size. It can be deleted to restore defaults.

## Tests

```powershell
npm test
```

`npm test` checks JavaScript syntax, runs the Node tests, then runs Playwright Electron
tests. Fixtures isolate both Task Documents and Electron profiles, so a daily Desktop
Reminder instance can remain running.

Install the local fast pre-commit gate once per clone:

```powershell
npm run hooks:install
```

The hook runs `npm run check` (JavaScript syntax and Node tests); it does not format
files or run Electron. Windows CI runs the complete `npm test` on pushes and pull
requests. See the [validation guide](docs/validation-guide.md#5-当前参考实现的命令)
for focused commands and profile isolation.

On Playwright failure, local screenshot and trace diagnostics are kept in ignored `test-results/`.

Windows Shell integration 仍需按照以下 How-to 完成：

```text
docs/validation-guide.md
```

## Troubleshooting

If silent launch does not behave as expected:

1. Exit the application from the card or Tray context menu.
2. Open a Terminal in the project directory.
3. Run `npm start`.
4. Reproduce the problem.
5. Read the Terminal error output.

The application intentionally does not show error message boxes. Recoverable user-command errors appear as a dismissible card banner with an error code and Chinese guidance. When an error is tied to a Task, that Task's text is red and bold until a successful `Reload reminders`; dismissing the banner does not remove the Task highlight.

## Documentation Map

- `AGENTS.md` and `docs/agents/`: repository engineering workflow, issue tracker, and implementation rules;
- `PRODUCT.md` and `CONTEXT.md`: product scope, principles, and domain glossary;
- `docs/desktop-reminder-reference.md`: user-facing product reference;
- `docs/use-desktop-reminder.md`: user-facing operating guide;
- `docs/archive/product-spec.md`: archived first-version product specification;
- `docs/implementation-architecture.md`：实现无关的架构契约与当前 Electron 参考实现；
- `docs/design-rationale.md`：持久设计选择、后果与重新评估触发条件；
- `docs/validation-guide.md`：可移植的验证场景与当前参考实现命令；
- `docs/archive/architecture.md`、`docs/archive/decisions.md`、`docs/archive/acceptance-test.md`：归档历史文档，不是当前实现依据；
- `docs/archive/iterations/`: historical implementation scopes;
- `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md`: active feature specification;
- `.scratch/<YYMMDD>-<NN>-<feature-slug>/issues/`: optional ready-for-agent feature tickets;
