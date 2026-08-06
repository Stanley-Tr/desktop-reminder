const {
  getRemindersForView,
  parseReminders,
  countUnfinishedSubtasks,
  toggleMainTask,
  toggleReminder
} = require('../domain/markdown-reminders');

class ReminderService {
  constructor(reminderRepository, now = () => new Date()) {
    this.reminderRepository = reminderRepository;
    this.now = now;
  }

  async load(view) {
    try {
      const document = parseReminders(await this.reminderRepository.read());
      return getRemindersForView(document, view, formatLocalDate(this.now()));
    } catch (error) {
      console.error('Unable to load reminders.', error);
      return createEmptyReminderView();
    }
  }

  async toggle(view, reference) {
    let document;

    try {
      document = parseReminders(await this.reminderRepository.read());
      const updatedMarkdown = toggleReminder(document, reference, formatLocalDate(this.now()));
      await this.reminderRepository.write(updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle reminder.', error);
      return this.load(view);
    }

    return this.load(view);
  }

  async toggleMainTask(view, reference, confirmed) {
    try {
      const document = parseReminders(await this.reminderRepository.read());
      const unfinishedSubtaskCount = countUnfinishedSubtasks(document, reference);
      if (!confirmed && !reference.expectedCompleted && unfinishedSubtaskCount >= 2) {
        return { confirmationRequired: true };
      }

      const updatedMarkdown = toggleMainTask(document, reference, formatLocalDate(this.now()));
      await this.reminderRepository.write(updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle main task.', error);
    }

    return this.load(view);
  }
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
