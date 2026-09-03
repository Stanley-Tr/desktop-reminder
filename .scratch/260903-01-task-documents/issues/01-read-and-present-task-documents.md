# 01 — Read and present Task Documents

**What to build:** Desktop Reminder reads every directly contained `.md` Task Document from the data directory's `tasks/` folder and presents all readable Tasks through the existing combined views. Task source remains invisible in the Task list; same-title Markdown groups combine. A failed Task Document reports its file name without hiding Tasks from healthy Task Documents.

**Blocked by:** None — can start immediately.

**Status:** resolved

- [ ] Every direct `.md` Task Document contributes its Tasks to Active, All open, and Completed using established Markdown semantics.
- [ ] Non-Markdown files and subdirectories do not contribute Tasks.
- [ ] Same-title `##` groups combine and Task items do not show their originating Task Document.
- [ ] Missing or unreadable `tasks/` remains a Task load failure; one unreadable Task Document leaves other readable Tasks visible and identifies the failed file name.
- [ ] Task references retain enough source identity for a later operation to distinguish same-line Tasks in different Task Documents.
- [ ] Automated coverage verifies discovery, combined presentation, group behavior, and partial-load behavior.
