---
title: Design Specification: Count-Based Workday Recurrence
version: 1.0
date_created: 2026-10-09
last_updated: 2026-10-09
tags: [design, recurrence, workday]
---

# Introduction

This specification adds a count-based workday recurrence cadence to Desktop Reminder.

## 1. Purpose & Scope

The application must support recurring Tasks that advance by a positive number of entries in the China Workday Schedule when closed. Existing `workday`, `week`, and `month` recurrence behavior remains unchanged.

## 2. Definitions

- **Workday Count**: A positive integer number of Workdays strictly after a Schedule Anchor.
- **Schedule Anchor**: The valid `start` metadata date that a recurring Task advances from.
- **China Workday Schedule**: The ordered date list in `china-workdays.json`.

## 3. Requirements, Constraints & Guidelines

- **REQ-001**: Recognize `[repeat::workday:N]`, where `N` is a positive integer, as a Repeat Marker.
- **REQ-002**: Treat `[repeat::workday:1]` and `[repeat::workday]` as equivalent workday recurrence cadences.
- **REQ-003**: On Recurring Close, advance `[repeat::workday:N]` from the existing Schedule Anchor to the Nth Workday strictly after it.
- **REQ-004**: Preserve Catch-up Occurrence behavior. An overdue Task advances from its Schedule Anchor, not from the close date.
- **REQ-005**: Reject malformed or non-positive counts as blocking recurrence errors.
- **REQ-006**: If fewer than N Workdays exist after the Schedule Anchor, block the close operation and leave the source Task unchanged.
- **CON-001**: Do not normalize Task Document metadata during load or reload.
- **CON-002**: Preserve existing behavior for `workday`, `week`, and `month`.
- **GUD-001**: Use the Chinese term “每 N 个工作日” in user-facing documentation and error text.

## 4. Interfaces & Data Contracts

| Metadata | Meaning | Valid example |
| --- | --- | --- |
| `[repeat::workday]` | Advance to next Workday | `[repeat::workday]` |
| `[repeat::workday:N]` | Advance to Nth later Workday | `[repeat::workday:3]` |

`N` must parse as a positive integer. Invalid values include `0`, negative values, non-numeric values, and decimals.

## 5. Acceptance Criteria

- **AC-001**: Given `[start::2026-10-01] [repeat::workday:3]`, when the Task closes, then its start date becomes the third China Workday after 2026-10-01.
- **AC-002**: Given `[repeat::workday:1]`, when the Task closes, then it advances exactly as `[repeat::workday]`.
- **AC-003**: Given an overdue anchor, when the Task closes, then count Workdays from that anchor rather than from today.
- **AC-004**: Given an invalid count, when the Task closes, then the operation fails without modifying the Task.
- **AC-005**: Given too few later schedule entries, when the Task closes, then the operation fails without modifying the Task.

## 6. Test Automation Strategy

- Add focused Node unit tests for parsing, validation, advancement, invalid counts, and exhausted schedules.
- Run affected Node tests and the full existing test command before completion.

## 7. Rationale & Context

Users need longer recurring cycles based on official Chinese Workdays. Keeping the count in the existing Repeat Marker makes the source concise while preserving the established recurrence model.

## 8. Dependencies & External Integrations

- **DAT-001**: `china-workdays.json` remains the authoritative Workday Schedule.

## 9. Examples & Edge Cases

```markdown
- [ ] Submit report [start::2026-10-01] [repeat::workday:3]
```

The close operation must select the third date after 2026-10-01 in the Workday Schedule. It must not count calendar days or use the actual close date as a new anchor.

## 10. Validation Criteria

All acceptance criteria must have automated coverage. Existing recurrence tests must pass unchanged.

## 11. Related Specifications / Further Reading

- `docs/desktop-reminder-reference.md`
- `CONTEXT.md`
- Logic prototype and validated scenarios: branch `prototype-workday-count-recurrence`, commit `df8f1f4`.
