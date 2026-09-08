# 02 — Deliver four Task views

**What to build:** Replace All open with Upcoming and Inbox. Each actionable independent
Task or Sub-task appears in exactly one of Completed, Active, Upcoming, or Inbox. A
visible Sub-task retains non-actionable Main Task context. The application exposes the
four views consistently through its controls, commands, settings, empty states, and
Task Document loading. Active remains default.

**Blocked by:** 01 — Adopt plain Main Task model.

**Status:** ready-for-agent

- [ ] Completed Tasks appear only in Completed.
- [ ] Unchecked Tasks with valid first start date on or before Today appear only in Active.
- [ ] Unchecked Tasks with valid first start date after Today appear only in Upcoming.
- [ ] Unchecked Tasks without a valid first lowercase start date appear only in Inbox.
- [ ] The first lowercase start marker controls classification; invalid, empty, or
      calendar-invalid first values use Inbox.
- [ ] Each view shows only matching Sub-tasks and required Main Task context.
- [ ] All open is removed and Upcoming plus Inbox are available across the application.
