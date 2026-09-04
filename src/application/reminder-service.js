const {
  getRemindersForView,
  hasRepeatMarker,
  hasWorkdayRepeatMarker,
  parseReminders,
  countUnfinishedSubtasks,
  toggleMainTask,
  toggleRecurringReminder,
  toggleReminder,
  validateChinaWorkdays
} = require('../domain/markdown-reminders');

class ReminderService {
  constructor(reminderRepository, now = () => new Date(), workdayScheduleRepository = null) {
    this.reminderRepository = reminderRepository;
    this.now = now;
    this.workdayScheduleRepository = workdayScheduleRepository;
    this.workdays = null;
    this.workdayScheduleErrorCode = null;
    this.hasLoadedWorkdaySchedule = false;
  }

  async load(view, completedGrouping = 'type') {
    try {
      const taskDocuments = await readTaskDocuments(this.reminderRepository);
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
      )));
      if (view === 'completed' && completedGrouping === 'date') {
        sortCompletionDateGroups(reminderView.groups);
      }
      return taskDocuments.failedDocumentNames.length > 0
        ? attachOperationError(reminderView, 'TASK_DOCUMENT_LOAD_FAILED', undefined, taskDocuments.failedDocumentNames)
        : reminderView;
    } catch (error) {
      console.error('Unable to load reminders.', error);
      return attachOperationError(createEmptyReminderView(), 'REMINDER_LOAD_FAILED');
    }
  }

  async toggle(view, reference, completedGrouping = 'type') {
    let document;

    try {
      document = parseReminders(await readTaskDocument(this.reminderRepository, reference));
      const updatedMarkdown = hasRepeatMarker(document, reference) && !reference.expectedCompleted
        ? toggleRecurringReminder(document, reference, this.getWorkdaysForToggle())
        : toggleReminder(document, reference, formatLocalDate(this.now()));
      await writeTaskDocument(this.reminderRepository, reference, updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle reminder.', error);
      return attachOperationError(
        await this.load(view, completedGrouping),
        error.code || 'REMINDER_TOGGLE_FAILED',
        reference
      );
    }

    return this.load(view, completedGrouping);
  }

  async toggleMainTask(view, reference, confirmed, completedGrouping = 'type') {
    try {
      const document = parseReminders(await readTaskDocument(this.reminderRepository, reference));
      if (hasRepeatMarker(document, reference)) {
        throw createOperationError('RECURRENCE_TASK_NOT_INDEPENDENT');
      }
      const unfinishedSubtaskCount = countUnfinishedSubtasks(document, reference);
      if (!confirmed && !reference.expectedCompleted && unfinishedSubtaskCount >= 2) {
        return { confirmationRequired: true };
      }

      const updatedMarkdown = toggleMainTask(document, reference, formatLocalDate(this.now()));
      await writeTaskDocument(this.reminderRepository, reference, updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle main task.', error);
      return attachOperationError(
        await this.load(view, completedGrouping),
        error.code || 'REMINDER_TOGGLE_FAILED',
        reference
      );
    }

    return this.load(view, completedGrouping);
  }

  async listTaskDocuments() {
    if (typeof this.reminderRepository.list !== 'function') {
      return [];
    }

    return this.reminderRepository.list();
  }

  async reload(view, completedGrouping = 'type') {
    const errorCode = await this.loadWorkdaySchedule(true);
    const reminderView = await this.load(view, completedGrouping);
    const operationErrorCode = errorCode || reminderView.operationErrorCode;
    return operationErrorCode
      ? attachOperationError(reminderView, operationErrorCode)
      : reminderView;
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
      this.workdayScheduleErrorCode = error.code || 'WORKDAY_SCHEDULE_INVALID';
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

function createOperationError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function attachOperationError(view, errorCode, reference, documentNames) {
  Object.defineProperty(view, 'operationErrorCode', {
    value: errorCode,
    enumerable: false,
    configurable: true
  });
  if (reference) {
    Object.defineProperty(view, 'operationErrorReference', {
      value: reference,
      enumerable: false,
      configurable: true
    });
  }
  if (documentNames) {
    Object.defineProperty(view, 'operationErrorDocumentNames', {
      value: documentNames,
      enumerable: false,
      configurable: true
    });
  }
  return view;
}

async function readTaskDocuments(reminderRepository) {
  if (typeof reminderRepository.readAll === 'function') {
    return reminderRepository.readAll();
  }

  return {
    documents: [{ name: null, markdown: await reminderRepository.read() }],
    failedDocumentNames: []
  };
}

async function readTaskDocument(reminderRepository, reference) {
  return reference.taskDocumentName
    ? reminderRepository.read(reference.taskDocumentName)
    : reminderRepository.read();
}

async function writeTaskDocument(reminderRepository, reference, markdown) {
  return reference.taskDocumentName
    ? reminderRepository.write(reference.taskDocumentName, markdown)
    : reminderRepository.write(markdown);
}

function combineReminderViews(reminderViews) {
  const groups = [];
  const groupsByTitle = new Map();
  const ungroupedItems = [];

  for (const reminderView of reminderViews) {
    ungroupedItems.push(...reminderView.ungroupedItems);
    for (const group of reminderView.groups) {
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
  if (!taskDocumentName) {
    return reminderView;
  }

  return {
    ungroupedItems: reminderView.ungroupedItems.map((item) => qualifyReminderItem(item, taskDocumentName)),
    groups: reminderView.groups.map((group) => ({
      ...group,
      items: group.items.map((item) => qualifyReminderItem(item, taskDocumentName))
    }))
  };
}

function qualifyReminderItem(item, taskDocumentName) {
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
