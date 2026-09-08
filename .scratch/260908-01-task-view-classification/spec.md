# Task View Classification

Status: ready-for-agent
Labels: ready-for-agent
Date: 2026-09-08

## Problem Statement

Desktop Reminder currently treats checkbox Main Tasks as completable Tasks and exposes
Active, All open, and Completed. Unscheduled work appears in Active, future work has no
dedicated compact view, and parent-child Task state is ambiguous.

Users need a small desktop card where each actionable Task belongs to one clear view,
while each Sub-task retains Main Task context. Dates must appear only where needed.

## Solution

Replace All open with Upcoming and Inbox. Make a Main Task a plain Markdown list item
that provides context for directly indented Sub-tasks. A Main Task has no checkbox,
completion state, start classification, or recurrence behavior.

Classify each independent checkbox Task and Sub-task exactly once into Completed, Active,
Upcoming, or Inbox. Render its Main Task as non-actionable context when a Sub-task is
visible. Keep Completed's existing date/type grouping. Keep Upcoming as one source-order
view. Use compact view-specific date presentation.

## User Stories

1. As a user, I want Main Tasks to be plain Markdown headings, so that parent context is not work to complete.
2. As a user, I want only independent Tasks and Sub-tasks to have checkboxes, so that every checkbox is actionable.
3. As a user, I want unchecked Tasks without a valid start date in Inbox, so that unscheduled work has one home.
4. As a user, I want unchecked Tasks scheduled for today or earlier in Active, so that ready work is focused.
5. As a user, I want unchecked Tasks scheduled after today in Upcoming, so that future work is separate.
6. As a user, I want completed Tasks in Completed, so that finished work is separate.
7. As a user, I want each actionable Task in exactly one view, so that Tasks are never duplicated.
8. As a user, I want Main Task context above visible Sub-tasks, so that filtered work retains project context.
9. As a user, I want Main Task context without a checkbox, so that I cannot trigger parent-wide actions.
10. As a user, I want Main Task context in every view containing its Sub-tasks, so that views do not flatten Task Documents.
11. As a user, I want first lowercase start marker to control classification, so that multiple markers are predictable.
12. As a user, I want absent, empty, malformed, or calendar-invalid first start values in Inbox, so that invalid schedules do not look planned.
13. As a user, I want differently cased Start text to remain visible ordinary text, so that metadata stays case-sensitive.
14. As a user, I want Upcoming rows to show full `YYYY-MM-DD` start dates, so that future schedules are visible.
15. As a user, I want ordinary Active rows to hide start dates, so that desktop card stays compact.
16. As a user, I want valid recurring independent Tasks to show Schedule Anchor in Active and Upcoming, so that recurrence position is visible.
17. As a user, I want Upcoming recurring Tasks to show their date once, so that start and Schedule Anchor do not duplicate.
18. As a user, I want Inbox rows to hide dates, so that unscheduled work stays compact.
19. As a user, I want Completed By date to group finished work chronologically.
20. As a user, I want partial Task Trees in Completed, so that completed Sub-tasks remain visible before sibling work ends.
21. As a user, I want a Completed Task Tree dated by its completed Sub-tasks' latest valid completion date, so that it has one chronological position.
22. As a user, I want Task Trees with no valid completed Sub-task date under No recorded date, so that no date is invented.
23. As a user, I want Completed By type to hide completion dates, so that type-oriented view stays compact.
24. As a user, I want Upcoming to retain Task Document source order, so that it remains predictable.
25. As a user, I want Active as startup default, so that card opens on ready work.
26. As a user, I want to manually convert legacy checkbox Main Tasks, so that application never silently rewrites Task Documents.
27. As a user, I want one-level Sub-tasks only, so that Task Tree behavior remains clear.

## Implementation Decisions

- Replace All open with Upcoming. View order is Active, Completed, Upcoming, Inbox.
  Active remains initial selected view.
- A Main Task is a plain Markdown list item immediately followed by one or more directly
  indented checkbox Sub-tasks. Plain list items without direct checkbox Sub-tasks are
  ignored. Legacy checkbox Main Tasks are unsupported and require manual conversion.
- A Task Tree consists of one Main Task and direct Sub-tasks. Do not support deeper
  nesting.
- Only independent checkbox Tasks and checkbox Sub-tasks are actionable. Remove Main
  Task toggle commands, confirmation dialogs, batch completion, restoration, and Main
  Task recurrence validation.
- Use one shared classification function for every actionable Task:

  | Condition | View |
  | --- | --- |
  | Completed checkbox | Completed |
  | Unchecked; first lowercase start is valid and on/before Today | Active |
  | Unchecked; first lowercase start is valid and after Today | Upcoming |
  | Unchecked; first lowercase start absent or invalid | Inbox |

- First lowercase `[start::...]` wins. Later markers do not affect classification. A valid
  date is a real `YYYY-MM-DD` calendar date. Differently cased markers remain visible text.
- Project Task Trees by view. Include read-only Main Task context only when one or more
  Sub-tasks match that view. Render matching Sub-tasks only. Main context may repeat;
  actionable Tasks may not.
- Independent Recurring Task eligibility and advancement remain unchanged.
- Upcoming has no grouping controls and retains source order.
- Completed retains By date default and By type alternate. By date groups independent
  Tasks by valid completion date. It groups a Task Tree containing completed Sub-tasks
  by maximum valid completion date among those Sub-tasks. No valid date uses `No recorded
  date`. Valid groups sort newest first; `No recorded date` is last.
- Date presentation:
  - Upcoming displays each Task's first valid start as inline `YYYY-MM-DD`.
  - Active hides ordinary start dates, but displays valid independent Recurring Task
    Schedule Anchor.
  - Upcoming recurring Task displays one date that serves as start and Schedule Anchor.
  - Inbox displays no date.
  - Completed By date displays only date group headings.
  - Completed By type displays no completion date.
- Prototype classification and date-display model is decision source for interaction
  examples. Production logic must not depend on prototype shell.

## Testing Decisions

- Use existing reminder domain view-result seam as primary feature seam. Test observable
  classification, Task Tree projection, group ordering, and date display payload there.
- Test parsing where source syntax changes behavior: plain Main Task recognition, direct
  Sub-task ownership, and legacy checkbox Main Task handling.
- Test application service for multi-document combination, qualified references, local
  date handling, and Completed date ordering.
- Test renderer and end-to-end behavior for view labels, default Active selection, no
  Main Task checkbox, Completed-only grouping controls, and date visibility.
- Cover one Task Tree with completed, active, upcoming, and inbox Sub-tasks, proving
  each view has correct Sub-tasks and Main Task context.
- Cover Upcoming start visibility, ordinary Active date hiding, Active recurring Schedule
  Anchor, one-date Upcoming recurring display, and Completed By type date hiding.
- Reuse existing Node tests for domain/application behavior and Playwright tests for
  renderer behavior. Assert visible results and Task Document writes, not helper calls.

## Out of Scope

- Automatic legacy Main Task conversion.
- Multi-level Sub-task nesting.
- Upcoming By date or By type grouping.
- Upcoming sorting other than source order.
- Date picker, calendar control, date editing UI, or hover-only dates.
- Changes to independent Recurring Task advancement, China Workday Schedule, or repeat
  validation.
- Persistent storage of derived Task Tree completion state or completion date.
- Production adoption of prototype HTML shell.

## Further Notes

- Main Task context repeating across views does not violate MECE. It is structural
  context, not an actionable Task.
- Task Tree Completion Date is derived from valid completion metadata and is never
  written to Main Task source.
- This changes document model and view contract. Settings, IPC validation, empty-state
  configuration, renderer controls, domain selection, docs, and tests must change together.
