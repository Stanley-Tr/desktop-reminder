# Desktop Reminder Copilot Instructions

## Working Agreement

Before editing, identify the task's authoritative requirements, affected behavior, and available validation. Keep changes small, reviewable, and within approved scope; preserve user changes and do not extend completed, historical, or unrelated work.

For new feature work, the active `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and its referenced ready-for-agent tickets define the scope and Definition of Done. `NN` is the zero-padded sequence for that local Windows date. Archived `docs/iterations/` documents never authorize work. The active specification controls a conflict only where it records an approved change; otherwise, the current product and architecture documents remain constraints.

Read applicable current documentation before changing behavior or its supporting architecture: `docs/desktop-reminder-reference.md` and `docs/use-desktop-reminder.md` for product behavior and workflows; `docs/implementation-architecture.md` for module boundaries, data ownership, IPC, and security; `docs/design-rationale.md` for durable choices; and `docs/validation-guide.md` for validation requirements.

### Documentation Completion Gate

For a task that changes user-visible behavior, use the `documentation-writer` skill and update `docs/desktop-reminder-reference.md` and `docs/use-desktop-reminder.md` from the implementation, automated tests, and observed manual validation. Write both in Chinese; retain precise established English for Markdown syntax, paths, configuration keys, commands, error codes, and product terms. The Reference is the behavior dictionary and the How-to contains end-to-end user scenarios; neither should require source inspection to recover a changed product rule.

Update the applicable technical document when its contract changes: `docs/implementation-architecture.md` for architecture, data ownership, IPC, or security capability boundaries; `docs/design-rationale.md` for durable choices and consequences; and `docs/validation-guide.md` for validation scenarios, evidence, or commands. Do not edit `docs/archive/` to satisfy current documentation requirements.

### Change Authority

Classify any deviation from the approved design before implementation:

- **Level 1:** Proceed autonomously only when the change does not alter user-visible behavior, public contracts, data formats, security boundaries, dependencies, module responsibilities, approved scope, or accepted technical debt. Summarize notable decisions in the final report.
- **Level 2:** Before implementation, explain the problem, why the approved approach is insufficient, the recommended option, alternatives, complexity and risk, and affected code, tests, and documentation. Wait for an explicit user decision.
- **Level 3:** Stop the affected work and wait for an explicit user decision. This includes changing the technology stack, core architecture or dependency direction, security boundaries, persistent or exchanged data formats, public contracts, approved scope, or adding a production dependency.

When uncertain, use the higher level.

### Validation and Reporting

Run the narrowest relevant automated validation after each substantive change, then run the repository's required completion checks. Do not claim a test, manual check, or runtime observation passed without an observed result; clearly identify checks that remain pending.

Report the implementation summary, changed files, validation commands and results, pending manual checks, notable Level 1 decisions, approved deviations, known limitations or technical debt, and applicable documentation updates.

## Feature Flow

For a new UI or interaction feature, use `/grill-with-docs` -> `/to-spec` -> `/prototype` -> `/implement`; wait for the user to confirm the prototype before production implementation. UI prototypes extend the persistent `prototype` branch and worktree, use `npm run prototype` with isolated `.scratch` data, and are throwaway. Use the Prototype skill's standalone HTML flow only for pure logic prototypes.

## Commands

From the repository root in Windows PowerShell:

- Runtime validation and diagnostics: `npm start`
- Automated completion check: `npm test`

## Architecture Invariants

遵循 `docs/implementation-architecture.md`。尤其：

- Keep domain logic pure and Electron-free.
- Keep `src\main.js` as the composition root; do not place parsing, DOM work, or substantial business rules there.
- Keep Renderer access limited to narrow semantic APIs exposed through Preload; keep `contextIsolation: true` and `nodeIntegration: false`.
- Keep user content, user-maintained settings, and disposable runtime state separate.

## Behavioral and Security Invariants

- Support only the reminder syntax defined in `docs/desktop-reminder-reference.md`. When toggling an item, modify only the targeted checklist line as required by the authoritative specification. Preserve all other lines, their ordering, and the document's existing newline convention.
- Identify a reminder by a controlled reference to its current document line plus expected state, never by its text; duplicate item text is valid.
- Persist a checkbox toggle before returning the reparsed on-disk state. On write failure, log with `console.error()` and reload disk state rather than reporting success.
- Reload reminders and settings only when requested; do not add file watchers. The Tray is a menu entry point only: no Hide/Show action and no behavior on a single click.
- `Edit reminders` may launch only `settings.editor.command` with the fixed reminders path. Never let the Renderer provide an arbitrary path, command, shell access, filesystem API, raw `ipcRenderer`, or a generic IPC invocation method.

## UI Design

For the custom reminder card, use Apple-app interaction quality as the reference while preserving Windows-native menus: prefer direct selection over cycling through modes; keep frequent actions visible; place secondary and extensible commands in a More menu rather than making right-click their only entry.

Separate navigation from commands: a view selector shows the current view and all choices; a custom pop-up may use an accent selected state, while native Electron menus use native checkmarks. Do not use color as the only state indicator.

Before asking the user to choose between UI designs, recommend the lowest-selection-cost, most discoverable, extensible option and show a compact ASCII layout when it changes the card.

## Project Validation

使用 `node:test` 与 `assert` 测试纯确定性 Domain 逻辑；使用现有 Playwright Electron suite 测试
稳定的 Renderer、Preload 和 IPC 流程。`npm test` 运行两个套件。Playwright 必须使用项目
Electron，除非用户明确批准，否则不得下载 Chromium、Firefox 或 WebKit。对可运行的 Electron
变化，执行任务及权威文档要求的 runtime validation，并按 `docs\validation-guide.md` 完成适用的
Windows Shell 手工检查。
