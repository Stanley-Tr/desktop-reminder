const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron: electron, expect, test } = require('@playwright/test');

const projectDirectory = path.resolve(__dirname, '..', '..');
let application;
let directory;
let window;
let configuration;

test.beforeEach(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-ordering-'));
  const preloadPath = path.join(directory, 'observed-preload.js');
  const productionPreload = await fs.readFile(path.join(projectDirectory, 'src', 'preload.js'), 'utf8');
  await fs.writeFile(preloadPath, `
const observedIpcRenderer = require('electron').ipcRenderer;
const originalObservedInvoke = observedIpcRenderer.invoke.bind(observedIpcRenderer);
observedIpcRenderer.invoke = async (channel, ...args) => {
  try {
    return await originalObservedInvoke(channel, ...args);
  } finally {
    window.postMessage({ type: 'task-operation-reply', channel }, '*');
  }
};
${productionPreload}`);
  configuration = {
    htmlPath: path.join(projectDirectory, 'src', 'renderer', 'index.html'),
    preloadPath,
    settingsPath: path.join(projectDirectory, 'src', 'domain', 'settings.js'),
    initialView: taskView('First')
  };
  await launchHarness();
});

async function launchHarness({ holdInitialLoads = false } = {}) {
  const entryPath = path.join(directory, 'main.cjs');
  await fs.writeFile(entryPath, createTestApplication({ ...configuration, holdInitialLoads }));
  application = await electron.launch({ executablePath: require('electron'), args: [entryPath] });
  window = await application.firstWindow();
  await expect(window.locator('#view-toggle')).toBeVisible();
  if (!holdInitialLoads) {
    await expect(window.getByLabel('Toggle First')).toBeVisible();
  }
  await window.evaluate(() => {
    globalThis.taskOperationReplies = [];
    window.addEventListener('message', (event) => {
      if (event.data?.type === 'task-operation-reply') {
        globalThis.taskOperationReplies.push(event.data.channel);
      }
    });
  });
}

test.afterEach(async () => {
  await application?.close();
  application = null;
  if (directory) {
    await fs.rm(directory, { recursive: true, force: true });
    directory = null;
  }
});

for (const order of ['event-first', 'invoke-first']) {
  test(`Task error ${order} restores disk view and validated Target through real preload`, async () => {
    await window.getByLabel('Toggle First').click();
    await waitForRequest('toggle');
    await setView('active', taskView('Disk task'));

    if (order === 'event-first') {
      await setView('active', taskView('Error recovery'));
      await sendError();
      await expect(window.getByLabel('Toggle Error recovery')).toBeVisible();
      await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });
      await resolveRequest('toggle', taskView('Returned task'));
      await resolveRequest('load', taskView('Disk task'));
    } else {
      await resolveRequest('toggle', taskView('Returned task'));
      await expect(window.getByLabel('Toggle Returned task')).toBeVisible();
      await sendError();
    }

    await expect(window.getByLabel('Toggle Disk task')).toBeVisible();
    await expect(window.getByLabel('Toggle Returned task')).toHaveCount(0);
    await expect(window.locator('.operation-error-target')).toHaveText('Disk task');
    await expect(window.locator('#operation-error-message')).toContainText('REMINDER_TOGGLE_FAILED');
    await expect(window.getByLabel('Toggle Disk task')).not.toBeChecked();
  });

  test(`Reload ${order} clears errors and never applies ignored invoke view`, async () => {
    await sendError();
    await expect(window.locator('#operation-error')).toBeVisible();
    await window.locator('#more-actions').click();
    await window.locator('#more-menu').getByRole('menuitem', { name: 'Reload reminders' }).click();
    await waitForRequest('reload');
    await setView('active', taskView('Reloaded task'));

    if (order === 'event-first') {
      await sendChanged();
      await expect(window.getByLabel('Toggle Reloaded task')).toBeVisible();
      await resolveRequest('reload', taskView('Ignored invoke'));
    } else {
      await resolveRequest('reload', taskView('Ignored invoke'));
      await expect(window.getByLabel('Toggle First')).toBeVisible();
      await expect(window.locator('#operation-error')).toBeVisible();
      await sendChanged();
    }

    await expect(window.getByLabel('Toggle Reloaded task')).toBeVisible();
    await expect(window.getByLabel('Toggle Ignored invoke')).toHaveCount(0);
    await expect(window.locator('#operation-error')).toBeHidden();
    await expect(window.locator('.operation-error-target')).toHaveCount(0);
  });
}

test('outdated toggle and load results do not overwrite a changed view and Completed grouping', async () => {
  await window.getByLabel('Toggle First').click();
  await waitForRequest('toggle');
  await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });
  await window.locator('#view-toggle').click();
  await window.locator('#view-menu').getByRole('menuitem', { name: 'Completed' }).click();
  await waitForRequest('load', { view: 'completed', completedGrouping: 'date' });
  await window.locator('#completed-grouping-toggle').click();
  await window.locator('#completed-grouping-menu').getByRole('menuitem', { name: 'By type' }).click();
  const typeRequest = { view: 'completed', completedGrouping: 'type' };
  await resolveRequest('load', taskView('Current type', true), typeRequest);
  await expect(window.getByLabel('Toggle Current type')).toBeVisible();

  await resolveRequest('toggle', taskView('Old active'));
  await resolveRequest('load', taskView('Actual type', true), typeRequest);
  await expect(window.getByLabel('Toggle Actual type')).toBeVisible();
  await resolveRequest('load', taskView('Outdated date', true), {
    view: 'completed', completedGrouping: 'date'
  });

  await expect(window.locator('#view-toggle')).toHaveText('Completed');
  await expect(window.locator('#completed-grouping-toggle')).toHaveText('By type');
  await expect(window.getByLabel('Toggle Actual type')).toBeVisible();
  await expect(window.getByLabel('Toggle Old active')).toHaveCount(0);
  await expect(window.getByLabel('Toggle Outdated date')).toHaveCount(0);
});

test('obsolete rejected load cannot freeze a newer confirmed view through real preload', async () => {
  await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });
  await sendViewChanged('upcoming');
  await waitForRequest('load', { view: 'upcoming' });
  await sendViewChanged('inbox');
  await resolveRequest('load', taskView('Confirmed Inbox'), { view: 'inbox' });
  await expect(window.getByLabel('Toggle Confirmed Inbox')).toBeVisible();
  const diagnostic = window.waitForEvent('console', (message) => (
    message.type() === 'error' && message.text().includes('Obsolete Upcoming read failed')
  ));

  await rejectRequest('load', 'Obsolete Upcoming read failed', { view: 'upcoming' });
  await diagnostic;

  assert.equal(await window.locator('#content').evaluate((element) => element.inert), false);
  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('#request-status')).toBeHidden();
  await expect(window.locator('#view-toggle')).toHaveText('Inbox');
  await expect(window.getByLabel('Toggle Confirmed Inbox')).toBeEnabled();
});

test('obsolete rejected initial load cannot display a startup failure after a newer view succeeds', async () => {
  await application.close();
  await launchHarness({ holdInitialLoads: true });
  await waitForRequest('load', { view: 'active' });
  await sendViewChanged('inbox');
  await resolveRequest('load', taskView('Confirmed after startup'), { view: 'inbox' });
  const diagnostic = window.waitForEvent('console', (message) => (
    message.type() === 'error' && message.text().includes('Obsolete initial read failed')
  ));

  await rejectRequest('load', 'Obsolete initial read failed', { view: 'active' });
  await diagnostic;

  assert.equal(await window.locator('#content').evaluate((element) => element.inert), false);
  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('#request-status')).toBeHidden();
  await expect(window.getByLabel('Toggle Confirmed after startup')).toBeEnabled();
});

test('current rejected load remains visible and prevents acting on unconfirmed content', async () => {
  await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });
  await sendViewChanged('upcoming');
  await rejectRequest('load', 'Current read failed', { view: 'upcoming' });

  assert.equal(await window.locator('#content').evaluate((element) => element.inert), true);
  await expect(window.locator('#operation-error-message')).toContainText('FRONTEND_REQUEST_FAILED');
  await expect(window.locator('#request-status')).toContainText('未确认');
});

for (const kind of ['toggle', 'reload']) {
  test(`obsolete rejected ${kind} cannot freeze a newer confirmed view`, async () => {
    if (kind === 'toggle') {
      await window.getByLabel('Toggle First').click();
    } else {
      await window.locator('#more-actions').click();
      await window.getByRole('menuitem', { name: 'Reload reminders' }).click();
    }
    await waitForRequest(kind);
    await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });
    await sendViewChanged('inbox');
    await resolveRequest('load', taskView('Confirmed Inbox'), { view: 'inbox' });
    await rejectRequest(kind, `Obsolete ${kind} failed`);

    assert.equal(await window.locator('#content').evaluate((element) => element.inert), false);
    await expect(window.locator('#operation-error')).toBeHidden();
    await expect(window.locator('#request-status')).toBeHidden();
    await expect(window.getByLabel('Toggle Confirmed Inbox')).toBeEnabled();
  });
}

test('dismiss clears the Banner immediately but keeps the rendered Target until the next accepted render', async () => {
  await sendError();
  await expect(window.locator('.operation-error-target')).toHaveText('First');
  await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });

  await window.getByRole('button', { name: 'Dismiss error' }).click();

  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('#operation-error-message')).toHaveText('');
  await expect(window.locator('.operation-error-target')).toHaveText('First');
  assert.equal(await application.evaluate(() => globalThis.taskOperationHarness.pending.length), 0);

  await sendViewChanged('inbox');
  await resolveRequest('load', taskView('Next render'), { view: 'inbox' });

  await expect(window.getByLabel('Toggle Next render')).toBeVisible();
  await expect(window.locator('.operation-error-target')).toHaveCount(0);
});

test('non-Task and unknown errors replace the shared Banner and remove an invalid Target on render', async () => {
  await sendError();
  await expect(window.locator('.operation-error-target')).toHaveText('First');

  for (const [payload, text] of [
    [{ code: 'REMINDER_EDITOR_OPEN_FAILED' }, 'Editor recovery'],
    [{
      code: 'FUTURE_ERROR',
      reference: { taskDocumentName: 'work.md', lineNumber: 0, expectedCompleted: false },
      documentNames: ['good.md', 17, 'other.md', null]
    }, 'Unknown recovery'],
    [null, 'Fallback recovery']
  ]) {
    await setView('active', taskView(text));
    await sendError(payload);
    await expect(window.getByLabel(`Toggle ${text}`)).toBeVisible();
    await expect(window.locator('.operation-error-target')).toHaveCount(0);
    await expect(window.locator('#operation-error')).toBeVisible();
    if (payload?.code === 'FUTURE_ERROR') {
      await expect(window.locator('#operation-error-message'))
        .toHaveText('[FUTURE_ERROR] 操作失败，请检查 Terminal 日志。 good.md、other.md');
    } else {
      await expect(window.locator('#operation-error-message')).toContainText(payload?.code || 'OPERATION_FAILED');
    }
  }
});

test('settings changed applies settings and reloads without clearing the shared error', async () => {
  await sendError();
  await expect(window.locator('.operation-error-target')).toHaveText('First');
  await setView('active', taskView('Settings recovery'));

  await application.evaluate(() => {
    const harness = globalThis.taskOperationHarness;
    harness.window.webContents.send('settings:changed', {
      ...harness.settings,
      text: { ...harness.settings.text, itemFontSize: 19 }
    });
  });

  await expect(window.getByLabel('Toggle Settings recovery')).toBeVisible();
  await expect(window.locator('.reminder-item-label')).toHaveCSS('font-size', '19px');
  await expect(window.locator('#operation-error')).toBeVisible();
  await expect(window.locator('.operation-error-target')).toHaveText('Settings recovery');
});

for (const order of ['event-first', 'invoke-first']) {
  test(`Reload settings ${order} keeps both existing settings paths and uses the current empty-state view`, async () => {
    await setView('inbox', { groups: [], ungroupedItems: [] });
    await sendViewChanged('inbox');
    await expect(window.locator('.empty-state')).toBeVisible();
    await sendError();
    await expect(window.locator('#operation-error')).toBeVisible();
    const settings = await application.evaluate(() => {
      const harness = globalThis.taskOperationHarness;
      harness.holdSettings = true;
      return harness.settings;
    });
    const eventSettings = {
      ...settings,
      emptyState: { ...settings.emptyState, inboxTitle: 'Event inbox' }
    };
    const returnedSettings = {
      ...settings,
      emptyState: { ...settings.emptyState, inboxTitle: 'Returned inbox' }
    };
    await window.locator('#more-actions').click();
    await window.locator('#more-menu').getByRole('menuitem', { name: 'Reload settings' }).click();
    await waitForRequest('settings');

    if (order === 'event-first') {
      await sendSettingsChanged(eventSettings);
      await expect(window.locator('.empty-state h2')).toHaveText('Event inbox');
      await resolveRequest('settings', returnedSettings);
      await expect(window.locator('.empty-state h2')).toHaveText('Returned inbox');
    } else {
      await resolveRequest('settings', returnedSettings);
      await expect(window.locator('.empty-state h2')).toHaveText('Returned inbox');
      await sendSettingsChanged(eventSettings);
      await expect(window.locator('.empty-state h2')).toHaveText('Event inbox');
    }

    await expect(window.locator('#view-toggle')).toHaveText('Inbox');
    await expect(window.locator('#operation-error')).toBeVisible();
    await expect(window.locator('#operation-error-message')).toContainText('REMINDER_TOGGLE_FAILED');
  });
}

test('Task Note stays open while loads wait or become outdated and closes without restoring focus on accepted render', async () => {
  const noteView = taskView('Note host');
  noteView.ungroupedItems[0].note = { paragraphs: ['Plain note body'] };
  await setView('active', noteView);
  await sendChanged();
  const trigger = window.getByRole('button', { name: 'View note for Note host' });
  await trigger.click();
  const dialog = window.getByRole('dialog', { name: 'Note host' });
  await expect(dialog).toBeVisible();
  await trigger.evaluate((element) => {
    globalThis.restoredNoteFocus = 0;
    element.addEventListener('focus', () => { globalThis.restoredNoteFocus += 1; });
  });
  await application.evaluate(() => { globalThis.taskOperationHarness.holdLoads = true; });

  await sendViewChanged('inbox');
  await waitForRequest('load', { view: 'inbox' });
  await expect(window.locator('#view-toggle')).toHaveText('Inbox');
  await expect(dialog).toBeVisible();
  await sendViewChanged('upcoming');
  await waitForRequest('load', { view: 'upcoming' });
  await resolveRequest('load', taskView('Outdated note result'), { view: 'inbox' });
  await expect(dialog).toBeVisible();
  await expect(window.getByLabel('Toggle Outdated note result')).toHaveCount(0);

  await resolveRequest('load', taskView('Accepted result'), { view: 'upcoming' });

  await expect(window.getByLabel('Toggle Accepted result')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  assert.equal(await window.evaluate(() => globalThis.restoredNoteFocus), 0);
});

test('Completed grouping survives leaving the view while menu visibility and aria state stay local', async () => {
  await setView('completed', taskView('Done', true));
  await sendViewChanged('completed');
  await expect(window.getByLabel('Toggle Done')).toBeVisible();
  await window.locator('#completed-grouping-toggle').click();
  await expect(window.locator('#completed-grouping-toggle')).toHaveAttribute('aria-expanded', 'true');
  await window.locator('#completed-grouping-menu').getByRole('menuitem', { name: 'By type' }).click();
  await expect(window.locator('#completed-grouping-toggle')).toHaveText('By type');
  await expect(window.locator('#completed-grouping-toggle')).toHaveAttribute('aria-expanded', 'false');

  await sendViewChanged('active');
  await expect(window.getByLabel('Toggle First')).toBeVisible();
  await expect(window.locator('#completed-grouping-container')).toBeHidden();
  await sendViewChanged('completed');

  await expect(window.getByLabel('Toggle Done')).toBeVisible();
  await expect(window.locator('#completed-grouping-container')).toBeVisible();
  await expect(window.locator('#completed-grouping-toggle')).toHaveText('By type');
  await expect(window.locator('#completed-grouping-menu')).toBeHidden();
  await expect(window.locator('#completed-grouping-toggle')).toHaveAttribute('aria-expanded', 'false');
});

async function waitForRequest(kind, filter = {}) {
  await expect.poll(() => application.evaluate((_electron, { kind, filter }) => (
    globalThis.taskOperationHarness.pending.some((request) => request.kind === kind
      && Object.entries(filter).every(([key, value]) => request[key] === value))
  ), { kind, filter })).toBe(true);
}

async function resolveRequest(kind, view, filter = {}) {
  await waitForRequest(kind, filter);
  await observeReply(kind, () => application.evaluate((_electron, { kind, view, filter }) => {
    const harness = globalThis.taskOperationHarness;
    const index = harness.pending.findIndex((request) => request.kind === kind
      && Object.entries(filter).every(([key, value]) => request[key] === value));
    if (index < 0) {
      throw new Error(`No pending ${kind} request.`);
    }
    harness.pending.splice(index, 1)[0].resolve(view);
  }, { kind, view, filter }));
}

async function rejectRequest(kind, message, filter = {}) {
  await waitForRequest(kind, filter);
  await observeReply(kind, () => application.evaluate((_electron, { kind, message, filter }) => {
    const harness = globalThis.taskOperationHarness;
    const index = harness.pending.findIndex((request) => request.kind === kind
      && Object.entries(filter).every(([key, value]) => request[key] === value));
    if (index < 0) {
      throw new Error(`No pending ${kind} request.`);
    }
    harness.pending.splice(index, 1)[0].reject(new Error(message));
  }, { kind, message, filter }));
}

async function observeReply(kind, reply) {
  const channel = kind === 'settings' ? 'settings:reload' : `reminders:${kind}`;
  const received = await window.evaluate((channel) => (
    globalThis.taskOperationReplies.filter((reply) => reply === channel).length
  ), channel);
  await reply();
  // The next-task acknowledgement follows the Renderer promise handlers, including ignored results.
  await expect.poll(() => window.evaluate((channel) => (
    globalThis.taskOperationReplies.filter((reply) => reply === channel).length
  ), channel)).toBeGreaterThan(received);
}

async function setView(view, result) {
  await application.evaluate((_electron, { view, result }) => {
    globalThis.taskOperationHarness.views[view] = result;
  }, { view, result });
}

async function sendError(payload = {
  code: 'REMINDER_TOGGLE_FAILED',
  reference: { taskDocumentName: 'work.md', lineNumber: 1, expectedCompleted: false }
}) {
  await application.evaluate((_electron, payload) => {
    globalThis.taskOperationHarness.window.webContents.send('operation:error', payload);
  }, payload);
}

async function sendChanged() {
  await application.evaluate(() => {
    globalThis.taskOperationHarness.window.webContents.send('reminders:changed');
  });
}

async function sendViewChanged(view) {
  await application.evaluate((_electron, view) => {
    globalThis.taskOperationHarness.window.webContents.send('view:changed', view);
  }, view);
}

async function sendSettingsChanged(settings) {
  await application.evaluate((_electron, settings) => {
    globalThis.taskOperationHarness.window.webContents.send('settings:changed', settings);
  }, settings);
}

function taskView(text, completed = false) {
  return {
    groups: [],
    ungroupedItems: [{
      text, completed,
      reference: { taskDocumentName: 'work.md', lineNumber: 1, expectedCompleted: completed }
    }]
  };
}

function createTestApplication(configuration) {
  return `
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const configuration = ${JSON.stringify(configuration)};
const { DEFAULT_SETTINGS } = require(configuration.settingsPath);
app.setPath('userData', path.join(__dirname, 'user-data'));
const harness = globalThis.taskOperationHarness = {
  holdLoads: configuration.holdInitialLoads,
  holdSettings: false,
  settings: DEFAULT_SETTINGS,
  views: { active: configuration.initialView },
  pending: []
};
function pending(kind, fields) {
  return new Promise((resolve, reject) => harness.pending.push({ kind, ...fields, resolve, reject }));
}
ipcMain.handle('settings:reload', () => harness.holdSettings ? pending('settings', {}) : harness.settings);
ipcMain.handle('app:check-external-link-availability', () => true);
ipcMain.handle('reminders:load', (_event, view, completedGrouping) => harness.holdLoads
  ? pending('load', { view, completedGrouping })
  : harness.views[view]);
ipcMain.handle('reminders:toggle', (_event, view, reference, completedGrouping) => (
  pending('toggle', { view, reference, completedGrouping })
));
ipcMain.handle('reminders:reload', (_event, completedGrouping) => pending('reload', { completedGrouping }));
ipcMain.handle('reminders:change-view', (_event, view) => {
  harness.window.webContents.send('view:changed', view);
  return view;
});
app.whenReady().then(async () => {
  harness.window = new BrowserWindow({
    show: false,
    width: 500,
    height: 600,
    webPreferences: {
      preload: configuration.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  await harness.window.loadFile(configuration.htmlPath);
}).catch(error => { console.error(error); app.exit(1); });
app.on('window-all-closed', () => app.quit());
`;
}
