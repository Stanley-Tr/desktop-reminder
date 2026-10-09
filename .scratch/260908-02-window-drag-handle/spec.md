# Explicit window drag handle

## Goal

Make Desktop Reminder's window drag region explicit so scrolling and interaction do not compete with window dragging.

## Behavior

- Show a text-free, 18px-high pale-blue drag handle at the card's top edge.
- The handle starts inside the card border without top padding.
- Only the handle uses Electron's `drag` app region.
- The card, Task scroll area, controls, menus, and blank content use `no-drag`.
- Keep Task content's existing side and bottom spacing.

## Validation

- Playwright verifies the card and Task scroll area are `no-drag`.
- Playwright verifies the visible handle is `drag`, 18px high, and has a move cursor.
