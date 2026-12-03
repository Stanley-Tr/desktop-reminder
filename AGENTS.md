## Agent skills

### Issue tracker

Issues live as local Markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

New feature work must use a `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md` specification and,
when the work needs multiple sessions, tickets under its `issues/` directory. `NN` is the
zero-padded order in which feature specs are created on that local Windows date, beginning at `01`.
Do not create new `docs/iterations/` documents.

### Triage labels

Uses the default canonical triage label vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Uses a single-context domain-doc layout. See `docs/agents/domain.md`.

### Implementation execution

Before implementing specs or tickets, follow `docs/agents/implementation.md` for
approved test seams, immutable review baselines, validation and ticket completion.

### Frontend design

Keep standard skills unchanged. Define project-specific execution rules here.

- Before any frontend optimization list, review, plan, or implementation, including
  work using `impeccable`, read `PRODUCT.md`, inspect the current surface, and verify
  evidence for the relevant Raycast appearance and interactions. Each reference
  claim needs a source, date, and applicable platform; visual claims need a viewable
  screenshot, image URL, or video timestamp, not just a product-page link.
- When required reference evidence is missing locally, gather and verify primary-source
  evidence directly via web research (or the `research` skill) before proposing
  changes. Local code diagnostics may be recorded separately alongside verified
  reference-based recommendations.
- For each recommendation, show the current problem, verified reference evidence,
  adaptation proposal, and decisions awaiting approval. Distinguish Windows, macOS,
  extension SDK, and client behavior; keep unsupported claims unresolved.
- Compare across technologies while preserving product requirements. Present only
  the best-experience option and the best-fit option, merging them if identical.
  The former prioritizes visual comfort, interaction efficiency, and finish; the
  latter also weighs Windows compatibility, reliability, maintenance, and migration
  cost. Explain benefits, implementation, dependencies, costs, risks, and unknowns.
  Treat the current stack as migration context, not a selection boundary; matching
  Raycast's stack does not prove better UX. Let the user select and approve the scope
  before implementation or migration.

### Functional design

For feature proposals, functional reviews, and implementation planning, read
`PRODUCT.md` and use TickTick and Todoist as the functional references. Apply the
evidence, recommendation traceability, cross-technology comparison, and approval
rules in **Frontend design** to TickTick and Todoist evidence. For functional
options, judge experience by task-workflow clarity and efficiency.

Keep the reference roles separate: TickTick and Todoist inform functionality and task
workflows; Raycast remains the appearance and desktop-shell reference. Evaluate
adaptations against this product's local data ownership and existing contracts.
Referencing TickTick or Todoist does not approve additional features or changes to
those contracts.
