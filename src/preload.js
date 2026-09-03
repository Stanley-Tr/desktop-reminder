const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopReminder', {
  reminders: {
    load: (view, completedGrouping) => ipcRenderer.invoke('reminders:load', view, completedGrouping),
    reload: (completedGrouping) => ipcRenderer.invoke('reminders:reload', completedGrouping),
    toggle: (view, reference, completedGrouping) => (
      ipcRenderer.invoke('reminders:toggle', view, reference, completedGrouping)
    ),
    toggleMainTask: (view, reference, confirmed, completedGrouping) => (
      ipcRenderer.invoke('reminders:toggle-main-task', view, reference, confirmed, completedGrouping)
    ),
    changeView: (view) => ipcRenderer.invoke('reminders:change-view', view)
  },
  settings: {
    reload: () => ipcRenderer.invoke('settings:reload')
  },
  app: {
    openContextMenu: () => ipcRenderer.invoke('app:open-context-menu'),
    listTaskDocuments: () => ipcRenderer.invoke('app:list-task-documents'),
    openReminderEditor: (taskDocumentName) => ipcRenderer.invoke('app:open-reminder-editor', taskDocumentName),
    exit: () => ipcRenderer.invoke('app:exit')
  },
  events: {
    onRemindersChanged: (callback) => subscribe('reminders:changed', callback),
    onSettingsChanged: (callback) => subscribe('settings:changed', callback),
    onViewChanged: (callback) => subscribe('view:changed', callback),
    onOperationError: (callback) => subscribe('operation:error', callback)
  }
});

function subscribe(channel, callback) {
  if (typeof callback !== 'function') {
    throw new TypeError('Event callback must be a function.');
  }

  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}
