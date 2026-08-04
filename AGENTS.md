# AGENTS.md

## Purpose

This repository is developed iteratively with AI coding agents. Preserve the approved product intent, architecture boundaries, and iteration scope. Do not optimize for the fewest files or the fewest lines of code. Optimize for a simple product, a maintainable design, and controlled evolution.

## Required Reading

Before changing code, read in this order:

1. `docs/product-spec.md`
2. `docs/architecture.md`
3. `docs/decisions.md`
4. `docs/acceptance-test.md`
5. the active file under `docs/iterations/`

Use each document only for its intended authority:

- Product behavior: `product-spec.md`
- Internal boundaries: `architecture.md`
- Decision rationale: `decisions.md`
- Manual verification: `acceptance-test.md`
- Current scope and Definition of Done: the active iteration document

## Core Engineering Rules

- Keep product functionality simple, but do not produce throwaway architecture.
- Keep Electron-specific code outside pure domain logic.
- Keep Main, Preload, and Renderer responsibilities separate.
- Keep user content, user settings, and runtime state separate.
- Prefer explicit modules with real responsibilities over one large file.
- Do not create abstractions, interfaces, factories, or frameworks without a concrete need.
- Do not silently expand scope.
- Do not perform unrelated refactoring.
- Do not change data formats, security boundaries, or external behavior without approval.
- Do not add production dependencies without explicit approval.
- Use Node.js built-in test facilities unless a different choice is approved.
- Keep `contextIsolation` enabled and `nodeIntegration` disabled.
- Never expose unrestricted file-system, process execution, shell, or generic IPC capabilities to the Renderer.

## AI Decision Authority

Classify every deviation from the approved design before implementation.

### Level 1: Low-impact implementation detail

You may proceed autonomously only when the change:

- does not change user-visible behavior;
- does not add a dependency;
- does not change module responsibilities;
- does not change data formats or IPC contracts;
- does not expand iteration scope;
- does not create technical debt.

Summarize notable Level 1 decisions in the final report.

### Level 2: Medium-impact design adjustment

Do not implement immediately. Explain:

1. the problem;
2. why the approved approach is insufficient;
3. the recommended option;
4. alternatives;
5. complexity and risk;
6. affected code, tests, and documentation.

Wait for an explicit decision before proceeding.

Examples include changing an internal module boundary, changing an IPC contract, adding a module, changing fallback behavior, or accepting local technical debt.

### Level 3: High-impact change

Stop the affected work. Do not implement a workaround. Present options and wait for explicit approval.

Level 3 includes:

- changing the technology stack or primary framework;
- adding a production dependency;
- changing core architecture or dependency direction;
- changing the reminders, settings, or state data formats;
- changing security boundaries;
- expanding iteration scope;
- removing an approved capability;
- large cross-module refactoring;
- technical debt that can affect user data or core behavior.

If uncertain, classify the change at the higher level.

## Implementation Workflow

1. Restate the active iteration Goal and Non-goals.
2. Inspect the existing repository before editing.
3. Identify affected modules and tests.
4. Report any Level 2 or Level 3 issue before implementation.
5. Implement in small, reviewable stages.
6. Run relevant tests after each stage.
7. Run the full automated test suite before completion.
8. Identify remaining manual acceptance tests.
9. Update only the documentation affected by actual changes.
10. Stop after completing the active iteration. Do not start a future iteration automatically.

## Testing

Self-test every change before reporting it complete. Automatically test pure, deterministic core logic. For runnable Electron changes, start the application and inspect actual Main/Renderer output; verify rendered content and interactions through an available automation or DevTools protocol when possible. Manually verify Windows and Electron integration according to `docs/acceptance-test.md`.

Do not claim a manual acceptance test passed unless it was actually performed and its observed result is available. If the agent cannot perform a Windows UI test, mark it as pending for the user.

## Documentation

Do not duplicate the same rule across documents. Update the authoritative document and link to it when needed.

Update `docs/decisions.md` only for important architectural or product choices, approved technical debt, or a changed revisit condition. Do not record trivial implementation details as decisions.

## Final Report

At the end of an iteration, report:

- implementation summary;
- changed files;
- test commands and results;
- manual tests completed and tests still pending;
- Level 1 decisions;
- approved deviations;
- known limitations and technical debt;
- documentation updates.
