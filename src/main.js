const fsSync = require('node:fs');
const path = require('node:path');
const { app, dialog, globalShortcut, ipcMain } = require('electron');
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
const { createPortableLogger } = require('./infrastructure/portable-logger');
const { TrayManager } = require('./infrastructure/tray-manager');
const { WindowManager } = require('./infrastructure/window-manager');
const {
  resolveRuntimePaths,
  verifyDirectoryWritableSync,
  bootstrapPackagedDataDirectory
} = require('./infrastructure/runtime-paths');

const DEFAULT_SHOW_SHORTCUT = 'CommandOrControl+Alt+R';
const MAX_RENDERER_CRASH_RELOADS = 1;

const runtimePaths = resolveRuntimePaths({
  isPackaged: app.isPackaged,
  env: process.env,
  argv: process.argv,
  appRoot: path.join(__dirname, '..'),
  execPath: process.execPath,
  resourcesPath: process.resourcesPath
});

const logger = createPortableLogger({ logFilePath: runtimePaths.logFilePath });

function showFatalErrorAndExit(title, detail, error) {
  logger.error(title, error || detail);
  if (app.isPackaged && process.env.DESKTOP_REMINDER_NO_ERROR_DIALOG !== '1') {
    const logHint = runtimePaths.logFilePath
      ? `\n\nDiagnostic log:\n${runtimePaths.logFilePath}`
      : '';
    dialog.showErrorBox('Desktop Reminder', `${title}\n\n${detail}${logHint}`);
  }
  app.exit(1);
}

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception in main process.', error);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection in main process.', reason);
});

let canProceed = true;
if (app.isPackaged) {
  const writability = verifyDirectoryWritableSync(runtimePaths.dataDirectory);
  if (!writability.writable) {
    canProceed = false;
    showFatalErrorAndExit(
      'Unable to write to the portable data directory.',
      `Directory is not writable:\n${runtimePaths.dataDirectory}\n\nMove the folder to a writable location or pass --data-dir=<writable-path> / DESKTOP_REMINDER_DATA_DIR.`,
      writability.error
    );
  }
}

if (canProceed) {
  if (runtimePaths.userDataDirectory) {
    fsSync.mkdirSync(runtimePaths.userDataDirectory, { recursive: true });
    app.setPath('userData', runtimePaths.userDataDirectory);
  }
  if (runtimePaths.sessionDataDirectory) {
    fsSync.mkdirSync(runtimePaths.sessionDataDirectory, { recursive: true });
    app.setPath('sessionData', runtimePaths.sessionDataDirectory);
  }
  if (runtimePaths.crashDumpsDirectory) {
    fsSync.mkdirSync(runtimePaths.crashDumpsDirectory, { recursive: true });
    app.setPath('crashDumps', runtimePaths.crashDumpsDirectory);
  }
  if (runtimePaths.logFilePath) {
    const logDir = path.dirname(runtimePaths.logFilePath);
    fsSync.mkdirSync(logDir, { recursive: true });
    app.setPath('logs', logDir);
  }

  const hasSingleInstanceLock = app.requestSingleInstanceLock();

  if (!hasSingleInstanceLock) {
    app.quit();
  } else {
    let isQuitting = false;
    let hasFlushedBoundsOnQuit = false;
    let isFlushingQuit = false;
    let rendererCrashReloadCount = 0;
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
      logger.info('Starting Desktop Reminder.', {
        version: app.getVersion(),
        isPackaged: app.isPackaged,
        dataDirectory: runtimePaths.dataDirectory
      });

      const { dataDirectory, trayIconPath, bundledDataDirectory, baseDirectory } = runtimePaths;
      await bootstrapPackagedDataDirectory({
        isPackaged: app.isPackaged,
        dataDirectory,
        bundledDataDirectory
      });
      const taskDocumentsPath = path.join(dataDirectory, 'tasks');
      reminderService = new ReminderService(
        new TaskDocumentRepository(taskDocumentsPath),
        undefined,
        new ChinaWorkdayScheduleRepository(
          path.join(dataDirectory, 'china-workdays.json'),
          { fallbackFilePath: path.join(bundledDataDirectory, 'china-workdays.json') }
        )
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
        taskDocumentsPath,
        baseDirectory
      });
      externalLinkOpener = new ExternalLinkOpener({
        command: currentSettings.browser.command,
        baseDirectory
      });

      trayManager = new TrayManager({
        iconPath: trayIconPath,
        onShowWindow: () => windowManager?.ensureVisible(),
        onEditTaskDocument: openReminderEditor,
        taskDocumentNames: await getTaskDocumentNames(),
        onChangeView: changeView,
        onReloadReminders: () => reloadReminders(),
        onReloadSettings: reloadSettings,
        onExit: exitApplication,
        logger
      });
      trayManager.create();

      windowManager = new WindowManager({
        htmlPath: path.join(__dirname, 'renderer', 'index.html'),
        preloadPath: path.join(__dirname, 'preload.js'),
        settings: currentSettings,
        stateStore,
        shouldAllowClose: () => isQuitting,
        onCloseRequested: exitApplication,
        onRenderProcessGone: handleRenderProcessGone,
        logger
      });
      registerIpcHandlers();
      await windowManager.create();
      registerShowShortcut(currentSettings.shortcut.show);
      logger.info('Desktop Reminder window ready.');
    }).catch((error) => {
      showFatalErrorAndExit(
        'Unable to initialize Desktop Reminder.',
        error instanceof Error ? error.message : String(error),
        error
      );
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

    function handleRenderProcessGone(details) {
      if (isQuitting) {
        return;
      }
      if (rendererCrashReloadCount < MAX_RENDERER_CRASH_RELOADS
        && windowManager?.window
        && !windowManager.window.isDestroyed()) {
        rendererCrashReloadCount += 1;
        logger.warn('Attempting renderer recovery reload.', details);
        void windowManager.window.loadFile(windowManager.htmlPath).catch((error) => {
          showFatalErrorAndExit('Unable to recover Desktop Reminder window.', error.message, error);
        });
        return;
      }
      showFatalErrorAndExit(
        'Desktop Reminder renderer stopped unexpectedly.',
        `Reason: ${details?.reason || 'unknown'}`
      );
    }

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
          logger.error('Configured link browser is unavailable.', error);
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
        logger.error('Unable to open the configured reminder editor.', error);
        sendOperationError({ code: 'REMINDER_EDITOR_OPEN_FAILED' });
      }
    }

    async function openExternalLink(url) {
      try {
        await externalLinkOpener.open(url);
      } catch (error) {
        logger.error('Unable to open external link in the configured browser.', error);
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
        logger.error('Unable to list Task Documents.', error);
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
        logger.error(`Unable to register configured show shortcut: ${accelerator}. Using default.`);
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
        logger.error(`Unable to register show shortcut: ${accelerator}`, error);
        return false;
      }

      logger.error(`Unable to register show shortcut: ${accelerator}`);
      return false;
    }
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
