# Desktop Reminder Copilot Instructions

## Working Agreement

Before editing, identify the task's authoritative requirements, affected behavior, and available validation. For scoped work, follow approved scope and non-goals; for maintenance work, make the smallest correction consistent with existing behavior. Do not infer permission to extend completed, historical, or unrelated work.

Make small, reviewable changes. Avoid unrelated refactoring and speculative abstractions. Preserve existing user changes and do not revert work outside the task. For new feature work, publish the feature contract to
`.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and update its associated tickets as applicable.
`NN` is the zero-padded sequence of specs created on that local Windows date, beginning at `01`.
Maintain product documentation deliberately. User-facing product Reference and How-to documents
describe the current product; architecture, decisions, and acceptance documents remain unchanged
until the user explicitly authorizes their individual migration.

### Product Documentation Completion Gate

For every completed user-visible feature, use the `documentation-writer` skill before committing.
Update the product documents from implemented code, automated tests, and applicable observed manual
validation:

- `docs/desktop-reminder-reference.md` is the implementation-independent product contract. It must
  account for the feature's user-visible behavior, inputs and persisted data, state transitions,
  validation, errors and recovery, configuration, interaction constraints, and non-goals needed to
  recreate behaviorally equivalent software.
- `docs/use-desktop-reminder.md` is the companion How-to. It must add or revise end-to-end scenarios
  with concrete inputs, user actions, and observable expected results for the feature.
- Keep Reference as the behavior dictionary and How-to as task recipes. Put current module design,
  IPC, implementation rationale, and test-tool details in their dedicated architecture, decision,
  and acceptance documents when those documents are explicitly being maintained.
- Write both documents in Chinese. Keep Markdown syntax, file paths, configuration keys, commands,
  error codes, and established product terms in English where that is more precise.

Completion requires reviewing every changed behavior against both documents; do not mark feature
work complete while an AI or maintainer would need to inspect source code to recover a changed
product rule.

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
`docs/desktop-reminder-reference.md` and `docs/use-desktop-reminder.md` describe current
user-facing behavior and operations. `docs/architecture.md`, `docs/decisions.md`, and
`docs/acceptance-test.md` remain unchanged until their content is migrated deliberately.

## Feature Flow

Use `/grill-with-docs` -> `/to-spec` -> `/prototype` -> `/implement` for UI or interaction changes.
Do not start `/implement` until the user has reviewed and confirmed the prototype. Prototype code is
throwaway; implement the confirmed behavior as production code.
For UI or interaction prototypes, update the persistent `prototype` branch and its worktree. It
extends the current Electron app and provides `npm run prototype` with isolated `.scratch` data.
Do not use standalone HTML or create a branch per feature.
For pure logic prototypes, use the Prototype skill's standalone HTML flow.

Before changing code, read these files in order:

1. `docs/desktop-reminder-reference.md` for current user-visible behavior and product rules.
2. `docs/architecture.md` for module boundaries, data flow, IPC, and data ownership.
3. `docs/decisions.md` for accepted tradeoffs and revisit conditions.
4. `docs/acceptance-test.md` for Windows/Electron manual verification.
5. The active `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` and, if applicable, its referenced
   ticket for scope and Definition of Done.

In a conflict, the active `.scratch` specification controls new feature scope. Existing product and
architecture documents remain constraints unless that specification explicitly records an approved
change.

## Commands

From the repository root in Windows PowerShell:

- Runtime validation and diagnostics: `npm start`
- Automated completion check: `npm test`

## Architecture Invariants

Follow `docs/architecture.md`. In particular:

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

Test pure deterministic domain logic with `node:test` and `assert`; test stable Renderer, Preload, and IPC flows with the existing Playwright Electron suite. `npm test` runs both suites. Playwright must use the project Electron and must not download Chromium, Firefox, or WebKit unless the user explicitly approves the download. For runnable Electron changes, perform the runtime validation required by the task and its authoritative documents. Perform applicable Windows Shell manual checks against `docs\acceptance-test.md`.
