# Desktop Reminder Copilot Instructions

## Current repository status

This repository is in iteration `v0.1-foundation`. Stage 1 provides a partial Electron Windows shell spike: Electron startup, single-instance handling, controlled exit, and Shell Tray registration are verified, but the Tray icon is not visible through the Windows 11 interface. D-013 defers native diagnosis and permits later v0.1 stages to proceed; do not claim v0.1 is complete until Tray visibility is resolved. Later-stage domain, application, data, preload, and launcher components have not yet been created. Treat the approved documents in `docs/` as the implementation contract; do not report later planned modules or commands as already working.

Before changing code, read these files in order:

1. `docs/product-spec.md` for user-visible behavior and non-goals.
2. `docs/architecture.md` for module boundaries, data flow, IPC, and data ownership.
3. `docs/decisions.md` for accepted tradeoffs and revisit conditions.
4. `docs/acceptance-test.md` for Windows/Electron manual verification.
5. The active iteration under `docs/iterations/` for scope and Definition of Done. The current iteration is `v0.1-foundation.md`.

`AGENTS.md` defines the decision-authority process and workflow for AI-assisted changes. In a conflict, the active iteration controls scope, the product spec controls behavior, and the architecture controls internal boundaries.

## Commands

Use Windows PowerShell from the repository root.

```powershell
npm install
```

Run the Electron shell spike with:

```powershell
npm start
```

Run the Node built-in test suite with:

```powershell
npm test
```

There are no core-logic test files until Stage 2. Once they exist, run one file with:

```powershell
node --test tests\markdown-reminders.test.js
```

Do not add a test framework or production dependency without explicit approval.

## Target architecture

The application is an Electron 43 CommonJS desktop card for Windows 11 using Vanilla HTML, CSS, and JavaScript. Preserve a strict layered flow:

```text
Renderer -> limited Preload API -> Main/composition root -> application services
                                                     -> domain and infrastructure
```

- `src\main.js` owns Electron lifecycle, single-instance handling, composition, IPC registration, and controlled exit; it must not contain parsing, DOM work, or substantial business rules.
- `src\domain\` remains pure and Electron-free. Markdown parsing/toggling must preserve unknown lines, original order, newline style, and stable line references. Window-bounds validation and fallback logic also stays pure.
- `src\application\` orchestrates loading, view filtering, toggles, settings merging, and write-failure recovery. It must not depend on DOM, `BrowserWindow`, or `Tray`.
- `src\infrastructure\` performs UTF-8 file I/O, JSON state/settings storage, Electron window and tray integration, and the configured external-editor launch.
- `src\preload.js` is the security boundary. Keep `contextIsolation: true` and `nodeIntegration: false`; expose only narrow, semantic APIs through `contextBridge`.
- `src\renderer\` renders reminder views, maps settings to CSS variables, requests actions through the preload API, and marks interactive elements with `-webkit-app-region: no-drag`.

Keep `data\reminders.md` (user content and completion state), `data\settings.json` (user-maintained configuration), and `data\state.json` (disposable runtime window state) separate. Do not rewrite `settings.json` during normal operation.

## Project-specific conventions

- The supported reminder syntax is deliberately minimal: `## ` groups, `- [ ] ` active items, and `- [x] `/`- [X] ` completed items. Ignore unsupported Markdown in the UI, but preserve it byte-for-byte in structure when toggling supported items.
- Identify a reminder by a controlled reference to its current document line plus expected state, never by its text; duplicate item text is valid.
- After a checkbox toggle, persist UTF-8 content first, then return the reparsed on-disk state. On write failure, log with `console.error()` and reload from disk instead of displaying a successful UI state.
- Settings use complete built-in defaults. Invalid JSON falls back entirely; missing or invalid individual fields fall back only for that field. Unknown settings fields are ignored.
- Window state is validated against minimum size and the primary display work area. Missing, invalid, or fully off-screen bounds fall back to the configured bottom-right default.
- Reloading reminders and settings is manual; do not add file watchers. The tray is an entry point only: no Hide/Show action and no behavior on a single click.
- Use the same application service for context-menu and renderer actions so business behavior is not duplicated.
- `Edit reminders` may launch only `settings.editor.command` with the fixed reminders path. Never let the Renderer provide an arbitrary path, command, shell access, filesystem API, raw `ipcRenderer`, or a generic IPC invocation method.
- Log non-fatal errors with `console.error()`; v0.1 intentionally does not show error message boxes.

## Change-control and validation

Do not silently extend the active iteration, alter a data format or IPC contract, add a module that changes responsibilities, add dependencies, relax security boundaries, or refactor across modules. Follow the Level 1/2/3 process in `AGENTS.md`: Level 2 and Level 3 changes require an explicit user decision before implementation.

Self-test every change before reporting it complete. Test pure deterministic domain logic with `node:test` and `assert`. For runnable Electron changes, start the application and inspect actual Main/Renderer output; verify rendered content and interactions through an available automation or DevTools protocol when possible. Verify Electron and Windows behavior manually against `docs\acceptance-test.md`; do not claim a manual check passed without an observed result.
