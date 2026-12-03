const { pathToFileURL } = require('node:url');
const { BrowserWindow, screen } = require('electron');
const { createDefaultBounds, resolveWindowBounds } = require('../domain/window-bounds');

const BOUNDS_SAVE_DEBOUNCE_MS = 300;

class WindowManager {
  constructor({
    htmlPath,
    preloadPath,
    settings,
    stateStore,
    shouldAllowClose,
    onCloseRequested,
    onRenderProcessGone = null,
    logger = console
  }) {
    this.htmlPath = htmlPath;
    this.preloadPath = preloadPath;
    this.settings = settings;
    this.stateStore = stateStore;
    this.shouldAllowClose = shouldAllowClose;
    this.onCloseRequested = onCloseRequested;
    this.onRenderProcessGone = onRenderProcessGone;
    this.logger = logger;
    this.window = null;
    this.saveBoundsTimer = null;
  }

  async create() {
    const bounds = await this.loadBounds();
    const allowedOriginUrl = pathToFileURL(this.htmlPath).href;

    this.window = new BrowserWindow({
      ...bounds,
      minWidth: this.settings.window.minimumWidth,
      minHeight: this.settings.window.minimumHeight,
      show: false,
      frame: false,
      transparent: true,
      resizable: true,
      skipTaskbar: true,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    this.window.setAlwaysOnTop(false);
    this.window.once('ready-to-show', () => this.window.show());
    this.window.on('moved', () => this.scheduleSaveBounds());
    this.window.on('resized', () => this.scheduleSaveBounds());
    this.window.on('close', (event) => {
      if (this.shouldAllowClose()) {
        return;
      }

      event.preventDefault();
      this.onCloseRequested();
    });
    this.window.on('closed', () => {
      this.clearScheduledSaveBounds();
      this.window = null;
    });
    this.window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.window.webContents.on('will-navigate', (event, targetUrl) => {
      if (!isAllowedRendererUrl(targetUrl, allowedOriginUrl)) {
        event.preventDefault();
      }
    });
    this.window.webContents.on('console-message', (details) => {
      if (details.level >= 3) {
        this.logger.error(`Renderer error at ${details.sourceId}:${details.lineNumber}: ${details.message}`);
      }
    });
    this.window.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl) => {
      this.logger.error(`Unable to load renderer at ${validatedUrl}: ${errorCode} ${errorDescription}`);
    });
    this.window.webContents.on('render-process-gone', (_event, details) => {
      this.logger.error('Renderer process exited unexpectedly.', details);
      this.onRenderProcessGone?.(details);
    });
    await this.window.loadFile(this.htmlPath);

    return this.window;
  }

  scheduleSaveBounds() {
    this.clearScheduledSaveBounds();
    this.saveBoundsTimer = setTimeout(() => {
      this.saveBoundsTimer = null;
      void this.saveBounds();
    }, BOUNDS_SAVE_DEBOUNCE_MS);
  }

  clearScheduledSaveBounds() {
    if (this.saveBoundsTimer) {
      clearTimeout(this.saveBoundsTimer);
      this.saveBoundsTimer = null;
    }
  }

  ensureVisible() {
    if (!this.window || this.window.isDestroyed()) {
      return;
    }

    if (this.window.isMinimized()) {
      this.window.restore();
    } else if (!this.window.isVisible()) {
      this.window.show();
    } else {
      this.window.focus();
    }
  }

  async saveBounds() {
    this.clearScheduledSaveBounds();
    if (!this.window || this.window.isDestroyed()) {
      return;
    }

    try {
      await this.stateStore.write({ window: this.window.getBounds() });
    } catch (error) {
      this.logger.error('Unable to save window state.', error);
    }
  }

  applySettings(settings) {
    this.settings = settings;
    this.window?.setMinimumSize(
      settings.window.minimumWidth,
      settings.window.minimumHeight
    );
  }

  async loadBounds() {
    const workArea = screen.getPrimaryDisplay().workArea;
    const allWorkAreas = typeof screen.getAllDisplays === 'function'
      ? screen.getAllDisplays().map((display) => display.workArea)
      : [workArea];
    const defaultBounds = createDefaultBounds(this.settings.window, workArea);

    try {
      const state = await this.stateStore.read();
      return resolveWindowBounds(state.window, this.settings.window, workArea, allWorkAreas);
    } catch (error) {
      this.logger.error('Unable to load window state.', error);
      return defaultBounds;
    }
  }
}

function isAllowedRendererUrl(targetUrl, allowedOriginUrl) {
  const normalized = String(targetUrl || '').split('?')[0].split('#')[0];
  return normalized === allowedOriginUrl;
}

module.exports = { WindowManager };
