# 02 — Close Tasks in originating Task Document

**What to build:** Closing, restoring, or advancing a Task updates only its originating Task Document after Task Documents are combined in the desktop view. Existing checkbox behavior, main-Task confirmation, completion dates, Task trees, and Recurring Close behavior remain unchanged.

**Blocked by:** 01 — Read and present Task Documents.

**Status:** resolved

- [ ] Closing or restoring a Task writes only its originating Task Document, even when another Task Document has a Task on the same line number.
- [ ] Main-Task confirmation and Task-tree updates remain confined to the originating Task Document.
- [ ] Recurring Close reads and updates the originating Task Document while preserving established repeat and workday validation.
- [ ] Failed mutations reload the current combined view and preserve correct operation-error targeting.
- [ ] Automated coverage verifies document-qualified mutations and existing Task lifecycle behavior across multiple Task Documents.
