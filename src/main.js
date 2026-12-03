const path = require('node:path');
const { app, globalShortcut, ipcMain } = require('electron');
const { ReminderService } = require('./application/reminder-service');
const { SettingsService } = require('./application/settings-service');
const { ExternalEditor } = require('./infrastructure/external-editor');
const { ExternalLinkOpener } = require('./infrastructure/external-link-opener');
const { isValidHttpUrl } = require('./shared/simple-markdown-links');
const { isValidTaskDocumentName, assertValidTaskDocumentName } = require('./shared/task-document-name');
const { ChinaWorkdayScheduleRepository } = require('./infrastructure/china-workday-schedule-repository');
const { TaskDocumentRepository } = require('./infrastructure/task-document-repository');
const { TaskOperations } = require('./infrastructure/task-operations');
const { JsonStore } = require('./infrastructure/json-store');
const { TrayManager } = require('./infrastructure/tray-manager');
const { WindowManager } = require('./infrastructure/window-manager');
const {
  resolveRuntimePaths,
  bootstrapPackagedDataDirectory
} = require('./infrastructure/runtime-paths');

const DEFAULT_SHOW_SHORTCUT = 'CommandOrControl+Alt+R';
const userDataDirectory = process.env.DESKTOP_REMINDER_USER_DATA_DIR;
if (userDataDirectory) {
  app.setPath('userData', path.resolve(userDataDirectory));
}
const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  let isQuitting = false;
  let hasFlushedBoundsOnQuit = false;
  let isFlushingQuit = false;
  let trayManager;
  let windowManager;
  let reminderService;
  let taskOperations;
  let settingsService;
  let currentSettings;
  let externalEditor;
  let externalLinkOpener;
  let currentView = 'active';
  let showShortcut;

  app.on('second-instance', () => windowManager?.ensureVisible());

  async function exitApplication() {
    if (isQuitting) {
      return;
    }

    isQuitting = true;
    await windowManager?.saveBounds();
    hasFlushedBoundsOnQuit = true;
    trayManager?.destroy();
    app.quit();
  }

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.desktopreminder.app');

    const { dataDirectory, trayIconPath, bundledDataDirectory } = resolveRuntimePaths({
      isPackaged: app.isPackaged,
      env: process.env,
      appRoot: path.join(__dirname, '..'),
      execPath: process.execPath,
      resourcesPath: process.resourcesPath
    });
    await bootstrapPackagedDataDirectory({
      isPackaged: app.isPackaged,
      dataDirectory,
      bundledDataDirectory
    });
    const taskDocumentsPath = path.join(dataDirectory, 'tasks');
    reminderService = new ReminderService(
      new TaskDocumentRepository(taskDocumentsPath),
      undefined,
      new ChinaWorkdayScheduleRepository(path.join(dataDirectory, 'china-workdays.json'))
    );
    taskOperations = new TaskOperations({
      reminderService,
      notifyChanged: () => windowManager.window?.webContents.send('reminders:changed'),
      notifyOperationError: sendOperationError,
      refreshTaskDocumentMenu: async () => trayManager.setTaskDocumentNames(await getTaskDocumentNames())
    });
    settingsService = new SettingsService(
      new JsonStore(path.join(dataDirectory, 'settings.json'))
    );
    const stateStore = new JsonStore(path.join(dataDirectory, 'state.json'));
    currentSettings = await settingsService.load();
    externalEditor = new ExternalEditor({
      command: currentSettings.editor.command,
      taskDocumentsPath
    });
    externalLinkOpener = new ExternalLinkOpener({ command: currentSettings.browser.command });

    trayManager = new TrayManager({
      iconPath: trayIconPath,
      onShowWindow: () => windowManager?.ensureVisible(),
      onEditTaskDocument: openReminderEditor,
      taskDocumentNames: await getTaskDocumentNames(),
      onChangeView: changeView,
      onReloadReminders: () => reloadReminders(),
      onReloadSettings: reloadSettings,
      onExit: exitApplication
    });
    trayManager.create();

    windowManager = new WindowManager({
      htmlPath: path.join(__dirname, 'renderer', 'index.html'),
      preloadPath: path.join(__dirname, 'preload.js'),
      settings: currentSettings,
      stateStore,
      shouldAllowClose: () => isQuitting,
      onCloseRequested: exitApplication
    });
    registerIpcHandlers();
    await windowManager.create();
    registerShowShortcut(currentSettings.shortcut.show);
  }).catch((error) => {
    console.error('Unable to initialize Desktop Reminder.', error);
  });

  app.on('window-all-closed', exitApplication);
  app.on('before-quit', (event) => {
    if (!hasFlushedBoundsOnQuit && windowManager?.window && !windowManager.window.isDestroyed()) {
      event.preventDefault();
      if (isFlushingQuit) {
        return;
      }
      isFlushingQuit = true;
      isQuitting = true;
      Promise.resolve(windowManager.saveBounds()).finally(() => {
        hasFlushedBoundsOnQuit = true;
        if (showShortcut) {
          globalShortcut.unregister(showShortcut);
          showShortcut = null;
        }
        trayManager?.destroy();
        app.quit();
      });
      return;
    }

    isQuitting = true;
    if (showShortcut) {
      globalShortcut.unregister(showShortcut);
      showShortcut = null;
    }
    trayManager?.destroy();
  });

  function registerIpcHandlers() {
    ipcMain.handle('reminders:load', (_event, view, completedGrouping) => taskOperations.load(
      validateView(view),
      validateCompletedGrouping(completedGrouping)
    ));
    ipcMain.handle('reminders:toggle', (_event, view, reference, completedGrouping) => (
      taskOperations.toggle(
        validateView(view),
        validateReminderReference(reference),
        validateCompletedGrouping(completedGrouping)
      )
    ));
    ipcMain.handle('reminders:change-view', (_event, view) => {
      changeView(view);
      return currentView;
    });
    ipcMain.handle('reminders:reload', (_event, completedGrouping) => (
      reloadReminders(validateCompletedGrouping(completedGrouping))
    ));
    ipcMain.handle('settings:get', getSettings);
    ipcMain.handle('settings:reload', reloadSettings);
    ipcMain.handle('app:open-context-menu', () => {
      trayManager.showWindowContextMenu(windowManager.window);
    });
    ipcMain.handle('app:list-task-documents', () => reminderService.listTaskDocuments());
    ipcMain.handle('app:open-reminder-editor', (_event, taskDocumentName) => (
      openReminderEditor(validateTaskDocumentName(taskDocumentName))
    ));
    ipcMain.handle('app:check-external-link-availability', async () => {
      try {
        await externalLinkOpener.checkAvailability();
        return true;
      } catch (error) {
        console.error('Configured link browser is unavailable.', error);
        return false;
      }
    });
    ipcMain.handle('app:open-external-link', (_event, url) => openExternalLink(validateExternalUrl(url)));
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

  async function openExternalLink(url) {
    try {
      await externalLinkOpener.open(url);
    } catch (error) {
      console.error('Unable to open external link in the configured browser.', error);
      sendOperationError({ code: 'EXTERNAL_LINK_OPEN_FAILED' });
    }
  }

  function changeView(view) {
    currentView = validateView(view);
    trayManager.setView(currentView);
    windowManager.window?.webContents.send('view:changed', currentView);
  }

  async function reloadReminders(completedGrouping = 'date') {
    return taskOperations.reload(currentView, completedGrouping);
  }

  async function getTaskDocumentNames() {
    try {
      return await reminderService.listTaskDocuments();
    } catch (error) {
      console.error('Unable to list Task Documents.', error);
      return [];
    }
  }

  async function getSettings() {
    if (!currentSettings) {
      currentSettings = await settingsService.load();
    }
    if (currentSettings.operationErrorCode) {
      sendOperationError({ code: currentSettings.operationErrorCode });
    }
    return currentSettings;
  }

  async function reloadSettings() {
    currentSettings = await settingsService.load();
    externalEditor.setCommand(currentSettings.editor.command);
    externalLinkOpener.setCommand(currentSettings.browser.command);
    windowManager.applySettings(currentSettings);
    registerShowShortcut(currentSettings.shortcut.show);
    windowManager.window?.webContents.send('settings:changed', currentSettings);
    if (currentSettings.operationErrorCode) {
      sendOperationError({ code: currentSettings.operationErrorCode });
    }
    return currentSettings;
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

function validateView(view) {
  if (!['active', 'completed', 'upcoming', 'inbox'].includes(view)) {
    throw new TypeError('Reminder view must be active, completed, upcoming, or inbox.');
  }

  return view;
}

function validateCompletedGrouping(grouping) {
  if (grouping === undefined || grouping === 'type' || grouping === 'date') {
    return grouping || 'date';
  }

  throw new TypeError('Completed reminder grouping must be date or type.');
}

function validateTaskDocumentName(name) {
  return assertValidTaskDocumentName(name, 'Invalid Task Document name.');
}

function validateExternalUrl(url) {
  if (!isValidHttpUrl(url)) {
    throw new TypeError('External link must be an absolute HTTP or HTTPS URL.');
  }
  return url;
}

function validateReminderReference(reference) {
  if (!reference
    || !isValidTaskDocumentName(reference.taskDocumentName)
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
