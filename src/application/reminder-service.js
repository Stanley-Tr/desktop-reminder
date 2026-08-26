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
      const document = parseReminders(await this.reminderRepository.read());
      if (hasWorkdayRepeatMarker(document)) {
        await this.loadWorkdaySchedule(false);
      }
      return getRemindersForView(document, view, formatLocalDate(this.now()), completedGrouping);
    } catch (error) {
      console.error('Unable to load reminders.', error);
      return attachOperationError(createEmptyReminderView(), 'REMINDER_LOAD_FAILED');
    }
  }

  async toggle(view, reference, completedGrouping = 'type') {
    let document;

    try {
      document = parseReminders(await this.reminderRepository.read());
      const updatedMarkdown = hasRepeatMarker(document, reference) && !reference.expectedCompleted
        ? toggleRecurringReminder(document, reference, this.getWorkdaysForToggle())
        : toggleReminder(document, reference, formatLocalDate(this.now()));
      await this.reminderRepository.write(updatedMarkdown);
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
      const document = parseReminders(await this.reminderRepository.read());
      if (hasRepeatMarker(document, reference)) {
        throw createOperationError('RECURRENCE_TASK_NOT_INDEPENDENT');
      }
      const unfinishedSubtaskCount = countUnfinishedSubtasks(document, reference);
      if (!confirmed && !reference.expectedCompleted && unfinishedSubtaskCount >= 2) {
        return { confirmationRequired: true };
      }

      const updatedMarkdown = toggleMainTask(document, reference, formatLocalDate(this.now()));
      await this.reminderRepository.write(updatedMarkdown);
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

function attachOperationError(view, errorCode, reference) {
  Object.defineProperty(view, 'operationErrorCode', {
    value: errorCode,
    enumerable: false
  });
  if (reference) {
    Object.defineProperty(view, 'operationErrorReference', {
      value: reference,
      enumerable: false
    });
  }
  return view;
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
