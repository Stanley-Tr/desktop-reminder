# Task Document Hover Source

**Status:** implemented

## Problem Statement

Desktop Reminder combines Tasks from independently maintained Task Documents without persistent source labels. A user cannot tell which Task Document contains a displayed Task without opening documents individually.

## Solution

Every rendered Task exposes its originating Task Document file name in a native hover tooltip. Hovering anywhere over the Task row, including its checkbox and text, shows the direct Task Document file name, such as `AbapStudies.md`.

## User Story

As a Desktop Reminder user, I want hovering over a Task to show its Task Document name, so that I can find its source document without adding persistent labels to the combined Task view.

## Acceptance Criteria

- Tasks in Active, All open, and Completed views expose their originating Task Document file name in a native tooltip.
- Hovering the Task row, its checkbox, or its text exposes the same tooltip.
- The tooltip contains only the Task Document file name, not `tasks/` or an absolute path.
- The tooltip does not alter Task layout or add a persistent source-document label.
- Existing Task interactions, including checkbox operations, remain unchanged.

## Prototype Capture

The three source-indicator variants are captured on branch `task-document-hover-source-prototype` at commit `37d8181`. Variant A, the native tooltip, was selected because it keeps the combined view free of persistent source labels while exposing the originating Task Document on hover.

## Out of Scope

- Custom-styled tooltips.
- Persistent source-document labels.
- Source-document filtering, sorting, or navigation.
- Changes to Task Document discovery or mutation behavior.
