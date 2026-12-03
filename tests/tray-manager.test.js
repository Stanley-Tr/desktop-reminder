const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const Module = require('node:module');
const { mock, test } = require('node:test');

class FakeTray extends EventEmitter {
  constructor(iconPath) {
    super();
    this.iconPath = iconPath;
  }

  setToolTip(tooltip) {
    this.tooltip = tooltip;
  }

  setContextMenu(menu) {
    this.menu = menu;
  }

  destroy() {
    this.removeAllListeners();
  }
}

const originalLoad = Module._load;
const electronMock = mock.method(Module, '_load', function (specifier, ...args) {
  if (specifier === 'electron') {
    return { Tray: FakeTray, Menu: { buildFromTemplate: (template) => template } };
  }
  return originalLoad.call(this, specifier, ...args);
});
let TrayManager;
let WindowManager;
try {
  ({ TrayManager } = require('../src/infrastructure/tray-manager'));
  ({ WindowManager } = require('../src/infrastructure/window-manager'));
} finally {
  electronMock.mock.restore();
}

function createTrayManager(onShowWindow) {
  return new TrayManager({
    iconPath: 'tray-icon.png',
    onShowWindow,
    taskDocumentNames: ['work.md'],
    onEditTaskDocument: mock.fn(),
    onChangeView: mock.fn(),
    onReloadReminders: mock.fn(),
    onReloadSettings: mock.fn(),
    onExit: mock.fn()
  });
}

test('tray double-click invokes the show-window action exactly once', () => {
  const onShowWindow = mock.fn();
  const manager = createTrayManager(onShowWindow);
  manager.create();

  manager.tray.emit('double-click', {}, { x: 1, y: 2, width: 16, height: 16 });

  assert.equal(onShowWindow.mock.callCount(), 1);
});

test('tray single-click does nothing and retains its tooltip and menu', () => {
  const onShowWindow = mock.fn();
  const manager = createTrayManager(onShowWindow);
  manager.create();

  manager.tray.emit('click');
  manager.tray.emit('click');

  assert.equal(onShowWindow.mock.callCount(), 0);
  assert.equal(manager.tray.tooltip, 'Desktop Reminder');
  assert.deepEqual(manager.tray.menu.map((item) => item.label).filter(Boolean), [
    'Edit reminders', 'View', 'Reload reminders', 'Reload settings', 'Exit'
  ]);
  const editMenu = manager.tray.menu[0].submenu;
  editMenu[0].click();
  assert.deepEqual(manager.onEditTaskDocument.mock.calls[0].arguments, ['work.md']);
  manager.tray.menu.at(-1).click();
  assert.equal(manager.onExit.mock.callCount(), 1);
});

for (const [state, expectedAction] of [
  ['hidden', 'show'],
  ['minimized', 'restore'],
  ['visible', 'focus']
]) {
  test(`tray double-click uses the existing ${state} window`, () => {
    const windowManager = new WindowManager({});
    const window = {
      isDestroyed: () => false,
      isMinimized: () => state === 'minimized',
      isVisible: () => state !== 'hidden',
      show: mock.fn(),
      restore: mock.fn(),
      focus: mock.fn()
    };
    windowManager.window = window;
    const manager = createTrayManager(() => windowManager.ensureVisible());
    manager.create();
    manager.setView('upcoming');
    manager.setTaskDocumentNames(['updated.md']);

    manager.tray.emit('double-click');

    assert.equal(windowManager.window, window);
    assert.equal(manager.view, 'upcoming');
    assert.equal(manager.tray.menu[0].submenu[0].label, 'updated.md');
    for (const action of ['show', 'restore', 'focus']) {
      assert.equal(window[action].mock.callCount(), action === expectedAction ? 1 : 0);
    }
  });
}

test('tray create catches initialization errors and returns false without throwing', () => {
  const errors = [];
  const originalSetToolTip = FakeTray.prototype.setToolTip;
  FakeTray.prototype.setToolTip = () => {
    throw new Error('tray shell unavailable');
  };
  try {
    const manager = new TrayManager({
      iconPath: 'missing.ico',
      onShowWindow: mock.fn(),
      taskDocumentNames: ['work.md'],
      onEditTaskDocument: mock.fn(),
      onChangeView: mock.fn(),
      onReloadReminders: mock.fn(),
      onReloadSettings: mock.fn(),
      onExit: mock.fn(),
      logger: {
        error(message, error) {
          errors.push({ message, error });
        }
      }
    });

    assert.equal(manager.create(), false);
    assert.equal(manager.tray, null);
    assert.equal(errors.length, 1);
    assert.match(errors[0].error.message, /tray shell unavailable/);
  } finally {
    FakeTray.prototype.setToolTip = originalSetToolTip;
  }
});
