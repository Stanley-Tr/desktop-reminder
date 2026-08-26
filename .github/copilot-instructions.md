# Desktop Reminder Copilot Instructions

## Working Agreement

Before editing, identify the task's authoritative requirements, affected behavior, and available validation. For scoped work, follow approved scope and non-goals; for maintenance work, make the smallest correction consistent with existing behavior. Do not infer permission to extend completed, historical, or unrelated work.

Make small, reviewable changes. Avoid unrelated refactoring and speculative abstractions. Preserve existing user changes and do not revert work outside the task. For new feature work, publish the feature contract to
`.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and update its associated tickets as applicable.
`NN` is the zero-padded sequence of specs created on that local Windows date, beginning at `01`.
审慎维护产品与技术文档。面向用户的产品 Reference 和 How-to 描述当前产品；
`docs/implementation-architecture.md`、`docs/design-rationale.md` 与
`docs/validation-guide.md` 分别描述当前技术契约、持久取舍和验证方法。

### Product Documentation Completion Gate

For every completed Task that changes user-visible behavior, use the `documentation-writer` skill
before committing.
Update the product documents from implemented code, automated tests, and applicable observed manual
validation:

- `docs/desktop-reminder-reference.md` is the implementation-independent product contract. It must
  account for the feature's user-visible behavior, inputs and persisted data, state transitions,
  validation, errors and recovery, configuration, interaction constraints, and non-goals needed to
  recreate behaviorally equivalent software.
- `docs/use-desktop-reminder.md` is the companion How-to. It must add or revise end-to-end scenarios
  with concrete inputs, user actions, and observable expected results for the feature.
- 保持 Reference 作为行为词典、How-to 作为任务操作方案。将当前模块设计与 IPC 放入
  `docs/implementation-architecture.md`，持久实现取舍放入 `docs/design-rationale.md`，
  测试工具细节和可移植验证场景放入 `docs/validation-guide.md`。
- Write both documents in Chinese. Keep Markdown syntax, file paths, configuration keys, commands,
  error codes, and established product terms in English where that is more precise.

Completion requires reviewing every changed behavior against both documents; do not mark feature
work complete while an AI or maintainer would need to inspect source code to recover a changed
product rule.

### 技术文档完成门槛

完成改变技术契约、持久选择或验证范围的 Task 后，除遵循产品文档门槛外，还必须维护适用的技术文档：

- 技术边界、数据所有权、语义跨边界 API、安全能力限制或当前参考实现映射变化时，更新
  `docs/implementation-architecture.md`。
- 持久选择、其后果或重新评估触发条件变化时，更新 `docs/design-rationale.md`。
- 可移植验证场景、所需证据或当前参考实现验证命令变化时，更新
  `docs/validation-guide.md`。

不得为满足当前文档要求编辑 `docs/archive/`；其中内容是历史记录。

### Change Authority

Classify any deviation from the approved design before implementation:

- **Level 1:** Proceed autonomously only when the change does not alter user-visible behavior, public contracts, data formats, security boundaries, dependencies, module responsibilities, approved scope, or accepted technical debt. Summarize notable decisions in the final report.
- **Level 2:** Before implementation, explain the problem, why the approved approach is insufficient, the recommended option, alternatives, complexity and risk, and affected code, tests, and documentation. Wait for an explicit user decision.
- **Level 3:** Stop the affected work and wait for an explicit user decision. This includes changing the technology stack, core architecture or dependency direction, security boundaries, persistent or exchanged data formats, public contracts, approved scope, or adding a production dependency.

When uncertain, use the higher level.

### Validation and Reporting

Run the narrowest relevant automated validation after each substantive change, then run the repository's required completion checks. Do not claim a test, manual check, or runtime observation passed without an observed result; clearly identify checks that remain pending.

Report the implementation summary, changed files, validation commands and results, pending manual checks, notable Level 1 decisions, approved deviations, known limitations or technical debt, and applicable documentation updates.

## Project Context

For new work, the active `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and any referenced
ready-for-agent ticket are the implementation contract. Archived `docs/iterations/` documents
never authorize new work.
`docs/desktop-reminder-reference.md` 与 `docs/use-desktop-reminder.md` 描述当前面向用户的
行为和操作。`docs/implementation-architecture.md`、`docs/design-rationale.md` 与
`docs/validation-guide.md` 是当前有效的技术 Reference、Explanation 和 How-to。

## Feature Flow

Use `/grill-with-docs` -> `/to-spec` -> `/prototype` -> `/implement` for UI or interaction changes.
Do not start `/implement` until the user has reviewed and confirmed the prototype. Prototype code is
throwaway; implement the confirmed behavior as production code.
For UI or interaction prototypes, update the persistent `prototype` branch and its worktree. It
extends the current Electron app and provides `npm run prototype` with isolated `.scratch` data.
Do not use standalone HTML or create a branch per feature.
For pure logic prototypes, use the Prototype skill's standalone HTML flow.

Before changing code, read these files in order:

1. `docs/desktop-reminder-reference.md`：当前用户可见行为和产品规则。
2. `docs/implementation-architecture.md`：模块边界、数据流、IPC 和数据所有权。
3. `docs/design-rationale.md`：持久取舍与重新评估条件。
4. `docs/validation-guide.md`：可移植以及 Windows/Electron 验证。
5. The active `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and, if applicable, its referenced
   ticket for scope and Definition of Done.

发生冲突时，活动 `.scratch` specification 控制新 feature 的范围。除非该 specification 明确
记录已批准的变化，现有产品和 implementation architecture 文档仍是约束。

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
