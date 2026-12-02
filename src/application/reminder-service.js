const {
  getRemindersForView,
  hasRepeatMarker,
  hasWorkdayRepeatMarker,
  parseReminders,
  toggleRecurringReminder,
  toggleReminder,
  validateChinaWorkdays
} = require('../domain/markdown-reminders');

const KNOWN_OPERATION_ERROR_CODES = new Set([
  'RECURRENCE_TASK_NOT_INDEPENDENT',
  'RECURRENCE_START_MARKER_INVALID',
  'RECURRENCE_REPEAT_MARKER_INVALID',
  'WORKDAY_SCHEDULE_INVALID',
  'WORKDAY_SCHEDULE_EXHAUSTED',
  'REMINDER_TOGGLE_FAILED',
  'REMINDER_LOAD_FAILED',
  'TASK_DOCUMENT_LOAD_FAILED'
]);

class ReminderService {
  constructor(reminderRepository, now = () => new Date(), workdayScheduleRepository = null) {
    this.reminderRepository = reminderRepository;
    this.now = now;
    this.workdayScheduleRepository = workdayScheduleRepository;
    this.workdays = null;
    this.workdayScheduleErrorCode = null;
    this.hasLoadedWorkdaySchedule = false;
  }

  async load(view, completedGrouping = 'date') {
    try {
      const taskDocuments = await this.reminderRepository.readAll();
      const documents = taskDocuments.documents.map(({ name, markdown }) => ({
        name,
        document: parseReminders(markdown)
      }));
      if (documents.some(({ document }) => hasWorkdayRepeatMarker(document))) {
        await this.loadWorkdaySchedule(false);
      }

      const reminderView = combineReminderViews(documents.map(({ name, document }) => (
        qualifyReminderView(
          getRemindersForView(document, view, formatLocalDate(this.now()), completedGrouping),
          name
        )
      )), view);
      if (view === 'completed' && completedGrouping === 'date') {
        sortCompletionDateGroups(reminderView.groups);
      }
      return {
        view: reminderView,
        error: taskDocuments.failedDocumentNames.length > 0
          ? { code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: taskDocuments.failedDocumentNames }
          : null
      };
    } catch (error) {
      console.error('Unable to load reminders.', error);
      return { view: createEmptyReminderView(), error: { code: 'REMINDER_LOAD_FAILED' } };
    }
  }

  async toggle(view, reference, completedGrouping = 'date') {
    let document;

    try {
      document = parseReminders(await this.reminderRepository.read(reference.taskDocumentName));
      const updatedMarkdown = hasRepeatMarker(document, reference) && !reference.expectedCompleted
        ? toggleRecurringReminder(document, reference, () => this.getWorkdaysForToggle())
        : toggleReminder(document, reference, formatLocalDate(this.now()));
      await this.reminderRepository.write(reference.taskDocumentName, updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle reminder.', error);
      const result = await this.load(view, completedGrouping);
      const mapped = resolveOperationErrorCode(error, 'REMINDER_TOGGLE_FAILED');
      return {
        view: result.view,
        error: {
          ...result.error,
          code: mapped.code,
          ...(mapped.causeCode ? { causeCode: mapped.causeCode } : {}),
          reference
        }
      };
    }

    return this.load(view, completedGrouping);
  }

  async listTaskDocuments() {
    return this.reminderRepository.list();
  }

  async reload(view, completedGrouping = 'date') {
    const errorCode = await this.loadWorkdaySchedule(true);
    const result = await this.load(view, completedGrouping);
    return errorCode
      ? { view: result.view, error: { ...result.error, code: errorCode } }
      : result;
  }

  async loadWorkdaySchedule(force) {
    if (!force && this.hasLoadedWorkdaySchedule) {
      return this.workdayScheduleErrorCode;
    }

    this.hasLoadedWorkdaySchedule = true;
    if (!this.workdayScheduleRepository) {
      this.workdays = null;
      this.workdayScheduleErrorCode = 'WORKDAY_SCHEDULE_INVALID';
      return this.workdayScheduleErrorCode;
    }

    try {
      this.workdays = validateChinaWorkdays(await this.workdayScheduleRepository.read());
      this.workdayScheduleErrorCode = null;
    } catch (error) {
      console.error('Unable to load China workday schedule.', error);
      this.workdays = null;
      this.workdayScheduleErrorCode = resolveOperationErrorCode(error, 'WORKDAY_SCHEDULE_INVALID').code;
    }

    return this.workdayScheduleErrorCode;
  }

  getWorkdaysForToggle() {
    if (this.workdayScheduleErrorCode) {
      throw createOperationError(this.workdayScheduleErrorCode);
    }

    return this.workdays;
  }
}

function resolveOperationErrorCode(error, fallbackCode) {
  const rawCode = typeof error?.code === 'string' ? error.code : null;
  if (rawCode && KNOWN_OPERATION_ERROR_CODES.has(rawCode)) {
    return { code: rawCode };
  }
  return rawCode ? { code: fallbackCode, causeCode: rawCode } : { code: fallbackCode };
}

function createOperationError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function combineReminderViews(reminderViews, view) {
  const groups = [];
  const groupsByTitle = new Map();
  const ungroupedItems = [];

  for (const reminderView of reminderViews) {
    ungroupedItems.push(...reminderView.ungroupedItems);
    for (const group of reminderView.groups) {
      if (view === 'upcoming') {
        groups.push(group);
        continue;
      }
      const combinedGroup = groupsByTitle.get(group.title) || { title: group.title, items: [] };
      if (!groupsByTitle.has(group.title)) {
        groupsByTitle.set(group.title, combinedGroup);
        groups.push(combinedGroup);
      }
      combinedGroup.items.push(...group.items);
    }
  }

  return { groups, ungroupedItems };
}

function sortCompletionDateGroups(groups) {
  groups.sort((left, right) => {
    if (left.title === 'No recorded date') {
      return 1;
    }
    if (right.title === 'No recorded date') {
      return -1;
    }
    return right.title.localeCompare(left.title);
  });
}

function qualifyReminderView(reminderView, taskDocumentName) {
  return {
    ungroupedItems: reminderView.ungroupedItems.map((item) => qualifyReminderItem(item, taskDocumentName)),
    groups: reminderView.groups.map((group) => ({
      ...group,
      items: group.items.map((item) => qualifyReminderItem(item, taskDocumentName))
    }))
  };
}

function qualifyReminderItem(item, taskDocumentName) {
  if (!item.reference) {
    return item;
  }

  return {
    ...item,
    reference: { ...item.reference, taskDocumentName }
  };
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEmptyReminderView() {
  return { groups: [], ungroupedItems: [] };
}

module.exports = { ReminderService };
