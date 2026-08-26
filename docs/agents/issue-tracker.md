# Issue tracker: Local Markdown

New issues and specs for this repo live as markdown files in `.scratch/`. Archived implementation
documents under `docs/archive/iterations/` are historical records only and are never a source of
scope or status for new work.

## Conventions

- One feature per directory: `.scratch/<YYMMDD>-<NN>-<feature-slug>/`
- `YYMMDD` is the local Windows date when the spec is first created. `NN` is the two-digit sequence for that date, starting at `01`; for example, the first and second specs proposed on 2026-08-26 are `260826-01-completed-date-grouping` and `260826-02-another-feature`.
- Never renumber an existing directory. If a same-date sequence would collide, use the next available sequence number.
- The spec is `.scratch/<YYMMDD>-<NN>-<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<YYMMDD>-<NN>-<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` -- never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new sequenced feature directory under `.scratch/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<YYMMDD>-<NN>-<effort-slug>/map.md` -- the Notes / Decisions-so-far / Fog body.
- **Child ticket**: `.scratch/<YYMMDD>-<NN>-<effort-slug>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<YYMMDD>-<NN>-<effort-slug>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
