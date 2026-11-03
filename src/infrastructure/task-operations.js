class TaskOperations {
  constructor({ reminderService, notifyChanged, notifyOperationError, refreshTaskDocumentMenu }) {
    this.reminderService = reminderService;
    this.notifyChanged = notifyChanged;
    this.notifyOperationError = notifyOperationError;
    this.refreshTaskDocumentMenu = refreshTaskDocumentMenu;
  }

  async load(view, completedGrouping = 'date') {
    const result = await this.reminderService.load(view, completedGrouping);
    return result.view;
  }

  async toggle(view, reference, completedGrouping = 'date') {
    const result = await this.reminderService.toggle(view, reference, completedGrouping);
    if (result.error) {
      this.notifyOperationError({ code: result.error.code, reference: result.error.reference });
    }
    return result.view;
  }

  async reload(view, completedGrouping = 'date') {
    const result = await this.reminderService.reload(view, completedGrouping);
    await this.refreshTaskDocumentMenu();
    if (result.error) {
      this.notifyOperationError({ code: result.error.code, documentNames: result.error.documentNames });
    } else {
      this.notifyChanged();
    }
    return result.view;
  }
}

module.exports = { TaskOperations };
