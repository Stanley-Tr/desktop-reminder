const { Menu, Tray } = require('electron');

class TrayManager {
  constructor({
    iconPath,
    onEditReminders,
    onChangeView,
    onReloadReminders,
    onReloadSettings,
    onExit
  }) {
    this.iconPath = iconPath;
    this.onEditReminders = onEditReminders;
    this.onChangeView = onChangeView;
    this.onReloadReminders = onReloadReminders;
    this.onReloadSettings = onReloadSettings;
    this.onExit = onExit;
    this.tray = null;
    this.view = 'active';
  }

  create() {
    this.tray = new Tray(this.iconPath);
    this.tray.setToolTip('Desktop Reminder');
    this.tray.setContextMenu(this.createMenu());
  }

  showWindowContextMenu(window) {
    this.createMenu().popup({ window });
  }

  destroy() {
    this.tray?.destroy();
    this.tray = null;
  }

  setView(view) {
    this.view = view;
    this.tray?.setContextMenu(this.createMenu());
  }

  createMenu() {
    return Menu.buildFromTemplate([
      {
        label: 'Edit reminders',
        click: this.onEditReminders
      },
      {
        label: 'View',
        submenu: [
          createViewMenuItem('Active', 'active', this.view, this.onChangeView),
          createViewMenuItem('All open', 'all-open', this.view, this.onChangeView),
          createViewMenuItem('Completed', 'completed', this.view, this.onChangeView)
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
