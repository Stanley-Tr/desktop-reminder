# Validation guardrails

## Scope and approval

Implement the five approved retrospective improvements without changing task-link
product behavior or standard skills.

- Review base: `92d37e885dd7d635f92a9482cebb3bc76d685b77`.
- Approved seams: Node validation entry points, real Electron processes with temporary
  profiles, and public Domain parsing/projection/write operations.

## Acceptance criteria

1. A fast local pre-commit gate checks JavaScript syntax and existing Node tests.
   Windows CI runs the complete test suite. No formatter or new dependency is required.
2. The ordering harness checks its explicit IPC handlers against the actual preload
   before opening a window. Missing handlers fail with their channel names; unsupported
   host actions reject explicitly instead of pretending to succeed.
3. Electron tests use temporary userData before acquiring a single-instance lock.
   Two distinct profiles can run concurrently and each retains its own lock. Normal
   launches keep the existing profile and single-instance behavior.
4. Project instructions require recording the approved immutable review base and test
   seams at implementation start, and verification/review evidence before resolving
   implementation tickets. Standard skills remain unchanged.
5. Domain regression tests cover malformed prefixes followed by valid links containing
   metadata, including classification, completion/restoration and recurring writes.

## Validation

Run focused tests first, then the fast gate and complete Node/Playwright suite.
Verify the local hook itself and check that syntax errors produce a nonzero exit.
CI execution on GitHub remains externally verifiable only after pushing the workflow.

## Result

- JavaScript syntax checks, 169 Node tests and 54 Playwright Electron tests passed.
- The real pre-commit hook rejected a failing check and allowed a passing check in
  an isolated Git repository. The local repository uses `.githooks`.
- An invalid JavaScript probe was rejected by the syntax gate and then removed.
- Two temporary Electron profiles ran concurrently and each held its own lock.
- Workflow YAML, push/pull-request triggers, read-only permissions and Windows job
  configuration were checked locally. Remote CI has not yet run.
- Local review covered the tracked working-tree changes against the approved SHA
  plus the new guardrail, workflow, spec, documentation and test files. Standards
  and spec review left no unresolved findings; standard skills were not modified.
