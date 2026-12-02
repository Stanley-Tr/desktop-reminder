export function createTaskViewState({
  reminders,
  onSelectionChanged,
  onOperationErrorChanged,
  onRender,
  onRequestStateChanged = () => {},
  onRequestFailed = () => {}
}) {
  let currentView = 'active';
  let completedGrouping = 'date';
  let requestVersion = 0;
  let operationErrorReference = null;
  let pendingReads = 0;
  let pendingReloads = 0;

  function requestState() {
    onRequestStateChanged({ loading: pendingReads > 0, reloading: pendingReloads > 0 });
  }

  function notifyRequestFailure(version, error) {
    if (version === requestVersion) {
      onRequestFailed(error);
    }
  }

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
    pendingReads += 1;
    requestState();
    try {
      const reminderView = await reminders.load(currentView, completedGrouping);
      if (version === requestVersion) {
        render(reminderView);
      }
    } catch (error) {
      notifyRequestFailure(version, error);
      throw error;
    } finally {
      pendingReads -= 1;
      requestState();
    }
  }

  async function toggle(reference) {
    const version = ++requestVersion;
    pendingReads += 1;
    requestState();
    try {
      const reminderView = await reminders.toggle(currentView, reference, completedGrouping);
      if (version === requestVersion) {
        render(reminderView);
      } else {
        await load();
      }
    } catch (error) {
      notifyRequestFailure(version, error);
      throw error;
    } finally {
      pendingReads -= 1;
      requestState();
    }
  }

  async function reload() {
    const version = requestVersion;
    pendingReloads += 1;
    requestState();
    try {
      await reminders.reload(completedGrouping);
    } catch (error) {
      notifyRequestFailure(version, error);
      throw error;
    } finally {
      pendingReloads -= 1;
      requestState();
    }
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

  function showOperationError(payload, { reload = true } = {}) {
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
    return reload ? load() : Promise.resolve();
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
