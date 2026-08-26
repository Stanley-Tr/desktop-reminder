# Completed Date Grouping

**Status:** ready-for-agent

## Problem Statement

Completed items are currently presented only by their Markdown `##` group. As the list grows, a
user cannot quickly review recent completions. The user needs a Completed-only way to organize the
same items by their recorded completion date without changing reminder content or existing view
navigation.

## Solution

Completed presents a visible grouping selector beside the existing view selector. `By date` is the
default and groups completed display units by their valid recorded Completion Date, newest first.
`By type` preserves the current `##`-based presentation. The selected grouping lasts for the
running application process only; it is not written to user data or runtime state.

## User Stories

1. As a Desktop Reminder user, I want Completed to default to `By date`, so that my newest
   completed work appears first without extra setup.
2. As a Desktop Reminder user, I want to select `By type`, so that I can return to the current
   `##`-based organization when reviewing completed items by topic.
3. As a Desktop Reminder user, I want to select `By date`, so that completed items with a valid
   Completion Date are grouped under the exact `YYYY-MM-DD` recorded in my Markdown.
4. As a Desktop Reminder user, I want completed items lacking one reliable date to remain visible
   under `No recorded date`, so that historical items are never hidden or guessed.
5. As a Desktop Reminder user, I want valid date groups ordered newest to oldest, so that recent
   work is immediately visible.
6. As a Desktop Reminder user, I want the original Markdown order preserved inside each date
   group, so that grouping does not unexpectedly reorder related items.
7. As a Desktop Reminder user, I want a completed Task tree to remain together under its main
   Task's Completion Date, so that its main Task and direct sub-tasks retain their established
   meaning.
8. As a Desktop Reminder user, I want my grouping choice retained when I leave and return to
   Completed during one run, so that navigation does not reset my immediate preference.
9. As a Desktop Reminder user, I want Active and All open to remain unchanged, so that completion
   grouping does not add irrelevant controls to open work.
10. As a Desktop Reminder user, I want grouping changes to be presentation-only, so that they do
    not write `reminders.md`, `settings.json`, or `state.json`.
11. As a Desktop Reminder user, I want checkbox restores and reminder reloads to use the latest
    grouping result, so that the card always reflects the current on-disk reminder state.
12. As a Desktop Reminder user, I want the card and Tray native menus to retain their existing
    View choices, so that a secondary presentation preference does not complicate system menus.

## Implementation Decisions

- The existing semantic reminder-loading API is the single seam for Completed grouping. It accepts
  a controlled grouping value for Completed: `date` or `type`.
- The Reminder Domain owns completion-marker recognition, strict real-calendar-date validation,
  date-group ordering, the `No recorded date` fallback, and completed Task-tree atomicity.
- A Completion Date is valid only when the Checklist line has exactly one lowercase
  `[completion::YYYY-MM-DD]` marker whose value is a real calendar date. Missing, invalid, empty,
  duplicate, and differently cased markers use `No recorded date`.
- The Renderer owns only the in-process selector state and rendering of the controlled grouping
  model. It does not parse Markdown, inspect completion metadata, validate dates, or access files.
- The selector appears only while Completed is current. It is hidden and its menu closes in Active
  and All open. A new application process starts with `By date`.
- Existing completion-marker write and restore behavior is unchanged. The feature reads metadata
  only and never normalizes or repairs existing Markdown.
- The card and Tray native menus retain only Active, All open, and Completed view navigation.
- The grouping selection is not added to settings, runtime state, or any other persistent format.

## Testing Decisions

- Tests assert observable grouping, ordering, visibility, and persistence behavior rather than
  private helper structure.
- Domain tests cover valid unique lowercase markers, invalid real dates, missing and duplicate
  markers, differently cased marker text, newest-first ordering, Markdown order within a group,
  and main-Task date ownership for complete Task trees.
- Electron tests cover the default `By date` control, switching to `By type`, selector visibility
  only in Completed, session-only selection retention, reload and checkbox re-rendering, empty
  state behavior, and unchanged native View menus.
- Existing Markdown Reminder Domain tests and Playwright Electron tests are the prior art and must
  remain green.
- Windows manual validation checks that the added bottom controls do not overlap in a narrow card,
  menus remain operable, and selected state is not conveyed by color alone.

## Out of Scope

- Completion-date filtering, search, completion history, date editing, date pickers, localized
  date formatting, and user-selectable sort direction.
- Grouping controls for Active, All open, Tray, or the card right-click menu.
- Changes to completion metadata syntax, write behavior, local-date source, recurring Task rules,
  or Task-tree restoration behavior.
- Persisting a grouping preference.
- New dependencies, file watchers, databases, or Renderer file and command access.

## Further Notes

- `By type` is the compatibility mode for the existing Completed presentation.
- This feature replaces the archived iteration proposal for Completed date grouping.
- Existing product, architecture, decision, and manual-acceptance documents are read-only
  migration references. They are not modified by this feature-workflow transition.
- Persistent prototype: branch `prototype` at `c4003d3`, using the
  `DesktopReminder-prototype` worktree and `npm run prototype`. It has isolated data and disabled
  checkboxes; the `By date` / `By type` interaction is confirmed.
