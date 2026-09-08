# 03 — Deliver compact date presentation

**What to build:** Apply view-specific date presentation so the desktop card remains
compact while future scheduling and recurring state remain visible. Upcoming shows its
start date. Active shows a Schedule Anchor only for eligible Recurring Tasks. Completed
continues to use date grouping without redundant row dates.

**Blocked by:** 02 — Deliver four Task views.

**Status:** ready-for-agent

- [ ] Every Upcoming Task displays its first valid start as inline `YYYY-MM-DD`.
- [ ] Ordinary Active Tasks do not display start dates.
- [ ] Eligible independent Recurring Tasks show Schedule Anchor in Active and Upcoming.
- [ ] An Upcoming Recurring Task displays its start date only once.
- [ ] Inbox displays no dates.
- [ ] Completed By date displays completion dates only as group headings.
- [ ] Completed By type displays no completion dates.
