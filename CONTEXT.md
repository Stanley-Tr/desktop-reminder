# Desktop Reminder Context

Desktop Reminder renders user-maintained Markdown checklist items as desktop tasks.

**Task Document**:
A user-maintained `.md` file directly inside the data directory's `tasks/` folder. Desktop Reminder reads all Task Documents as one combined Task source without persistent source labels; a Task exposes its originating Task Document file name in a native hover tooltip.
_Avoid_: Task file, reminder file

**Task Note**:
Plain multi-line source text attached immediately after a Note Host and read in an in-card dialog without Markdown, metadata, or checkbox interpretation.
_Avoid_: Task description, rich note, inline note

**Note Host**:
An independent checkbox Task or a Main Task eligible to own one valid Task Note.
_Avoid_: Sub-task host, note container

**Main Task**:
A plain Markdown list item immediately followed by one or more directly indented checkbox sub-tasks. It provides Task tree context but is not a Task and has no checkbox or completion state.
_Avoid_: Parent Task, container Task

**Sub-task**:
A directly indented checkbox Task belonging to a Main Task.
_Avoid_: Child item, child Task

**Task Tree**:
A Main Task together with its directly indented Sub-tasks.
_Avoid_: Main-task tree, task group

## Card interaction

**Window Drag Handle**:
The 18px-high pale-blue strip at the top edge of the Desktop Reminder card. It is the only card surface that moves the window.
_Avoid_: Card drag area, draggable card, title bar

## Task lifecycle

**Close a Task**:
A Checkbox interaction that completes a normal Task, or advances a recurring Task without completing it.
_Avoid_: Delete, dismiss

**Recurring Task**:
A Task whose close operation advances its next occurrence rather than completing it permanently.
_Avoid_: Repeating Task, permanent Task

**Repeat Interval**:
The calendar cadence of a Recurring Task: workday, week, month, or a positive Workday Count.
_Avoid_: Frequency, recurrence period

**Schedule Anchor**:
The current start date from which a Recurring Task advances by exactly one Repeat Interval when closed.
_Avoid_: Close date, today

**Displayed Schedule Anchor**:
The Schedule Anchor shown as an unbroken `YYYY-MM-DD` date-only, visually secondary inline value after one space following its valid, open, independent Recurring Task text whenever that Task is visible in Active or Upcoming.
_Avoid_: Start metadata text, due date

**Displayed Start Date**:
The first valid start date shown as an unbroken `YYYY-MM-DD` inline value after an Upcoming Task. For an Upcoming Recurring Task, it is also the Displayed Schedule Anchor and appears only once.
_Avoid_: Due date, duplicate schedule anchor

**Repeat Marker**:
Inline Markdown metadata that declares a Task's Repeat Interval.
_Avoid_: Recurring label, cycle tag

**Valid Recurring Declaration**:
A Task with exactly one supported Repeat Marker and exactly one Advanceable Schedule Anchor.
_Avoid_: Incomplete recurring Task, ambiguous recurring declaration

**China Workday Schedule**:
A user-provisioned annual list of Chinese working dates, based on the national official holiday arrangement.
_Avoid_: Regional business calendar, downloaded calendar

**Workday**:
A date present in the China Workday Schedule; any date absent from the schedule is a non-workday.
_Avoid_: Weekday, locally configured business day

**Workday Count**:
A positive integer that advances a Schedule Anchor to the corresponding count of Workdays strictly after that anchor. A Workday Count of one has Workday Advance behavior.
_Avoid_: Day count, calendar-day interval

**Workday Schedule File**:
A read-only, user-maintained single file containing a non-empty, strictly ascending array of unique real `YYYY-MM-DD` China Workday Schedule dates.
_Avoid_: Per-year files, generated calendar

**Weekly Advance**:
A Repeat Interval that advances the Schedule Anchor by seven calendar days.
_Avoid_: Next Monday, workday-based week

**Monthly Advance**:
A Repeat Interval that advances the Schedule Anchor by one calendar month, using the next month's last day when the original day is unavailable.
_Avoid_: Date overflow, skipping a month

**Eligible Recurring Task**:
An independent Task with no direct sub-tasks that may use a Valid Recurring Declaration.
_Avoid_: Main-task tree, recurring sub-task

**Ineligible Recurring Task**:
A Task in a main-task tree that has a Repeat Marker but cannot use a Recurring Close.
_Avoid_: Normal main-task completion, recurring sub-task

**Recurring Close**:
Closing an unchecked Eligible Recurring Task advances its Schedule Anchor without changing its unchecked state.
_Avoid_: Completion, restoration

**Catch-up Occurrence**:
A Recurring Close may leave a Schedule Anchor on or before today when its prior anchor was overdue.
_Avoid_: Automatic skip, current-date re-anchoring

**Advanceable Schedule Anchor**:
The sole lowercase start marker on a Task line when it names a real calendar date.
_Avoid_: Format-only date, JavaScript rollover date

**Unavailable Workday Schedule**:
A missing, unreadable, or invalid Workday Schedule File.
_Avoid_: Weekday fallback

**Unavailable Workday Advance**:
A workday Recurring Task whose Workday Schedule File lacks enough Workdays after its Schedule Anchor for its Repeat Interval.
_Avoid_: Fallback completion, guessed workday

**Unsupported Repeat Marker**:
A Repeat Marker whose value is not workday, a positive `workday:N` count, week, or month.
_Avoid_: Visible task text

**Recognized Recurrence Metadata**:
Lowercase start and repeat markers that participate in recurrence validation; differently cased text remains visible task text.
_Avoid_: Case-insensitive metadata

**Blocking Recurrence Error**:
A recurrence validation or schedule error that blocks a Recurring Close until the user repairs data and reloads reminders.
_Avoid_: Fallback completion, guessed correction

**Operation Error Banner**:
A non-blocking, dismissible card banner that explains a user-triggered recoverable error. A successful reminders reload clears the banner and its Task highlight; a successful checkbox operation does not clear them.
_Avoid_: Error list, modal dialog

**Error Code Catalog**:
A source-controlled, read-only mapping from stable application error codes to user-facing Chinese messages.
_Avoid_: User-edited error configuration, inline error text

**User-Triggered Operation Error**:
A recoverable error from a user command, returned to the Renderer as an error code and logged to `console.error()`.
_Avoid_: Terminal-only error, startup diagnostic

**Operation Error Target**:
The optional, validated Task reference attached to an Operation Error so the Renderer can identify one Task without using its text.
_Avoid_: Task text match, inferred error item

**Completion-Date Grouping**:
A Completed-only presentation that groups an independent completed Task by its valid `YYYY-MM-DD` completion metadata value, or a Task Tree by the latest valid completion date among its completed Sub-tasks. A Task or Task Tree with no valid date belongs to the fixed "No recorded date" group.
_Avoid_: Completion history, inferred completion date

**Task Tree Completion Date**:
The latest valid `YYYY-MM-DD` completion date among a Task Tree's completed Sub-tasks. It exists when at least one Sub-task has a valid completion date; not all Sub-tasks need be completed.
_Avoid_: Main completion marker, tree close date

## Task views

**Active Task**:
An unchecked Task whose first lowercase start marker names a real date on or before today.
_Avoid_: Current Task, due Task

**Upcoming Task**:
An unchecked Task whose first lowercase start marker names a real date after today.
_Avoid_: Incoming Task, future Task

**Inbox Task**:
An unchecked Task with no first lowercase start marker that names a real calendar date.
_Avoid_: Unscheduled Task, unplanned Task
