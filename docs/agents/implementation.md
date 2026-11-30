# Implementation execution

Apply this project workflow when implementing a spec or tickets. Standard skills
remain unchanged.

## Preflight

Before the first implementation edit, record in the feature spec or ticket:

- the authoritative scope and acceptance criteria;
- user-approved public test seams, including what each seam cannot prove;
- the user-approved review base, resolved to an immutable commit SHA.

Confirm these together at the start. Reuse an approved seam for later cases at the
same boundary; obtain approval when adding a different boundary. If the user is
unavailable, record the missing approval and stop the affected work.

## Validation and review

Use the commands in [the validation guide](../validation-guide.md#5-当前参考实现的命令).
Run focused tests during each slice, then the complete suite for the final candidate.
For IPC changes, include the ordering-harness contract check and its Electron suite.

Review against the recorded SHA, not a moving remote branch. A HEAD-only review
requires committed implementation changes; otherwise include the working tree
explicitly. Record the reviewed commit or worktree scope, findings and their
disposition. Verification applies to the actual candidate after review fixes.

An implementation ticket becomes `resolved` only when its acceptance criteria are
verified, applicable checks pass and review findings are fixed or explicitly accepted
by the user. Commit timing alone does not establish completion.

## Parser boundaries

For changes that combine ordinary text with recognized syntax, test their junctions
through public parsing, projection and write operations. Include a malformed or
escaped prefix before a valid construct, metadata inside versus outside the
construct, and the affected completion/restoration or recurring write. Compare
literal expected source, including protected URL content.

## Electron fixtures

Use temporary Task Documents and a separate temporary Electron profile. Keep the
profile override scoped to each launched test process and set it before acquiring
the single-instance lock. Test cleanup closes only the instances created by that
test. Normal launches retain their existing profile and lock behavior.
