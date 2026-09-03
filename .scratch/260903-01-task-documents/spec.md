# Task Documents

**Status:** proposed

## Problem Statement

Desktop Reminder currently reads all Tasks from one fixed `reminders.md` file. Users need to split Tasks across self-named Markdown files while keeping one combined desktop Task view and existing Task behavior.

## Solution

The data directory's `tasks/` folder is the sole Task source. Every directly contained `.md` regular file is a Task Document. Desktop Reminder reads Task Documents independently, combines their resulting Tasks for the existing views, and writes a Task change back to its originating Task Document.

The main-window Edit control lists Task Document file names in a dynamic menu above the bottom control. Selecting one opens that document in the configured external editor. Tray and card right-click Edit reminders use native side submenus containing the same dynamic document list.

## User Stories

1. As a Desktop Reminder user, I want every `.md` file directly in `tasks/` read, so that I can organize Tasks in self-named documents.
2. As a user, I want all Tasks presented in one combined view without document labels, so that splitting documents does not change how I consume Tasks.
3. As a user, I want Tasks with matching `##` group names from different Task Documents combined in one group, so that existing grouping remains meaningful across my documents.
4. As a user, I want closing or restoring a Task to update only its originating Task Document, so that unrelated documents remain unchanged.
5. As a user, I want Edit in the main window to open a list above its bottom button, so that I can select a Task Document to edit without a modal dialog.
6. As a user, I want Tray and card right-click Edit reminders to expose the same Task Documents in a native side submenu, so that native menus remain convenient.
7. As a user, I want healthy Task Documents still displayed when another Task Document cannot be read, so that one bad document does not hide my work.
8. As a user, I want an error to name each unreadable Task Document, so that I can repair it quickly.

## Implementation Decisions

- `tasks/` resolves relative to the existing data directory: `<DESKTOP_REMINDER_DATA_DIR>/tasks/` when configured, otherwise `data/tasks/`.
- A Task Document is a `.md` regular file directly in `tasks/`. Subdirectories and non-Markdown files are ignored.
- Desktop Reminder neither creates `tasks/` nor migrates `reminders.md`. A missing or unreadable `tasks/` folder is a Task load failure.
- Task Documents remain independent Markdown documents. Document identity becomes part of an internal Task reference so mutations target the correct document and line.
- Existing Markdown parsing, Active, All open, Completed, recurrence, Task-tree, and completion behavior applies independently to each Task Document before presentation combines results.
- Source document names never appear in the combined Task view. Same-title Markdown groups combine as current group presentation does.
- Cross-document display order is not a user-facing contract. Every Task Document must be processed; each document retains its established internal Markdown semantics.
- A Task Document read failure does not prevent healthy documents from loading. User-facing operation error information identifies failed file names.
- Main-window Edit opens and closes a dynamic document list like existing card menus. It opens above Edit; repeat Edit, outside click, and Escape close it. The list refreshes when opened. Selecting an entry closes it and opens the selected Task Document in the configured editor.
- Tray and card right-click native menus present Edit reminders as a side submenu populated with Task Document names. Selecting an entry opens it directly in the configured editor.
- If a selected Task Document is removed, renamed, or becomes inaccessible after its menu is built, opening it reports the existing editor-open failure behavior.
- No Task Document creation command is provided.

## Testing Decisions

- Infrastructure tests cover discovery of only direct `.md` regular files, per-document UTF-8 reads and writes, and failures.
- Application tests cover combined views, same-title group merging, document-qualified mutation references, and partial-load errors that preserve healthy Tasks.
- Renderer tests cover the main Edit list position, dynamic contents, close behavior, and document selection.
- Electron tests cover dynamic native Edit submenus in Tray and card right-click menus, selected-editor paths, and reload behavior.
- Existing Markdown, application, infrastructure, and Electron tests remain green.

## Out of Scope

- Recursive discovery, document folders, file creation, file renaming, document deletion, and document-management UI.
- Source-document labels, filtering, sorting controls, or a user-facing cross-document ordering rule.
- Automatic creation of `tasks/`, migration or fallback reading of `reminders.md`.
- File watchers, persistent document selection, new dependencies, and Renderer filesystem or command access.
