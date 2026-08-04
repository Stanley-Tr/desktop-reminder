const {
  getRemindersForView,
  parseReminders,
  toggleReminder
} = require('../domain/markdown-reminders');

class ReminderService {
  constructor(reminderRepository) {
    this.reminderRepository = reminderRepository;
  }

  async load(view) {
    try {
      const document = parseReminders(await this.reminderRepository.read());
      return getRemindersForView(document, view);
    } catch (error) {
      console.error('Unable to load reminders.', error);
      return createEmptyReminderView();
    }
  }

  async toggle(view, reference) {
    let document;

    try {
      document = parseReminders(await this.reminderRepository.read());
      const updatedMarkdown = toggleReminder(document, reference);
      await this.reminderRepository.write(updatedMarkdown);
    } catch (error) {
      console.error('Unable to toggle reminder.', error);
      return this.load(view);
    }

    return this.load(view);
  }
}

function createEmptyReminderView() {
  return { groups: [], ungroupedItems: [] };
}

module.exports = { ReminderService };
