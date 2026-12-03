const { Menu, Tray } = require('electron');

class TrayManager {
  constructor({
    iconPath,
    onShowWindow,
    onEditTaskDocument,
    taskDocumentNames,
    onChangeView,
    onReloadReminders,
    onReloadSettings,
    onExit,
    logger = console
  }) {
    this.iconPath = iconPath;
    this.onShowWindow = onShowWindow;
    this.onEditTaskDocument = onEditTaskDocument;
    this.taskDocumentNames = taskDocumentNames;
    this.onChangeView = onChangeView;
    this.onReloadReminders = onReloadReminders;
    this.onReloadSettings = onReloadSettings;
    this.onExit = onExit;
    this.logger = logger;
    this.tray = null;
    this.view = 'active';
  }

  create() {
    try {
      this.tray = new Tray(this.iconPath);
      this.tray.setToolTip('Desktop Reminder');
      this.tray.on('double-click', this.onShowWindow);
      this.tray.setContextMenu(this.createMenu());
      return true;
    } catch (error) {
      this.tray = null;
      this.logger.error('Unable to initialize system tray icon.', error);
      return false;
    }
  }

  showWindowContextMenu(window) {
    this.createMenu().popup({ window });
  }

  destroy() {
    this.tray?.destroy();
    this.tray = null;
  }

  setTaskDocumentNames(taskDocumentNames) {
    this.taskDocumentNames = taskDocumentNames;
    this.tray?.setContextMenu(this.createMenu());
  }

  setView(view) {
    this.view = view;
    this.tray?.setContextMenu(this.createMenu());
  }

  createMenu() {
    return Menu.buildFromTemplate([
      {
        label: 'Edit reminders',
        submenu: this.taskDocumentNames.map((name) => ({
          label: name,
          click: () => this.onEditTaskDocument(name)
        }))
      },
      {
        label: 'View',
        submenu: [
          createViewMenuItem('Active', 'active', this.view, this.onChangeView),
          createViewMenuItem('Completed', 'completed', this.view, this.onChangeView),
          createViewMenuItem('Upcoming', 'upcoming', this.view, this.onChangeView),
          createViewMenuItem('Inbox', 'inbox', this.view, this.onChangeView)
        ]
      },
      {
        label: 'Reload reminders',
        click: this.onReloadReminders
      },
      {
        label: 'Reload settings',
        click: this.onReloadSettings
      },
      { type: 'separator' },
      {
        label: 'Exit',
        click: this.onExit
      }
    ]);
  }
}

function createViewMenuItem(label, view, currentView, onChangeView) {
  return {
    label,
    type: 'checkbox',
    checked: view === currentView,
    click: () => onChangeView(view)
  };
}

module.exports = { TrayManager };
