const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow } = require('electron');

app.whenReady().then(async () => {
  const argument = process.argv.find((value) => value.startsWith('--scenario='));
  const scenario = argument ? argument.slice('--scenario='.length) : 'normal';
  const htmlPath = path.join(__dirname, '..', 'src', 'renderer', 'index.html');
  const allowedBaseUrl = pathToFileURL(htmlPath).href;
  const window = new BrowserWindow({
    width: 360,
    height: 520,
    minWidth: 260,
    minHeight: 220,
    useContentSize: true,
    frame: false,
    transparent: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, targetUrl) => {
    const normalized = String(targetUrl || '').split('?')[0].split('#')[0];
    if (normalized !== allowedBaseUrl) {
      event.preventDefault();
    }
  });
  window.webContents.on('console-message', (details) => {
    if (details.level >= 3) {
      console.error(`Frontend preview: ${details.message}`);
    }
  });
  await window.loadFile(htmlPath, {
    query: { preview: scenario }
  });
}).catch((error) => {
  console.error('Unable to start frontend preview.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());
