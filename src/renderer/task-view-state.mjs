export function createTaskViewState({
  reminders,
  onSelectionChanged,
  onOperationErrorChanged,
  onRender
}) {
  let currentView = 'active';
  let completedGrouping = 'date';
  let requestVersion = 0;
  let operationErrorReference = null;

  function selection() {
    return { view: currentView, completedGrouping };
  }

  function render(reminderView) {
    onRender(reminderView, {
      ...selection(),
      errorReference: operationErrorReference === null ? null : { ...operationErrorReference }
    });
  }

  async function load() {
    const version = ++requestVersion;
    const reminderView = await reminders.load(currentView, completedGrouping);
    if (version === requestVersion) {
      render(reminderView);
    }
  }

  async function toggle(reference) {
    const version = ++requestVersion;
    const reminderView = await reminders.toggle(currentView, reference, completedGrouping);
    if (version === requestVersion) {
      render(reminderView);
    } else {
      await load();
    }
  }

  async function reload() {
    await reminders.reload(completedGrouping);
  }

  function changeView(view) {
    currentView = view;
    onSelectionChanged(selection());
    return load();
  }

  function changeCompletedGrouping(grouping) {
    completedGrouping = grouping;
    onSelectionChanged(selection());
    return load();
  }

  function showOperationError(payload) {
    operationErrorReference = isReminderReference(payload?.reference) ? {
      taskDocumentName: payload.reference.taskDocumentName,
      lineNumber: payload.reference.lineNumber,
      expectedCompleted: payload.reference.expectedCompleted
    } : null;
    onOperationErrorChanged({
      code: typeof payload?.code === 'string' ? payload.code : 'OPERATION_FAILED',
      documentNames: Array.isArray(payload?.documentNames)
        ? payload.documentNames.filter((name) => typeof name === 'string')
        : []
    });
    return load();
  }

  function dismissOperationError() {
    operationErrorReference = null;
    onOperationErrorChanged(null);
  }

  function remindersChanged() {
    dismissOperationError();
    return load();
  }

  onSelectionChanged(selection());

  return {
    load,
    toggle,
    reload,
    changeView,
    changeCompletedGrouping,
    showOperationError,
    remindersChanged,
    dismissOperationError
  };
}

function isReminderReference(reference) {
  return typeof reference?.taskDocumentName === 'string'
    && Number.isInteger(reference.lineNumber)
    && reference.lineNumber > 0
    && typeof reference.expectedCompleted === 'boolean';
}
