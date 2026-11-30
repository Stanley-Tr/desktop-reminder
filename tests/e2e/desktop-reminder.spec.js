const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron: electron, expect, test } = require('@playwright/test');

const projectDirectory = path.resolve(__dirname, '..', '..');
const electronExecutable = require('electron');
let application;
let dataDirectory;
let window;

test.beforeEach(async () => {
  dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-playwright-'));
  await writeFixtureData(dataDirectory);
  application = await electron.launch({
    executablePath: electronExecutable,
    args: [projectDirectory],
    env: {
      ...process.env,
      DESKTOP_REMINDER_DATA_DIR: dataDirectory,
      DESKTOP_REMINDER_USER_DATA_DIR: path.join(dataDirectory, 'user-data')
    }
  });
  window = await application.firstWindow({ timeout: 10_000 });
  await window.locator('#content').waitFor();
});

test.afterEach(async () => {
  await application?.close();
  application = null;
  await fs.rm(dataDirectory, { recursive: true, force: true });
  dataDirectory = null;
});

test('opens Active by default and renders plain Main context without a checkbox', async () => {
  await expect(window.getByRole('button', { name: 'Active' })).toBeVisible();
  await expect(window.getByText('Active item', { exact: true })).toBeVisible();
  await expect(window.getByText('Upcoming item', { exact: true })).toHaveCount(0);
  await expect(window.getByText('Inbox item', { exact: true })).toHaveCount(0);
  const project = window.locator('.reminder-item.main-task').filter({ hasText: 'Project' });
  await expect(project).toBeVisible();
  await expect(project.locator('input')).toHaveCount(0);
  await expect(window.getByText('Ready child', { exact: true })).toBeVisible();
  await expect(window.getByText('Future child', { exact: true })).toHaveCount(0);
});

test('independent temporary profiles can run concurrently with their own single-instance locks', async () => {
  expect(await application.evaluate(({ app }) => ({
    userData: app.getPath('userData'),
    locked: app.hasSingleInstanceLock()
  }))).toEqual({ userData: path.join(dataDirectory, 'user-data'), locked: true });

  const secondDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-reminder-second-'));
  let secondApplication;
  try {
    await writeFixtureData(secondDirectory);
    secondApplication = await electron.launch({
      executablePath: electronExecutable,
      args: [projectDirectory],
      env: {
        ...process.env,
        DESKTOP_REMINDER_DATA_DIR: secondDirectory,
        DESKTOP_REMINDER_USER_DATA_DIR: path.join(secondDirectory, 'user-data')
      }
    });
    const secondWindow = await secondApplication.firstWindow({ timeout: 10_000 });
    await expect(secondWindow.getByText('Active item', { exact: true })).toBeVisible();
    expect(await secondApplication.evaluate(({ app }) => ({
      userData: app.getPath('userData'),
      locked: app.hasSingleInstanceLock()
    }))).toEqual({ userData: path.join(secondDirectory, 'user-data'), locked: true });
    await expect(window.getByText('Active item', { exact: true })).toBeVisible();
  } finally {
    await secondApplication?.close();
    await fs.rm(secondDirectory, { recursive: true, force: true });
  }
});

test('offers exactly the four views in the required order', async () => {
  await window.locator('#view-toggle').click();
  await expect(window.locator('#view-menu').getByRole('menuitem')).toHaveText([
    'Active', 'Completed', 'Upcoming', 'Inbox'
  ]);
});

test('real preload and fake satisfy the same frontend contract and separate presentation settings', async () => {
  const result = await window.evaluate(async () => {
    const { createElectronBackend } = await import('./electron-backend.mjs');
    const { createFakeBackend } = await import('./fake-backend.mjs');
    let preferences;
    const production = createElectronBackend(window.desktopReminder, (value) => { preferences = value; });
    const { backend: fake } = createFakeBackend();
    const shape = (backend) => Object.fromEntries(Object.entries(backend)
      .map(([name, methods]) => [name, Object.keys(methods).sort()]));
    const returnedSettings = await production.settings.reload();
    const views = [];
    for (const view of ['active', 'completed', 'upcoming', 'inbox']) {
      const [actual, example] = await Promise.all([
        production.reminders.load(view), fake.reminders.load(view)
      ]);
      views.push({
        actual: Object.keys(actual).sort(),
        example: Object.keys(example).sort()
      });
    }
    return {
      production: shape(production), fake: shape(fake), views,
      returnsVoid: returnedSettings === undefined,
      preferenceKeys: Object.keys(preferences).sort()
    };
  });
  assert.deepEqual(result.production, result.fake);
  for (const view of result.views) {
    assert.deepEqual(view.actual, ['groups', 'ungroupedItems']);
    assert.deepEqual(view.actual, view.example);
  }
  assert.equal(result.returnsVoid, true);
  assert.deepEqual(result.preferenceKeys, ['checkbox', 'emptyState', 'layout', 'text', 'window']);
});

test('real preload rejects non-HTTP external links before browser launch', async () => {
  const source = await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8');
  const result = await window.evaluate(async () => {
    const available = await window.desktopReminder.app.checkExternalLinkAvailability();
    try {
      await window.desktopReminder.app.openExternalLink('file:///C:/Windows/win.ini');
      return { available, rejected: false };
    } catch (error) {
      return { available, rejected: true, message: error.message };
    }
  });

  assert.equal(typeof result.available, 'boolean');
  assert.equal(result.rejected, true);
  assert.match(result.message, /absolute HTTP or HTTPS URL/);
  assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), source);
});

test('Reload settings applies the configured browser and recovers from an invalid path', async () => {
  const taskDocument = path.join(dataDirectory, 'tasks', 'reminders.md');
  await fs.appendFile(taskDocument, '- [ ] Browser config check [start::2000-01-01] [Test link](https://example.com)\n');
  await reloadReminders();

  await fs.writeFile(path.join(dataDirectory, 'settings.json'), JSON.stringify({
    browser: { command: '' },
    window: { backgroundOpacity: 0.65 },
    shortcut: { show: 'F24' }
  }));
  await reloadSettings();

  const link = window.getByRole('link', { name: 'Test link', exact: true });
  await expect(link).toHaveAttribute('aria-disabled', 'true');
  await expect(window.locator('#operation-error-message')).toContainText('EXTERNAL_LINK_OPEN_FAILED');
  expect(await window.locator('.card').evaluate((element) => getComputedStyle(element).backgroundColor))
    .toMatch(/0\.65/);

  const testExecutable = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'where.exe');
  await fs.writeFile(path.join(dataDirectory, 'settings.json'), JSON.stringify({
    browser: { command: testExecutable },
    shortcut: { show: 'F24' }
  }));
  await reloadSettings();

  await expect(link).toHaveAttribute('aria-disabled', 'false');
  await expect(window.locator('#operation-error')).toBeHidden();
  const task = window.locator('.reminder-item').filter({ has: link });
  await expect(task.getByRole('checkbox')).not.toBeChecked();
  await link.click();
  await expect(task.getByRole('checkbox')).not.toBeChecked();
});

test('startup reports a missing configured browser while applying other settings', async () => {
  await fs.appendFile(
    path.join(dataDirectory, 'tasks', 'reminders.md'),
    '- [ ] Startup browser check [start::2000-01-01] [Test link](https://example.com)\n'
  );
  await fs.writeFile(path.join(dataDirectory, 'settings.json'), JSON.stringify({
    browser: { command: path.join(dataDirectory, 'missing-browser.exe') },
    window: { backgroundOpacity: 0.6 },
    shortcut: { show: 'F24' }
  }));
  await application.close();
  application = await electron.launch({
    executablePath: electronExecutable,
    args: [projectDirectory],
    env: {
      ...process.env,
      DESKTOP_REMINDER_DATA_DIR: dataDirectory,
      DESKTOP_REMINDER_USER_DATA_DIR: path.join(dataDirectory, 'user-data')
    }
  });
  window = await application.firstWindow({ timeout: 10_000 });
  await window.locator('#content').waitFor();

  await expect(window.getByRole('link', { name: 'Test link', exact: true }))
    .toHaveAttribute('aria-disabled', 'true');
  await expect(window.locator('#operation-error-message')).toContainText('EXTERNAL_LINK_OPEN_FAILED');
  expect(await window.locator('.card').evaluate((element) => getComputedStyle(element).backgroundColor))
    .toMatch(/0\.6/);
});

test('configured colors, opacity and group typography are applied by the frontend', async () => {
  await fs.writeFile(path.join(dataDirectory, 'settings.json'), JSON.stringify({
    window: { backgroundOpacity: 0.65 },
    text: { itemColor: '#263445', groupColor: '#344455', groupFontSize: 16, groupFontWeight: 500 },
    checkbox: { accentColor: '#395F43', hoverColor: '#243F2B' },
    shortcut: { show: 'F24' }
  }));
  await window.locator('#more-actions').click();
  await window.getByRole('menuitem', { name: 'Reload settings' }).click();
  await expect(window.locator('.reminder-item').first()).toHaveCSS('color', 'rgb(38, 52, 69)');
  await expect(window.getByRole('heading', { name: 'Work', exact: true })).toHaveCSS('color', 'rgb(52, 68, 85)');
  await expect(window.getByRole('heading', { name: 'Work', exact: true })).toHaveCSS('font-size', '16px');
  await expect(window.getByRole('heading', { name: 'Work', exact: true })).toHaveCSS('font-weight', '500');
  expect(await window.locator('.card').evaluate((element) => getComputedStyle(element).backgroundColor))
    .toMatch(/0\.65/);
  await window.getByLabel('Toggle Active item').hover();
  await expect(window.getByLabel('Toggle Active item')).toHaveCSS('border-color', 'rgb(36, 63, 43)');
});

test('limits window dragging to its top-edge handle', async () => {
  await expect(window.locator('.card')).toHaveCSS('-webkit-app-region', 'no-drag');
  await expect(window.locator('#content')).toHaveCSS('-webkit-app-region', 'no-drag');
  await expect(window.locator('.drag-handle')).toHaveCSS('-webkit-app-region', 'drag');
  await expect(window.locator('.drag-handle')).toHaveCSS('height', '18px');
  await expect(window.locator('.drag-handle')).toHaveCSS('cursor', 'move');
});

test('renders Upcoming source order with exactly one inline start date per task', async () => {
  await selectView('Upcoming');
  await expect(window.getByText('Upcoming item 2099-01-01', { exact: true })).toBeVisible();
  await expect(window.getByText('Upcoming recurring 2099-01-02', { exact: true })).toBeVisible();
  await expect(window.locator('.reminder-item').allTextContents()).resolves.toEqual([
    'Upcoming item 2099-01-01',
    'Upcoming recurring 2099-01-02',
    'Project',
    'Future child 2099-01-03'
  ]);
  await expect(window.locator('.reminder-schedule-anchor')).toHaveCount(3);
  await expect(window.locator('.reminder-schedule-anchor').allTextContents()).resolves.toEqual([
    '2099-01-01', '2099-01-02', '2099-01-03'
  ]);
});

test('renders a Task Note marker between a Task title and its displayed date', async () => {
  await selectView('Upcoming');
  const upcomingItem = window.locator('.reminder-item').filter({ hasText: 'Upcoming item' });

  await expect(upcomingItem.getByRole('button', { name: 'View note for Upcoming item' })).toBeVisible();
  await expect(
    upcomingItem.locator(
      '.reminder-item-label + .task-note-trigger + .reminder-item-date-label > .reminder-schedule-anchor'
    )
  ).toHaveCount(1);
  await expect(window.locator('.reminder-item.sub-task .task-note-trigger')).toHaveCount(0);
  await selectView('Inbox');
  await expect(window.getByRole('button', { name: 'View note for Inbox item' })).toHaveCount(0);
});

test('keeps a displayed schedule anchor clickable for a Task without a Task Note', async () => {
  await selectView('Upcoming');
  const recurringItem = window.locator('.reminder-item').filter({ hasText: 'Upcoming recurring' });

  await recurringItem.locator('.reminder-schedule-anchor').click();

  await expect(recurringItem).toHaveText('Upcoming recurring 2099-01-09');
});

test('opens a Task Note dialog without changing its Task', async () => {
  await selectView('Upcoming');
  const marker = window.getByRole('button', { name: 'View note for Upcoming item' });
  const sourceBeforeOpening = await fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8');
  await expect(window.getByRole('dialog')).toHaveCount(0);

  await marker.click();

  const dialog = window.getByRole('dialog', { name: 'Upcoming item' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('This note explains why the item belongs in the next release.');
  await expect(dialog).toContainText('It remains plain text in the dialog.');
  await expect(dialog).toContainText('- [ ] Checklist-looking text remains plain.');
  await expect(dialog.locator('input')).toHaveCount(0);
  await expect(window.getByLabel('Toggle Upcoming item')).not.toBeChecked();
  assert.equal(await fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'), sourceBeforeOpening);

  await dialog.getByRole('button', { name: 'Close task note' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(marker).toBeFocused();
});

test('closes a Task Note dialog from its backdrop and restarts its scroll position', async () => {
  await selectView('Upcoming');
  const marker = window.getByRole('button', { name: 'View note for Upcoming item' });

  await marker.click();

  const dialog = window.getByRole('dialog', { name: 'Upcoming item' });
  const dialogContent = dialog.locator('.task-note-dialog-content');
  await dialogContent.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect.poll(() => dialogContent.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await window.locator('.task-note-dialog-backdrop').click({ position: { x: 20, y: 20 } });
  await expect(dialog).toHaveCount(0);
  await expect(marker).toBeFocused();

  await marker.click();
  await expect(
    window.getByRole('dialog', { name: 'Upcoming item' }).locator('.task-note-dialog-content')
      .evaluate((element) => element.scrollTop)
  ).resolves.toBe(0);
});

test('keeps keyboard focus in a Task Note dialog and restores it on Escape', async () => {
  await selectView('Upcoming');
  const marker = window.getByRole('button', { name: 'View note for Upcoming item' });

  await marker.click();

  const dialog = window.getByRole('dialog', { name: 'Upcoming item' });
  const closeButton = dialog.getByRole('button', { name: 'Close task note' });
  await expect(closeButton).toBeFocused();
  await window.keyboard.press('Tab');
  await expect(closeButton).toBeFocused();
  await window.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(marker).toBeFocused();
});

test('renders a Task Note marker for visible Main Task context only', async () => {
  const project = window.locator('.reminder-item.main-task').filter({ hasText: 'Project' });

  await expect(project.getByRole('button', { name: 'View note for Project' })).toBeVisible();
  await expect(project.locator('input')).toHaveCount(0);
  await expect(window.locator('.reminder-item.sub-task .task-note-trigger')).toHaveCount(0);
});

test('opens the Task Note attached to a visible Main Task', async () => {
  const marker = window.getByRole('button', { name: 'View note for Project' });

  await marker.click();

  const dialog = window.getByRole('dialog', { name: 'Project' });
  await expect(dialog).toContainText('This note describes the Project context.');
  await expect(dialog.locator('input')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close task note' }).click();

  await selectView('Inbox');
  await expect(window.getByText('Project', { exact: true })).toHaveCount(0);
});

test('projects a Main Task Note marker in every view with a visible Sub-task', async () => {
  await expect(window.getByRole('button', { name: 'View note for Project' })).toBeVisible();

  await selectView('Upcoming');
  await expect(window.getByText('Project', { exact: true })).toBeVisible();
  await expect(window.getByRole('button', { name: 'View note for Project' })).toBeVisible();

  await selectView('Inbox');
  await expect(window.getByText('Project', { exact: true })).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'View note for Project' })).toHaveCount(0);
});

test('ignores an empty Task Note candidate on Reload reminders', async () => {
  await fs.appendFile(path.join(dataDirectory, 'reminders.md'), [
    '',
    '- [ ] Malformed Task Note [start::2099-01-04]',
    '[note]',
    '[/note]',
    ''
  ].join('\n'));

  await selectView('Upcoming');
  await reloadReminders();

  await expect(window.getByText('Malformed Task Note 2099-01-04', { exact: true })).toBeVisible();
  await expect(window.getByRole('button', { name: 'View note for Malformed Task Note' })).toHaveCount(0);
});

test('preserves a Task Note block when closing its host', async () => {
  const noteBlock = [
    '[note]',
    'This note explains why the item belongs in the next release.',
    '',
    'It remains plain text in the dialog.',
    '',
    '- [ ] Checklist-looking text remains plain.',
    '',
    'The detail view keeps durable context available without making the compact task list difficult to scan.',
    '',
    'The source can keep constraints, rationale, and follow-up detail in ordinary paragraphs.',
    '',
    'Each reopening starts from the beginning so the reader can orient themselves without stale scroll state.',
    '',
    'The note remains local to the Task Document and never becomes a second persistence system.',
    '',
    'This final paragraph makes the detail region long enough to verify ordinary scrolling.',
    '[/note]'
  ].join('\n');

  await selectView('Upcoming');
  await window.getByLabel('Toggle Upcoming item').check();

  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toContain('- [x] Upcoming item [start::2099-01-01]');
  assert.ok((await fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8')).includes(noteBlock));
});

test('preserves link URLs when completing an Inbox Task and Sub-task', async () => {
  const task = 'Read [docs](https://example.com/[start::2099-01-01]/[repeat::workday])';
  const child = 'Inspect [docs](https://example.com/[completion::2026-11-30])';
  await fs.appendFile(path.join(dataDirectory, 'tasks', 'reminders.md'), [
    `- [ ] ${task}`,
    '- Linked project',
    `    - [ ] ${child}`,
    ''
  ].join('\n'));

  await selectView('Inbox');
  await reloadReminders();
  const taskItem = window.locator('.reminder-item').filter({ hasText: 'Read docs' });
  const childItem = window.locator('.reminder-item').filter({ hasText: 'Inspect docs' });
  await expect(taskItem.getByRole('link', { name: 'docs', exact: true }))
    .toHaveAttribute('href', 'https://example.com/[start::2099-01-01]/[repeat::workday]');
  await expect(childItem.getByRole('link', { name: 'docs', exact: true }))
    .toHaveAttribute('href', 'https://example.com/[completion::2026-11-30]');
  await taskItem.getByRole('checkbox').check();
  await childItem.getByRole('checkbox').check();

  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'))
    .toContain(`- [x] ${task} [completion::`);
  const source = await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8');
  assert.ok(source.includes(`    - [x] ${child} [completion::`));
});

test('shows recurring anchors only in Active and no dates in Inbox', async () => {
  await expect(window.getByText('Recurring active 2000-01-01', { exact: true })).toBeVisible();
  await expect(window.getByText('Active item 2000-01-01', { exact: true })).toHaveCount(0);
  await selectView('Inbox');
  await expect(window.getByText('Inbox item', { exact: true })).toBeVisible();
  await expect(window.locator('.reminder-schedule-anchor')).toHaveCount(0);
});

test('groups Completed Task Trees by child date and hides dates in type grouping', async () => {
  await selectView('Completed');
  await expect(window.locator('#completed-grouping-toggle')).toHaveText('By date');
  await expect(window.getByRole('heading').allTextContents()).resolves.toEqual(['2026-08-05', '2026-08-04']);
  await expect(window.getByText('Completed project', { exact: true })).toBeVisible();
  await expect(window.locator('.reminder-item.main-task').filter({ hasText: 'Completed project' }).locator('input')).toHaveCount(0);
  await window.locator('#completed-grouping-toggle').click();
  await window.locator('#completed-grouping-menu').getByRole('menuitem', { name: 'By type' }).click();
  await expect(window.getByRole('heading').allTextContents()).resolves.toEqual(['Work']);
  await expect(window.locator('.reminder-schedule-anchor')).toHaveCount(0);
});

test('toggles a Sub-task alone and retains its Main Task context', async () => {
  await window.getByLabel('Toggle Ready child').check();
  await expect(window.getByText('Ready child', { exact: true })).toHaveCount(0);
  await expect(window.getByText('Project', { exact: true })).toHaveCount(0);
  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toMatch(/    - \[x\] Ready child \[start::2000-01-01\] \[completion::\d{4}-\d{2}-\d{2}\]/);
  await selectView('Completed');
  await expect(window.getByText('Project', { exact: true })).toBeVisible();
  await expect(window.getByText('Ready child', { exact: true })).toBeVisible();
});

test('keeps an operation error through successful toggle and clears it on successful Reload', async () => {
  await fs.appendFile(path.join(dataDirectory, 'tasks', 'reminders.md'),
    '- [ ] Broken recurring [start::2000-01-01] [repeat::workday:0]\n');
  await reloadReminders();
  await expect(window.getByLabel('Toggle Broken recurring')).toBeVisible();
  await window.evaluate(() => {
    globalThis.taskOperationErrors = [];
    window.desktopReminder.events.onOperationError((error) => globalThis.taskOperationErrors.push(error));
  });

  await window.getByLabel('Toggle Broken recurring').click();
  await expect(window.locator('#operation-error')).toBeVisible();
  await expect(window.locator('#operation-error-message')).toContainText('RECURRENCE_REPEAT_MARKER_INVALID');
  await expect(window.locator('.operation-error-target')).toContainText('Broken recurring');
  await window.getByLabel('Toggle Ready child').check();
  await expect(window.getByLabel('Toggle Ready child')).toHaveCount(0);
  await expect(window.locator('#operation-error')).toBeVisible();
  await expect(window.locator('.operation-error-target')).toContainText('Broken recurring');
  const errors = await window.evaluate(() => globalThis.taskOperationErrors);
  assert.equal(errors.length, 1);
  assert.deepEqual(Object.keys(errors[0]).sort(), ['code', 'reference']);
  assert.equal(errors[0].reference.taskDocumentName, 'reminders.md');
  assert.equal(errors[0].reference.expectedCompleted, false);
  assert.deepEqual(Object.keys(errors[0].reference).sort(), [
    'expectedCompleted', 'lineNumber', 'taskDocumentName'
  ]);

  await reloadReminders();

  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('.operation-error-target')).toHaveCount(0);
  assert.match(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'),
    /- \[ \] Broken recurring \[start::2000-01-01\] \[repeat::workday:0\]/);
});

test('rejects invalid Task IPC inputs before operations or error publication', async () => {
  const source = await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8');
  const messages = await window.evaluate(async () => {
    globalThis.taskOperationErrors = [];
    window.desktopReminder.events.onOperationError((error) => globalThis.taskOperationErrors.push(error));
    const requests = [
      () => window.desktopReminder.reminders.load('invalid'),
      () => window.desktopReminder.reminders.reload({ grouping: 'date' }),
      () => window.desktopReminder.reminders.toggle('active', {
        taskDocumentName: '..\\outside.md', lineNumber: 1, expectedCompleted: false
      })
    ];
    const failures = [];
    for (const request of requests) {
      try {
        await request();
        throw new Error('Invalid IPC request unexpectedly succeeded.');
      } catch (error) {
        failures.push(error.message);
      }
    }
    return failures;
  });

  assert.match(messages[0], /Reminder view must be active, completed, upcoming, or inbox\./);
  assert.match(messages[1], /Completed reminder grouping must be date or type\./);
  assert.match(messages[2], /Invalid reminder reference\./);
  assert.deepEqual(await window.evaluate(() => globalThis.taskOperationErrors), []);
  assert.equal(await fs.readFile(path.join(dataDirectory, 'tasks', 'reminders.md'), 'utf8'), source);
});

test('native Completed Reload ignores MenuItem arguments and preserves Card grouping', async () => {
  await selectView('Completed');
  await window.locator('#completed-grouping-toggle').click();
  await window.locator('#completed-grouping-menu').getByRole('menuitem', { name: 'By type' }).click();
  await expect(window.getByRole('heading')).toHaveText('Work');
  await fs.appendFile(path.join(dataDirectory, 'tasks', 'reminders.md'),
    '- [x] Native refreshed [completion::2026-11-03]\n');
  await window.evaluate(() => {
    globalThis.taskOperationErrors = [];
    window.desktopReminder.events.onOperationError((error) => globalThis.taskOperationErrors.push(error));
  });
  await application.evaluate(({ Menu }) => {
    globalThis.originalTaskMenuPopup = Menu.prototype.popup;
    Menu.prototype.popup = function () { globalThis.taskOperationMenu = this; };
  });
  try {
    await window.evaluate(() => window.desktopReminder.app.openContextMenu());
    await application.evaluate(({ BrowserWindow }) => {
      const item = globalThis.taskOperationMenu.items.find((entry) => entry.label === 'Reload reminders');
      item.click(item, BrowserWindow.getAllWindows()[0], {});
    });

    await expect(window.getByText('Native refreshed', { exact: true })).toBeVisible();
    await expect(window.locator('#completed-grouping-toggle')).toHaveText('By type');
    await expect(window.getByRole('heading')).toHaveText('Work');
    assert.deepEqual(await window.evaluate(() => globalThis.taskOperationErrors), []);
  } finally {
    await application.evaluate(({ Menu }) => {
      Menu.prototype.popup = globalThis.originalTaskMenuPopup;
      delete globalThis.originalTaskMenuPopup;
      delete globalThis.taskOperationMenu;
    });
  }
});

async function selectView(label) {
  await window.locator('#view-toggle').click();
  await window.locator('#view-menu').getByRole('menuitem', { name: label }).click();
}

async function reloadReminders() {
  await window.locator('#more-actions').click();
  await window.locator('#more-menu').getByRole('menuitem', { name: 'Reload reminders' }).click();
}

async function reloadSettings() {
  await window.locator('#more-actions').click();
  await window.locator('#more-menu').getByRole('menuitem', { name: 'Reload settings' }).click();
}

async function writeFixtureData(directory) {
  await fs.writeFile(path.join(directory, 'reminders.md'), [
    '## Work',
    '- [ ] Active item [start::2000-01-01]',
    '- [ ] Recurring active [start::2000-01-01] [repeat::week]',
    '- [ ] Upcoming item [start::2099-01-01]',
    '[note]',
    'This note explains why the item belongs in the next release.',
    '',
    'It remains plain text in the dialog.',
    '',
    '- [ ] Checklist-looking text remains plain.',
    '',
    'The detail view keeps durable context available without making the compact task list difficult to scan.',
    '',
    'The source can keep constraints, rationale, and follow-up detail in ordinary paragraphs.',
    '',
    'Each reopening starts from the beginning so the reader can orient themselves without stale scroll state.',
    '',
    'The note remains local to the Task Document and never becomes a second persistence system.',
    '',
    'This final paragraph makes the detail region long enough to verify ordinary scrolling.',
    '[/note]',
    '- [ ] Upcoming recurring [start::2099-01-02] [repeat::week]',
    '- [ ] Inbox item [start::invalid]',
    '- Project',
    '[note]',
    'This note describes the Project context.',
    '[/note]',
    '    - [ ] Ready child [start::2000-01-01]',
    '    - [ ] Future child [start::2099-01-03]',
    '- [x] Completed item [completion::2026-08-04]',
    '- Completed project',
    '    - [x] Completed child [completion::2026-08-05]',
    '    - [ ] Open child',
    ''
  ].join('\n'));
  await fs.mkdir(path.join(directory, 'tasks'));
  await fs.link(path.join(directory, 'reminders.md'), path.join(directory, 'tasks', 'reminders.md'));
  await fs.writeFile(path.join(directory, 'settings.json'), `${JSON.stringify({
    emptyState: {
      activeTitle: 'All done',
      activeMessage: 'No active reminders',
      completedTitle: 'No completed items',
      completedMessage: 'No completed reminders',
      upcomingTitle: 'No upcoming items',
      upcomingMessage: 'No upcoming reminders',
      inboxTitle: 'Inbox clear',
      inboxMessage: 'No inbox reminders'
    },
    browser: { command: process.execPath },
    shortcut: { show: 'F24' }
  })}\n`);
  await fs.writeFile(path.join(directory, 'state.json'), '{}\n');
  await fs.writeFile(path.join(directory, 'china-workdays.json'), '["2026-09-09"]\n');
}
