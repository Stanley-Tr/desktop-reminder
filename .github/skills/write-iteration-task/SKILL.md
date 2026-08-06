---
name: write-iteration-task
description: Create, review, or revise a scoped Desktop Reminder iteration task in docs/iterations. Use when the user asks to draft, generate, review, or revise requirements for a feature, bug fix, behavior change, metadata format, Electron integration change, or acceptance criteria. Produce a concise Proposed document by default; do not start implementation planning or seek coding approval unless the user explicitly asks to proceed to code.
---

# Desktop Reminder Iteration Tasks

Create a testable change contract. Do not implement production code while a task is `Proposed`, while
requirements are ambiguous, or before the user explicitly approves coding.

## Operating modes

Determine the mode from the user's request before doing any other work.

### Requirement-document mode (default)

Use this mode when the user asks to generate, write, draft, review, evaluate, or revise requirements
or an iteration task, without explicitly asking to implement.

- Produce or revise the `Proposed` iteration document; this is the requested deliverable.
- Do not create a session plan, todo list, implementation plan, branch, commit, or production-code
  change.
- Do not ask for permission to code and do not start an approval workflow. End after delivering the
  document and its unresolved questions.
- Ask at most one question before drafting, and only when its answer is indispensable to avoid a
  contradictory contract. Otherwise record reasonable alternatives or open questions in the document
  instead of serially interrogating the user.
- First state the plain-language user scenario and intended outcome in the document. Explain why the
  requested behavior is useful before specifying rules, modules, or tests.

### Implementation-authorization mode

Use this mode only after the user explicitly asks to implement an approved task, or explicitly asks
to approve a document and begin coding.

- Confirm that the iteration document is approved and that any Level 2 or Level 3 decision has an
  explicit user decision.
- Change status and begin code only when the user grants coding authorization.

## Authority and scope

Read, in order:

1. `docs/product-spec.md`
2. `docs/architecture.md`
3. `docs/decisions.md`
4. `docs/acceptance-test.md`
5. relevant existing iteration documents
6. affected code and tests, when needed to avoid conflicts with reality

Apply precedence: active iteration controls scope, product spec controls visible behavior,
architecture controls internal boundaries, decisions explain accepted tradeoffs. Never use an
`Implemented` iteration to authorize new scope.

Inspect existing implementation before adopting advice from reviewers or proposing a contract.
Distinguish confirmed behavior, ambiguity, and recommendation. If external feedback conflicts
with current authority or code, explain why; do not blindly adopt it.

## Workflow

1. Capture the user's plain-language scenario, motivation, goal, user-visible result, affected data,
   trigger, and explicit non-goals.
2. Compare against authority and current implementation. Identify affected modules, data ownership,
   security boundaries, persistence behavior, tests, and manual acceptance coverage.
3. In Requirement-document mode, draft first and list non-blocking ambiguity as an open question.
   Ask one focused question only when a contradiction prevents a coherent draft. In
   Implementation-authorization mode, resolve each material ambiguity before coding.
4. Draft or revise `docs/iterations/vX.Y-<slug>.md` using
   [references/iteration-template.md](references/iteration-template.md). Match neighboring
   iteration depth and terminology.
5. Review for executable behavior: normal cases, boundary cases, invalid input, compatibility,
   persistence, failure behavior, and no-op paths. Add concrete Given/When/Then criteria that map
   to deterministic automated tests or Windows/Electron manual tests.
6. Only in Implementation-authorization mode, obtain explicit approval of the document and
   permission to code. Only then change status to `In Progress` or begin implementation, according
   to user direction.
7. After implementation, update current authority only where behavior or contracts changed, record
   observed validation, and mark iteration `Implemented` only when its Definition of Done is met.

## Required precision

- Define inputs, supported syntax, case sensitivity, matching order, and invalid-input behavior.
- Separate parsing, filtering, persistence, Renderer display, and UI interaction responsibilities.
- Define clock/time-zone source and injection boundary whenever dates or time affect behavior.
- State exactly which source text may change on write; preserve unrelated lines, ordering, and
  newline convention when applicable.
- Name any controlled identifier or IPC payload. Never rely on visible text as identity where
  duplicates are valid.
- Keep Domain logic pure and Electron-free. Do not let Renderer parse persistent data or access
  files, commands, raw IPC, or arbitrary paths.
- State whether metadata is read-only, user-maintained, normalized, or written by the application.
- Treat dependencies, persistent/exchanged data formats, security boundaries, module
  responsibilities, and approved scope changes as Level 3. Treat other behavior or contract
  deviations as Level 2. Stop for explicit approval at either level.

## Test and acceptance design

Write criteria against fixed inputs and expected outputs. For pure logic, specify deterministic
`node:test` coverage and inject values such as dates rather than reading ambient system state.
For Electron/Windows behavior, add or reference a concise manual acceptance test.

Cover only risks introduced by change, plus directly coupled regressions:

- happy path and boundary value;
- malformed or unsupported input;
- existing-data compatibility;
- interaction with adjacent behavior;
- write success and write failure when persistence changes;
- preservation of unknown content and ordering when files are rewritten;
- negative scope: behavior that must remain unchanged.

## Writing rules

- Use Chinese for project documents; retain exact technical names, code, paths, regex, API names,
  commands, and error strings in English.
- Start with a concise `用户场景与动机` section in every new document. Describe the user's current
  workflow, friction, and desired practical outcome in plain language; do not begin with internal
  architecture or implementation assumptions.
- Be specific without prescribing an implementation prematurely.
- Separate product requirement from implementation responsibility.
- Do not add an Architecture Decision merely by default. Add one when a lasting product,
  architecture, data, or tradeoff decision needs future rationale.
- Do not claim validation or manual acceptance without observed results.
- Keep `Proposed` documents free of invented implementation dates, results, and commits.

## Delivery

For a proposed task in Requirement-document mode, report:

1. confirmed contract;
2. resolved and unresolved questions;
3. changed task-document path;
4. that the document remains `Proposed` and no implementation was started.

Mention the coding approval gate only when the user asks about implementation or explicitly asks
what is needed to begin coding.

For an implemented task, append an implementation record with date, observed automated and manual
results, pending checks, and related commit only if known.
