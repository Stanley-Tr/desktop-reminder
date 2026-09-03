const path = require('node:path');
const { app, globalShortcut, ipcMain } = require('electron');
const { ReminderService } = require('./application/reminder-service');
const { SettingsService } = require('./application/settings-service');
const { ExternalEditor } = require('./infrastructure/external-editor');
const { ChinaWorkdayScheduleRepository } = require('./infrastructure/china-workday-schedule-repository');
const { TaskDocumentRepository } = require('./infrastructure/task-document-repository');
const { JsonStore } = require('./infrastructure/json-store');
const { TrayManager } = require('./infrastructure/tray-manager');
const { WindowManager } = require('./infrastructure/window-manager');

const DEFAULT_SHOW_SHORTCUT = 'CommandOrControl+Alt+R';
const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  let isQuitting = false;
  let trayManager;
  let windowManager;
  let reminderService;
  let settingsService;
  let externalEditor;
  let currentView = 'active';
  let showShortcut;

  app.on('second-instance', () => windowManager?.ensureVisible());

  async function exitApplication() {
    if (isQuitting) {
      return;
    }

    isQuitting = true;
    await windowManager?.saveBounds();
    trayManager?.destroy();
    app.quit();
  }

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.desktopreminder.app');

    const dataDirectory = resolveDataDirectory();
    const taskDocumentsPath = path.join(dataDirectory, 'tasks');
    reminderService = new ReminderService(
      new TaskDocumentRepository(taskDocumentsPath),
      undefined,
      new ChinaWorkdayScheduleRepository(path.join(dataDirectory, 'china-workdays.json'))
    );
    settingsService = new SettingsService(
      new JsonStore(path.join(dataDirectory, 'settings.json'))
    );
    const stateStore = new JsonStore(path.join(dataDirectory, 'state.json'));
    const settings = await settingsService.load();
    externalEditor = new ExternalEditor({
      command: settings.editor.command,
      taskDocumentsPath
    });

    trayManager = new TrayManager({
      iconPath: path.join(__dirname, '..', 'assets', 'tray-icon.png'),
      onEditTaskDocument: openReminderEditor,
      taskDocumentNames: await getTaskDocumentNames(),
      onChangeView: changeView,
      onReloadReminders: reloadReminders,
      onReloadSettings: reloadSettings,
      onExit: exitApplication
    });
    trayManager.create();

    windowManager = new WindowManager({
      htmlPath: path.join(__dirname, 'renderer', 'index.html'),
      preloadPath: path.join(__dirname, 'preload.js'),
      settings,
      stateStore,
      shouldAllowClose: () => isQuitting,
      onCloseRequested: exitApplication
    });
    registerIpcHandlers();
    await windowManager.create();
    registerShowShortcut(settings.shortcut.show);
  }).catch((error) => {
    console.error('Unable to initialize Desktop Reminder.', error);
  });

  app.on('window-all-closed', exitApplication);
  app.on('before-quit', () => {
    isQuitting = true;
    if (showShortcut) {
      globalShortcut.unregister(showShortcut);
    }
    trayManager?.destroy();
  });

  function registerIpcHandlers() {
    ipcMain.handle('reminders:load', (_event, view, completedGrouping) => reminderService.load(
      validateView(view),
      validateCompletedGrouping(completedGrouping)
    ));
    ipcMain.handle('reminders:toggle', async (_event, view, reference, completedGrouping) => (
      sendReminderOperationResult(await reminderService.toggle(
        validateView(view),
        validateReminderReference(reference),
        validateCompletedGrouping(completedGrouping)
      ))
    ));
    ipcMain.handle('reminders:toggle-main-task', async (_event, view, reference, confirmed, completedGrouping) => {
      if (typeof confirmed !== 'boolean') {
        throw new TypeError('Main task confirmation must be a boolean.');
      }
      const result = await reminderService.toggleMainTask(
        validateView(view),
        validateReminderReference(reference),
        confirmed,
        validateCompletedGrouping(completedGrouping)
      );
      return result.confirmationRequired ? result : sendReminderOperationResult(result);
    });
    ipcMain.handle('reminders:change-view', (_event, view) => {
      changeView(view);
      return currentView;
    });
    ipcMain.handle('reminders:reload', (_event, completedGrouping) => (
      reloadReminders(validateCompletedGrouping(completedGrouping))
    ));
    ipcMain.handle('settings:reload', reloadSettings);
    ipcMain.handle('app:open-context-menu', () => {
      trayManager.showWindowContextMenu(windowManager.window);
    });
    ipcMain.handle('app:list-task-documents', () => reminderService.listTaskDocuments());
    ipcMain.handle('app:open-reminder-editor', (_event, taskDocumentName) => (
      openReminderEditor(validateTaskDocumentName(taskDocumentName))
    ));
    ipcMain.handle('app:exit', exitApplication);
  }

  async function openReminderEditor(taskDocumentName) {
    try {
      await externalEditor.open(taskDocumentName);
    } catch (error) {
      console.error('Unable to open the configured reminder editor.', error);
      sendOperationError({ code: 'REMINDER_EDITOR_OPEN_FAILED' });
    }
  }

  function changeView(view) {
    currentView = validateView(view);
    trayManager.setView(currentView);
    windowManager.window?.webContents.send('view:changed', currentView);
  }

  async function reloadReminders(completedGrouping = 'type') {
    const reminderView = await reminderService.reload(currentView, completedGrouping);
    trayManager.setTaskDocumentNames(await getTaskDocumentNames());
    if (reminderView.operationErrorCode) {
      sendOperationError({
        code: reminderView.operationErrorCode,
        documentNames: reminderView.operationErrorDocumentNames
      });
      return reminderView;
    }

    windowManager.window?.webContents.send('reminders:changed');
    return reminderView;
  }

  async function getTaskDocumentNames() {
    try {
      return await reminderService.listTaskDocuments();
    } catch (error) {
      console.error('Unable to list Task Documents.', error);
      return [];
    }
  }

  async function reloadSettings() {
    const settings = await settingsService.load();
    externalEditor.setCommand(settings.editor.command);
    windowManager.applySettings(settings);
    registerShowShortcut(settings.shortcut.show);
    windowManager.window?.webContents.send('settings:changed', settings);
    if (settings.operationErrorCode) {
      sendOperationError({ code: settings.operationErrorCode });
    }
    return settings;
  }

  function sendReminderOperationResult(reminderView) {
    if (reminderView.operationErrorCode) {
      sendOperationError({
        code: reminderView.operationErrorCode,
        reference: reminderView.operationErrorReference
      });
    }
    return reminderView;
  }

  function sendOperationError(operationError) {
    windowManager.window?.webContents.send('operation:error', operationError);
  }

  function registerShowShortcut(accelerator) {
    if (showShortcut) {
      globalShortcut.unregister(showShortcut);
      showShortcut = null;
    }

    if (tryRegisterShowShortcut(accelerator)) {
      return;
    }

    if (accelerator !== DEFAULT_SHOW_SHORTCUT) {
      console.error(`Unable to register configured show shortcut: ${accelerator}. Using default.`);
      tryRegisterShowShortcut(DEFAULT_SHOW_SHORTCUT);
    }
  }

  function tryRegisterShowShortcut(accelerator) {
    try {
      if (globalShortcut.register(accelerator, () => windowManager?.ensureVisible())) {
        showShortcut = accelerator;
        return true;
      }
    } catch (error) {
      console.error(`Unable to register show shortcut: ${accelerator}`, error);
      return false;
    }

    console.error(`Unable to register show shortcut: ${accelerator}`);
    return false;
  }
}

function resolveDataDirectory() {
  const configuredDirectory = process.env.DESKTOP_REMINDER_DATA_DIR;
  return configuredDirectory
    ? path.resolve(configuredDirectory)
    : path.join(__dirname, '..', 'data');
}

function validateView(view) {
  if (view !== 'active' && view !== 'all-open' && view !== 'completed') {
    throw new TypeError('Reminder view must be active, all-open, or completed.');
  }

  return view;
}

function validateCompletedGrouping(grouping) {
  if (grouping === undefined || grouping === 'type' || grouping === 'date') {
    return grouping || 'type';
  }

  throw new TypeError('Completed reminder grouping must be date or type.');
}

function validateTaskDocumentName(name) {
  if (typeof name !== 'string'
    || path.extname(name).toLowerCase() !== '.md'
    || path.basename(name) !== name) {
    throw new TypeError('Invalid Task Document name.');
  }

  return name;
}

function validateReminderReference(reference) {
  if (!reference
    || typeof reference.taskDocumentName !== 'string'
    || path.extname(reference.taskDocumentName).toLowerCase() !== '.md'
    || path.basename(reference.taskDocumentName) !== reference.taskDocumentName
    || !Number.isInteger(reference.lineNumber)
    || reference.lineNumber < 1
    || typeof reference.expectedCompleted !== 'boolean') {
    throw new TypeError('Invalid reminder reference.');
  }

  return {
    taskDocumentName: reference.taskDocumentName,
    lineNumber: reference.lineNumber,
    expectedCompleted: reference.expectedCompleted
  };
}
