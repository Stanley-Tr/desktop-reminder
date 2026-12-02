/** Semantic selections, not display labels. Open views distinguish scheduled work from Inbox. */
export type View = 'active' | 'completed' | 'upcoming' | 'inbox';

/** Only Completed uses this selection; other views retain their source grouping. */
export type CompletedGrouping = 'date' | 'type';

/**
 * A source position plus the completion state observed when rendering.
 * It is not a persistent identity: callers must use a newly returned reference after a toggle.
 */
export interface ReminderReference {
  readonly taskDocumentName: string;
  readonly lineNumber: number;
  readonly expectedCompleted: boolean;
}

export interface TaskNote {
  readonly paragraphs: readonly string[];
}

export interface ReminderTask {
  readonly taskType?: 'sub-task';
  readonly reference: ReminderReference;
  readonly text: string;
  readonly completed: boolean;
  /** Upcoming schedule date, in local YYYY-MM-DD form, already selected by the backend. */
  readonly displayDate?: string;
  /** Active recurring schedule date, not a date for the frontend to calculate. */
  readonly scheduleAnchor?: string;
  readonly note?: TaskNote;
}

/** Plain Main context appears only beside matching children and is never toggleable. */
export interface MainTask {
  readonly taskType: 'main-task';
  readonly text: string;
  readonly note?: TaskNote;
  readonly reference?: never;
  readonly completed?: never;
}

export type ReminderItem = ReminderTask | MainTask;

export interface ReminderGroup {
  readonly title: string;
  readonly items: readonly ReminderItem[];
}

/**
 * An ordered projection, with no embedded errors or presentation preferences.
 * Completed/date titles are recorded completion dates (newest first), with undated work last.
 * Completed/type retains source headings; Upcoming may contain repeated headings from sources.
 */
export interface ReminderView {
  readonly groups: readonly ReminderGroup[];
  readonly ungroupedItems: readonly ReminderItem[];
}

/** Stable semantic code with optional affected sources; no transport details or exception objects. */
export interface OperationError {
  readonly code: string;
  readonly reference?: ReminderReference;
  readonly documentNames?: readonly string[];
}

export type Unsubscribe = () => void;

/**
 * All operations are asynchronous. Invalid selections, references and document names reject.
 * Presentation preferences are a separate frontend input; settings notifications carry no payload.
 * Implementations must not expose mutable internal data through returned values or event payloads.
 * Host publication precedes its reply, but transport delivery of an event and reply may race.
 * Callers must handle either delivery order and ignore obsolete projections.
 */
export interface DesktopReminderBackend {
  readonly reminders: {
    /** Defaults grouping to date. Recoverable read failures may emit operation error; transport failures may reject. */
    readonly load: (view: View, grouping?: CompletedGrouping) => Promise<ReminderView>;
    /**
     * Reloads the host-selected view. Publishes reminders changed on success;
     * a recoverable failure emits operation error instead and resolves with a valid recovery view.
     */
    readonly reload: (grouping?: CompletedGrouping) => Promise<ReminderView>;
    /**
     * A recoverable write failure publishes operation error with its recovery view.
     * A successful write returns the requested projection; it need not emit reminders changed.
     */
    readonly toggle: (
      view: View, reference: ReminderReference, grouping?: CompletedGrouping
    ) => Promise<ReminderView>;
    /** Publishes and returns the validated selection. Does not load it. */
    readonly changeView: (view: View) => Promise<View>;
  };
  readonly settings: {
    /** Reads the currently loaded settings without re-reading disk or broadcasting settings changed. */
    readonly get: () => Promise<void>;
    /** Publishes settings changed; recoverable errors may also publish operation error. Returns void. */
    readonly reload: () => Promise<void>;
  };
  readonly app: {
    readonly listTaskDocuments: () => Promise<string[]>;
    /** Recoverable launch failures publish operation error and resolve without a result. */
    readonly openReminderEditor: (name: string) => Promise<void>;
    /** Reports whether the configured browser executable is available without launching it. */
    readonly checkExternalLinkAvailability: () => Promise<boolean>;
    /** Opens one validated HTTP or HTTPS URL in the configured browser. */
    readonly openExternalLink: (url: string) => Promise<void>;
    readonly openContextMenu: () => Promise<void>;
    readonly exit: () => Promise<void>;
  };
  readonly events: {
    /** Every subscription validates the callback synchronously and returns an idempotent disposer. */
    readonly onRemindersChanged: (callback: () => void) => Unsubscribe;
    readonly onSettingsChanged: (callback: () => void) => Unsubscribe;
    readonly onViewChanged: (callback: (view: View) => void) => Unsubscribe;
    readonly onOperationError: (callback: (error: OperationError) => void) => Unsubscribe;
  };
}
