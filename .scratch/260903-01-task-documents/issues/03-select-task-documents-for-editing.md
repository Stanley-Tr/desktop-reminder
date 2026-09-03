# 03 — Select Task Documents for editing

**What to build:** Users select a Task Document before opening it in the configured external editor. Main-window Edit opens a refreshed list above its bottom control. Tray and card right-click Edit reminders open a refreshed native side submenu. The confirmed prototype is the primary visual reference for these interaction rules.

**Blocked by:** 01 — Read and present Task Documents.

**Status:** resolved

- [ ] Main-window Edit opens a dynamic Task Document list above the control and closes on repeat Edit, outside click, Escape, or document selection.
- [ ] The main-window list refreshes when opened and selecting a Task Document opens that exact document in the configured editor.
- [ ] Tray and card right-click Edit reminders expose the same current Task Documents through native side submenus and open the selected document directly.
- [ ] Removing, renaming, or making a selected Task Document inaccessible after a menu is built reports editor-open failure.
- [ ] Automated coverage verifies main-window list behavior, native submenu behavior, selected editor paths, and errors.
