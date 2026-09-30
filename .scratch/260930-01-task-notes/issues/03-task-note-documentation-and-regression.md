# Document and Regress Task Notes

Type: task
Status: resolved
Blocked by: 01, 02

Complete user-facing documentation and regression validation for the Task Notes feature.

## Scope

- Document source syntax, valid hosts, plain-text limits, and reload workflow.
- Add end-to-end coverage for view visibility, date ordering, malformed note behavior, and checkbox preservation.
- Run targeted and full existing test suites as appropriate.

## Out of Scope

- New user-facing authoring controls.
- Changes outside the approved Task Notes specification.

## Implementation

- Documented Task Note syntax, valid Note Hosts, plain-text behavior, invalid candidates, marker placement, and `Reload reminders` in the README, product reference, operating guide, and validation guide.
- Added Electron regressions for Main Task marker visibility across views, an empty Task Note candidate added through `Reload reminders`, and preserving a valid Task Note block when its host closes.

## Validation

- `npx playwright test --grep "Task Note"`: 10 passed.
- `node --test tests\markdown-reminders.test.js`: 15 passed.
- `npm test`: 34 Node tests passed; 16 of 17 Electron tests passed. The sole existing failure is the hard-coded `2026-09-08` completion date in the Sub-task test; the app correctly writes the current local date (`2026-09-30`).

## Review

- Standards: no findings.
- Spec: no findings.
