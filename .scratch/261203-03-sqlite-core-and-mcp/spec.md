# Phase 1: SQLite Controlled Task Core and Local MCP Server

Status: ready-for-agent

> Originating Wayfinder Map: [SQLite 数据管控、编辑窗口与 MCP 接入规划地图](../261203-02-sqlite-editor-and-mcp/map.md)
> Related ADRs: [ADR-0001](../../docs/adr/0001-sqlite-single-source-of-truth.md), [ADR-0002](../../docs/adr/0002-portable-stdio-mcp-and-wal-sync.md)

## Problem Statement

Desktop Reminder currently stores reminders in user-edited Markdown `Task Document` files and relies on external text editors plus manual `Reload reminders`. Because the data is unconstrained plain text, users can accidentally introduce malformed start dates, invalid recurrence syntax, broken task hierarchies, or invalid links that only surface late during close operations; manual ordering is fragile; there is no soft-delete recovery; and external AI agents cannot safely query or manage tasks or update the annual China Workday Schedule without directly mutating raw files.

## Solution

Introduce a controlled, local-first SQLite task core and a portable local MCP (`stdio`) server that share a single domain and application service layer:

- Store all Lists, optional Sections, single-level Task Trees (`Main Task` and `Sub-task`), pure-text `Task Note`s, dates, recurrences, manual positions, optimistic-concurrency versions, and Trash state in `data/tasks.db` using Node's built-in `node:sqlite`.
- Enforce all structural and semantic invariants at write time (preventing invalid links, invalid dates, illegal recurrence placements, and multi-level nesting before data is persisted) while preserving MECE four-view classification (`Active`, `Completed`, `Upcoming`, `Inbox`), `Completed` date/type grouping, and China workday recurrence advancement.
- Protect single-file binary data with shared-layer daily pre-write `VACUUM INTO` rolling snapshots (`data/backups/`, retaining 7 snapshots) and startup `PRAGMA quick_check` that never overwrites a corrupted database.
- Expose a standalone portable MCP `stdio` server (runnable via `ELECTRON_RUN_AS_NODE=1` on `Desktop Reminder.exe`, requiring no system Node.js) providing structured `Tools` for everyday task/list/section/trash operations and strictly validated atomic updates to `data/china-workdays.json`, while blocking irreversible high-risk actions (purging Trash, deleting an entire List) and signaling any running desktop process via Windows Named Pipe after external writes.

## User Stories

### Lists & Sections
1. As a user or external agent, I want the system to initialize with an undeletable default List (initially named "默认清单" and renameable), so that new tasks always have a valid home even when no List is specified.
2. As a user or external agent, I want to create, rename, and manually reorder Lists with globally unique non-empty names, so that I can organize tasks cleanly without ambiguous duplicates.
3. As a user or external agent, I want to create, rename, manually reorder, and delete optional Sections within a List (with Section names unique per List, while allowing the same Section name in different Lists), so that tasks inside a List can be grouped cleanly.
4. As a user or external agent, I want deleting a Section to move its tasks into the parent List's ungrouped area (permanently removing only the Section, not its tasks), so that reorganizing headings never loses tasks.
5. As a user (via the application service, excluded from MCP), I want deleting a non-default List to soft-delete all of its tasks into Trash and clear their deleted List reference (falling back to the default List upon restore), so that removing a List is safe and recoverable.

### Tasks, Single-Level Task Tree & Ordering
6. As a user or external agent, I want to create, edit, and manually reorder independent tasks inside a List (ungrouped tasks fixed above Sections) or inside a Section, so that my custom order is preserved across reloads and state changes.
7. As a user or external agent, I want to move a task freely across Lists and Sections, and have moving a `Main Task` move all of its `Sub-task`s with it, so that tree integrity is always maintained.
8. As a user or external agent, I want `Sub-task`s to stay locked to their `Main Task`'s List and Section (requiring detachment into an independent task before moving elsewhere), so that a `Task Tree` never splits across groups.
9. As a user or external agent, I want to upgrade an uncompleted, non-recurring independent task into a `Main Task` by adding or attaching a `Sub-task` (automatically clearing any start date on the upgraded `Main Task`), so that I can break down work naturally without manual cleanup.
10. As a user or external agent, I want the system to reject upgrading a completed or recurring task into a `Main Task`, and reject attaching a recurring task as a `Sub-task` or nesting a `Main Task` under another task, so that single-level tree and recurrence invariants are never violated.
11. As a user or external agent, I want a `Main Task` to automatically demote back into a normal independent task when its last active `Sub-task` is detached or moved to Trash, so that empty `Main Task` containers never linger.
12. As a user or external agent, I want to attach a multi-line plain-text `Task Note` (never parsed as Markdown) to any independent task, `Main Task`, or `Sub-task`, so that context is available at every level.

### Write-Time Validation, Recurrence & Views
13. As a user or external agent, I want task titles to reject empty/whitespace-only text and validate complete Markdown link constructs `[label](url)` at write time (requiring non-empty label and valid `http://` or `https://` URL) while allowing ordinary non-adjacent brackets like `[项目A] 准备汇报`, so that broken links are caught immediately without false positives on normal text.
14. As a user or external agent, I want optional real calendar start dates (`YYYY-MM-DD`, rejecting rollover dates like `2026-02-30`) and four repeat intervals (`workday`, `workday:N`, `week`, `month`), with write-time rejection whenever a recurring task lacks a start date or is a `Main Task`, `Sub-task`, or completed task, so that invalid recurrence definitions can never enter storage.
15. As a user or external agent, I want closing a normal task to mark it completed and record today's local `YYYY-MM-DD` completion date, and restoring it to clear the completion date without changing its manual `position`, so that completion history is accurate and list order never jumps.
16. As a user or external agent, I want closing an eligible recurring task to advance its `start_date` by one interval from its current `Schedule Anchor` (supporting catch-up occurrences and `china-workdays.json` lookup) while keeping it unchecked with no completion date, and fail cleanly with a stable error code when the workday schedule lacks enough future workdays.
17. As a user or external agent, I want to end a recurring task by clearing its repeat rule and then completing it normally, without needing a separate special completion mode.
18. As a user or external agent, I want completed tasks to remain editable (title, note, List/Section, position, start date) while staying in `Completed` until restored, except that adding a repeat rule to a completed task is rejected.
19. As a user or external agent, I want tasks queried through the four MECE views (`Active`, `Completed`, `Upcoming`, `Inbox`), with `Completed` supporting both `By date` (independent task completion date, or latest completed `Sub-task` completion date for a `Task Tree`, descending, with `"No recorded date"` last) and `By type` (`List → Section` order).

### Trash & Recovery
20. As a user or external agent, I want deleting a task to move it into Trash (excluding it from all four views) and allow restoring it later, so that accidental deletions are recoverable.
21. As a user or external agent, I want deleting a `Main Task` to move its entire tree into Trash together and treat it as a single unit for restore (or UI-only purge), so that orphaned sub-tasks are not left behind.
22. As a user or external agent, I want restoring an individually deleted `Sub-task` to re-attach it to its original `Main Task` when that parent is still active and eligible (even if it had auto-demoted back to an independent task), or otherwise restore it as an independent task (falling back to the default List if its original List is gone).

### Concurrency, Backup & Local MCP
23. As a user, I want every task mutation to increment an optimistic-concurrency `version` and support optional `expectedVersion` validation (required by UI editors, optional for MCP), so that concurrent edits never silently overwrite in-progress changes.
24. As a user, I want the shared storage layer to run `PRAGMA quick_check` on open (refusing to overwrite a corrupted DB) and create a daily pre-write `VACUUM INTO` snapshot in `data/backups/` (keeping the latest 7 snapshots), regardless of whether the first write of the day comes from the desktop app or MCP.
25. As an external AI agent, I want to connect via local `stdio` MCP using the portable app's own executable (`ELECTRON_RUN_AS_NODE=1`) even when the desktop window is closed, using structured `Tools` that return stable JSON payloads and error codes.
26. As an external AI agent, I want to query Lists, Sections, four-view or filtered tasks, single task details (including `Sub-task`s and `Task Note`), Trash contents, and the current `china-workdays.json` coverage, and perform all everyday non-destructive mutations plus strictly validated atomic updates to `data/china-workdays.json`.
27. As a user, I want the MCP tool surface to exclude irreversible high-risk actions (purging Trash and deleting an entire List) and to notify any running desktop instance over a Windows Named Pipe after external writes, so that agent automation is both safe and reflected immediately in the UI.

## Implementation Decisions

### Storage Layer & Schema (per ADR-0001)
- Use Node's built-in `node:sqlite` (`DatabaseSync`) with `enableForeignKeyConstraints: true`, `defensive: true`, `timeout: 5000`, `PRAGMA journal_mode = WAL`, and `PRAGMA synchronous = NORMAL`.
- Wrap all write operations (including read-then-write domain checks) in a thin synchronous `BEGIN IMMEDIATE` transaction helper.
- Manage schema evolution via ordered, transactional SQL migrations keyed on `PRAGMA user_version`.
- Store the database at `data/tasks.db` resolved through the existing portable runtime-path resolution (`DESKTOP_REMINDER_DATA_DIR`, `--data-dir`, or executable-sibling `data/`).
- Use opaque UUIDv4 strings (`crypto.randomUUID()`) for all primary keys.
- Core 3-table schema:
  - `lists`: `id`, `name` (globally unique, non-empty), `is_default` (unique partial index guaranteeing a single undeletable default List), `position`, `created_at`, `updated_at`.
  - `sections`: `id`, `list_id` (FK → `lists.id`), `name` (unique per `list_id`, non-empty), `position`, `created_at`, `updated_at`.
  - `tasks`: `id`, `list_id` (FK → `lists.id`, `ON DELETE SET NULL`), `section_id` (FK → `sections.id`, `ON DELETE SET NULL`), `parent_id` (self-FK → `tasks.id`), `is_main`, `title`, `note`, `is_completed`, `start_date`, `completed_date`, `repeat_type` (`NULL` | `'workday'` | `'week'` | `'month'`), `repeat_interval` (`>= 1` when set), `position` (integer, spaced by `1000` with single-transaction rebalance on exhaustion), `version` (incrementing integer), `deleted_at`, `deleted_with_parent`, `created_at`, `updated_at`.
- Enforce structural invariants in SQLite (`FOREIGN KEY`, `UNIQUE`, `CHECK` for non-empty titles, recurring-requires-start-date, `Main Task` cannot be completed/dated/recurring, `Sub-task` cannot be recurring, completed task cannot be recurring, `repeat_interval >= 1`) and semantic invariants in the domain layer (real calendar dates, restricted `[label](http/https URL)` links, single-level tree nesting, upgrade/attach rules, `china-workdays.json` advancement, stable Chinese error codes).

### Backup, Integrity & Workday Schedule
- Run `PRAGMA quick_check` when opening `data/tasks.db`; on failure, throw a stable corruption error and never delete, recreate, or overwrite the database file.
- Before the first write of each local `YYYY-MM-DD` date in the shared storage layer, execute `VACUUM INTO` to write a consistent snapshot into `data/backups/` and prune older snapshots beyond the latest 7.
- Extend the China workday schedule repository to support strictly validated atomic updates (non-empty, deduplicated, strictly ascending real `YYYY-MM-DD` date array) written via atomic file replacement.

### Shared Domain/Application Layer & Local MCP Server (per ADR-0002)
- Build a unified controlled task service in the application layer consumed by both the future Electron IPC handlers and the standalone MCP server, sharing one domain model, one error-code catalog, and one runtime-path resolver.
- Implement the standalone MCP `stdio` server using `@modelcontextprotocol/server` + `zod` (v2 CJS-compatible package), launched via `ELECTRON_RUN_AS_NODE=1` with a thin packaged entry script in `extraResources` that derives `data/` from `process.execPath` (independent of caller `cwd`).
- Expose `Tools` only (no `Resources` or `Prompts` in Phase 1):
  - Read tools: list Lists/Sections, query tasks (by view `Active`/`Completed`/`Upcoming`/`Inbox`, List, Section, or search text, plus `Completed` grouping mode), get single task detail (with `Sub-task`s and `Task Note`), list Trash, get China workday schedule (with coverage metadata).
  - Mutation tools: create/rename/reorder List; create/rename/reorder/delete Section; create/update/move/reorder task (with optional `expectedVersion`); attach/detach `Sub-task` (handling `Main Task` auto-upgrade/auto-demote); close/restore task; soft-delete task to Trash; restore task from Trash; update China workday schedule atomically.
  - Explicitly omit `delete_list` and `purge_trash` / `purge_task` from the MCP tool surface (these remain application-service methods callable only from desktop UI confirmation flows).
- On every successful MCP write (task DB or `china-workdays.json`), fire a best-effort non-blocking signal to the local Windows Named Pipe (`\\.\pipe\desktop-reminder-sync-<dataDirHash>`) so any running desktop process wakes up immediately; silently ignore `ENOENT`/`ECONNREFUSED` when the desktop app is closed.
- Listen for `stdin` EOF / disconnect to close the SQLite database cleanly and exit within Windows MCP client shutdown budgets.

### Packaging Integration
- Keep the existing Markdown-backed desktop card untouched and green during Phase 1 so the repository remains shippable throughout; wire the new MCP entry script into portable packaging resources without breaking existing smoke checks.

## Testing Decisions

### Proposed Public Test Seams (Highest-Level Boundaries — Please Confirm Before Ticket Breakdown)

We prefer the fewest, highest-level public seams that test observable external behavior rather than SQL or internal helper details:

1. **Seam 1 — Controlled Task Application Service (Public API + Temporary Real `node:sqlite` DB & Temp `data/` Dir)**
   - *Covers*: All List/Section/Task CRUD, single-level `Task Tree` upgrade/demote/attach/detach rules, write-time validation (links, real dates, recurrences), manual ordering stability across completion/restoration, four-view MECE projection & `Completed` grouping, Trash whole-tree vs single-subtask restore, optimistic-concurrency `expectedVersion` conflicts, daily `VACUUM INTO` 7-snapshot retention, `PRAGMA quick_check` corruption refusal, and `china-workdays.json` atomic updates.
   - *Cannot prove*: MCP `stdio` JSON-RPC framing, `ELECTRON_RUN_AS_NODE=1` process launch, `stdin` EOF shutdown, or cross-process Windows Named Pipe wakeups.
2. **Seam 2 — Standalone MCP `stdio` Process (Spawned via `ELECTRON_RUN_AS_NODE=1` against Real Temp `data/` Dir & Test Pipe Listener)**
   - *Covers*: End-to-end MCP `stdio` handshake and tool invocation (`@modelcontextprotocol/server` protocol compatibility), verifying that everyday read/write tools and workday-schedule updates succeed with expected JSON & error codes, verifying that high-risk tools (`delete_list`, `purge_trash`) are absent from `tools/list`, verifying multi-process SQLite WAL + `BEGIN IMMEDIATE` concurrent writes between two connections, verifying Named Pipe notification emission (and silent success when no listener is running), and verifying clean exit on `stdin` EOF.
   - *Cannot prove*: Electron BrowserWindow / desktop card UI rendering or React editor window interactions (deferred to Phase 2 and Phase 3 Playwright suites).

### Test Quality & Prior Art
- Tests assert only externally observable outcomes (returned payloads, persisted state observed through public read queries, stable error codes, snapshot files created on disk, Named Pipe signals, and process exit codes), never private SQL queries or internal function call order.
- Follows the repository's existing `node --test` integration test style (temporary directories with isolated `data/` fixtures, deterministic injected clock for `Today` and daily snapshot dates, and existing syntax/test guardrails via `npm run check`).

## Out of Scope

- Switching the desktop reminder card UI to SQLite, updating card grouping headings, removing `Edit` / `Reload reminders` / `editor.command`, or refreshing root Markdown contract docs (`PRODUCT.md`, `CONTEXT.md`, `docs/design-rationale.md`, `docs/desktop-reminder-reference.md`) — scheduled for **Phase 2**.
- Building the React + TypeScript + Vite independent editor window, `Ctrl+K` action panel, UI conflict banner, or "Copy MCP Config" dialog — scheduled for **Phase 3**.
- Any Markdown file reading, writing, bidirectional sync, legacy `.md` migration/import, or Markdown export.
- Cloud sync, collaboration, multi-level nested sub-tasks, calendar/kanban views, or timed OS notifications.

## Further Notes

- Phase 1 intentionally introduces the new SQLite core and MCP server alongside the existing Markdown-backed desktop card without breaking existing tests, enabling safe incremental rollout into Phase 2 and Phase 3.
- Do not proceed to `to-tickets` until the user explicitly confirms the proposed test seams above and completes their intermediate tasks.
