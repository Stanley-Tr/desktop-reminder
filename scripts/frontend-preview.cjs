const path = require('node:path');
const { app, BrowserWindow } = require('electron');

app.whenReady().then(async () => {
  const argument = process.argv.find((value) => value.startsWith('--scenario='));
  const scenario = argument ? argument.slice('--scenario='.length) : 'normal';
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
  window.webContents.on('console-message', (details) => {
    if (details.level >= 3) {
      console.error(`Frontend preview: ${details.message}`);
    }
  });
  await window.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'), {
    query: { preview: scenario }
  });
}).catch((error) => {
  console.error('Unable to start frontend preview.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());
