# 01 - Concurrency, Atomic Write, Error Code Mapping & Deterministic Sorting

Status: resolved

## Scope
- Serialize `TaskOperations.toggle` so concurrent toggles on the same Task Document cannot lose updates.
- Make `TaskDocumentRepository.write` and `JsonStore.write` atomic using unique temp file names, `.tmp` cleanup on failure, and short backoff retry (max 3 attempts) for `EPERM`/`EBUSY`.
- Sort `TaskDocumentRepository.list()` deterministically by codepoint (`a < b ? -1 : a > b ? 1 : 0`).
- Map raw Node errors in `ReminderService` to application catalog codes (`REMINDER_TOGGLE_FAILED`, `WORKDAY_SCHEDULE_INVALID`) while retaining raw Node code in `causeCode`/`cause`; update `tests/task-operations.test.js`.
- Replace the hardlink-based write-failure fixture in `tests/e2e/desktop-reminder.spec.js` so it remains valid with atomic rename.

## Acceptance Criteria
- Concurrent `toggle` calls on two lines in the same Task Document preserve both updates.
- Failed atomic writes leave no stray `.tmp` files and retry transient `EPERM`/`EBUSY`.
- `TaskDocumentRepository.list()` returns codepoint-sorted `.md` names.
- `ReminderService.toggle` never publishes raw Node codes like `EACCES`/`ENOENT` as `error.code`.

## Comments
- Verified via `npm run check` (173/173 pass on Linux Node 24) and diff review against `f110b230424293b397fffed4d25a39e91f21a516`. Windows CI E2E run triggered via PR.
