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

  try {
    application = await electron.launch({
      executablePath: electronExecutable,
      args: [projectDirectory],
      env: {
        ...process.env,
        DESKTOP_REMINDER_DATA_DIR: dataDirectory
      }
    });
    window = await application.firstWindow({ timeout: 10_000 });
  } catch (error) {
    await application?.close();
    throw new Error(
      'Desktop Reminder did not start. Exit any running Desktop Reminder instance before running npm test.',
      { cause: error }
    );
  }

  await window.locator('#content').waitFor();
});

test.afterEach(async () => {
  if (application) {
    await application.close();
    application = null;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (dataDirectory) {
    await fs.rm(dataDirectory, { recursive: true, force: true });
    dataDirectory = null;
  }
});

test('renders only active items and hides inline metadata', async () => {
  await expect(window.getByRole('heading', { name: 'Work' })).toBeVisible();
  await expect(window.getByText('Active item', { exact: true })).toBeVisible();
  await expect(window.getByText('Future item', { exact: true })).toHaveCount(0);
  await expect(window.locator('.reminder-schedule-anchor')).toHaveText('2026-08-14');
  await expect(window.locator('.reminder-schedule-anchor')).toHaveCSS('white-space', 'nowrap');
  await expect(window.getByText('[start::2020-01-01]', { exact: true })).toHaveCount(0);
  await expect(window.getByText('[completion::old]', { exact: true })).toHaveCount(0);
});

test('exposes each Task Document file name in a native tooltip across views', async () => {
  await expect(window.locator('.reminder-item').filter({ hasText: 'Active item' })).toHaveAttribute(
    'title',
    'reminders.md'
  );
  await selectView('All open');
  await expect(window.locator('.reminder-item').filter({ hasText: 'Future item' })).toHaveAttribute(
    'title',
    'reminders.md'
  );

  await selectView('Completed');
  await expect(window.locator('.reminder-item').filter({ hasText: 'Completed item' })).toHaveAttribute(
    'title',
    'reminders.md'
  );
});

test('toggles an independent item and persists its completed state', async () => {
  const activeCheckbox = window.getByLabel('Toggle Active item');
  await activeCheckbox.check();

  await expect(window.getByText('Active item', { exact: true })).toHaveCount(0);
  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toMatch(/- \[x\] Active item \[start::2020-01-01\] \[completion::\d{4}-\d{2}-\d{2}\]/);

  await selectView('Completed');
  await expect(window.getByText('Active item', { exact: true })).toBeVisible();

  await window.getByLabel('Toggle Active item').uncheck();
  await expect(window.getByText('Active item', { exact: true })).toHaveCount(0);
  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toContain('- [ ] Active item [start::2020-01-01]');
});

test('advances recurring tasks and shows a blocking error banner', async () => {
  await window.getByLabel('Toggle Recurring item').click();
  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toContain('- [ ] Recurring item [start::2026-08-17] [repeat::workday]');
  await expect(window.locator('.reminder-schedule-anchor')).toHaveText('2026-08-17');

  await window.getByLabel('Toggle Invalid recurring item').click();
  await expect(window.locator('#operation-error')).toBeVisible();
  await expect(window.locator('#operation-error-message'))
    .toContainText('RECURRENCE_START_MARKER_INVALID');
  const invalidTask = window.locator('.reminder-item.operation-error-target');
  await expect(invalidTask.getByText('Invalid recurring item', { exact: true })).toBeVisible();
  await window.getByRole('button', { name: 'Dismiss error' }).click();
  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(invalidTask.getByText('Invalid recurring item', { exact: true })).toBeVisible();
  await expect.poll(async () => fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8'))
    .toContain('- [ ] Invalid recurring item [start::2020-01-01] [start::2020-01-02] [repeat::week]');

  const remindersPath = path.join(dataDirectory, 'reminders.md');
  const reminders = await fs.readFile(remindersPath, 'utf8');
  await fs.writeFile(
    remindersPath,
    reminders.replace(
      '- [ ] Invalid recurring item [start::2020-01-01] [start::2020-01-02] [repeat::week]',
      '- [ ] Invalid recurring item [start::2020-01-01] [repeat::week]'
    ),
    'utf8'
  );
  await window.getByRole('button', { name: 'More commands' }).click();
  await window.locator('#more-menu').getByRole('menuitem', { name: 'Reload reminders' }).click();
  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('.reminder-item.operation-error-target')).toHaveCount(0);
});

test('requires confirmation to close a main task and restores its tree from a child', async () => {
  await window.getByLabel('Toggle Project').check();

  const confirmation = window.getByRole('dialog', { name: 'Complete task?' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).toHaveCount(0);
  await assertProjectState('- [ ] Project', '- [ ] First child', '- [ ] Second child');

  await window.getByLabel('Toggle Project').check();
  await confirmation.getByRole('button', { name: 'Confirm' }).click();
  await expect(window.getByText('Project', { exact: true })).toHaveCount(0);

  await selectView('Completed');
  await expect(window.getByText('Project', { exact: true })).toBeVisible();
  await window.getByLabel('Toggle First child').uncheck();

  await selectView('Active');
  await expect(window.getByText('Project', { exact: true })).toBeVisible();
  await assertProjectState('- [ ] Project', '- [ ] First child', '- [x] Second child');
});

test('refreshes Renderer after reminder and settings events', async () => {
  await fs.writeFile(
    path.join(dataDirectory, 'reminders.md'),
    '## Updated\n- [ ] Reloaded item\n',
    'utf8'
  );
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.send('reminders:changed');
  });
  await expect(window.getByText('Reloaded item', { exact: true })).toBeVisible();

  const settingsPath = path.join(dataDirectory, 'settings.json');
  const settings = JSON.parse(await fs.readFile(settingsPath, 'utf8'));
  settings.window.backgroundColor = '#123456';
  await fs.writeFile(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');

  await window.evaluate(() => window.desktopReminder.settings.reload());
  await expect.poll(() => window.locator('html').evaluate((element) => (
    element.style.getPropertyValue('--background-color')
  ))).toBe('#123456');
});

test('closes the Task Document list when the user clicks elsewhere on the card', async () => {
  await window.getByRole('button', { name: 'Edit' }).click();
  await expect(window.locator('#task-document-menu')).toBeVisible();

  await window.locator('#content').click({ position: { x: 4, y: 4 } });

  await expect(window.locator('#task-document-menu')).toBeHidden();
});

test('closes the Task Document list when the user clicks its non-file area', async () => {
  await window.getByRole('button', { name: 'Edit' }).click();
  const taskDocumentMenu = window.locator('#task-document-menu');
  await expect(taskDocumentMenu).toBeVisible();

  await taskDocumentMenu.click({ position: { x: 2, y: 8 } });

  await expect(taskDocumentMenu).toBeHidden();
});

test('closes the Task Document list when Desktop Reminder loses focus', async () => {
  await window.getByRole('button', { name: 'Edit' }).click();
  await expect(window.locator('#task-document-menu')).toBeVisible();

  await window.evaluate(() => window.dispatchEvent(new Event('blur')));

  await expect(window.locator('#task-document-menu')).toBeHidden();
});

test('selects all open directly and exposes only low-frequency More commands', async () => {
  await selectView('All open');

  await expect(window.getByRole('button', { name: 'All open' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(window.getByText('Future item', { exact: true })).toBeVisible();
  await expect(window.getByText('Completed item', { exact: true })).toHaveCount(0);

  await window.getByRole('button', { name: 'More commands' }).click();
  const moreMenu = window.locator('#more-menu');
  await expect(moreMenu.getByRole('menuitem')).toHaveText([
    'Reload reminders',
    'Reload settings',
    'Exit'
  ]);
});

test('does not display a schedule anchor for completed recurring tasks', async () => {
  await selectView('Completed');

  await expect(window.getByText('Completed recurring item', { exact: true })).toBeVisible();
  await expect(window.locator('.reminder-schedule-anchor')).toHaveCount(0);
});

test('groups Completed items by date by default and retains a type choice during the session', async () => {
  await expect(window.locator('#completed-grouping-container')).toBeHidden();

  await selectView('Completed');
  const groupingToggle = window.locator('#completed-grouping-toggle');
  await expect(groupingToggle).toHaveText('By date');
  await expect(window.getByRole('heading').allTextContents()).resolves.toEqual([
    '2026-08-05',
    '2026-08-04'
  ]);

  await groupingToggle.click();
  const groupingMenu = window.locator('#completed-grouping-menu');
  await expect(groupingMenu.getByRole('menuitem')).toHaveText(['By date', 'By type']);
  await groupingMenu.getByRole('menuitem', { name: 'By type' }).click();
  await expect(groupingToggle).toHaveText('By type');
  await expect(window.getByRole('heading').allTextContents()).resolves.toEqual(['Work']);

  await selectView('Active');
  await expect(window.locator('#completed-grouping-container')).toBeHidden();
  await selectView('Completed');
  await expect(groupingToggle).toHaveText('By type');
});

test('keeps Completed controls and grouping menu inside the minimum-width card', async () => {
  await application.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setSize(260, 300);
  });
  await selectView('Completed');

  const cardBox = await window.locator('#card').boundingBox();
  for (const selector of ['#edit-reminders', '#view-toggle', '#completed-grouping-toggle', '#more-actions']) {
    const controlBox = await window.locator(selector).boundingBox();
    assert.ok(controlBox.x >= cardBox.x);
    assert.ok(controlBox.x + controlBox.width <= cardBox.x + cardBox.width);
  }

  await window.locator('#completed-grouping-toggle').click();
  const groupingMenuBox = await window.locator('#completed-grouping-menu').boundingBox();
  assert.ok(groupingMenuBox.x >= cardBox.x);
  assert.ok(groupingMenuBox.x + groupingMenuBox.width <= cardBox.x + cardBox.width);
});

async function selectView(label) {
  await window.locator('#view-toggle').click();
  await window.locator('#view-menu').getByRole('menuitem', { name: label }).click();
}

async function assertProjectState(...expectedLines) {
  const markdown = await fs.readFile(path.join(dataDirectory, 'reminders.md'), 'utf8');
  for (const expectedLine of expectedLines) {
    assert.match(markdown, new RegExp(escapeRegularExpression(expectedLine)));
  }
}

function escapeRegularExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function writeFixtureData(directory) {
  await fs.writeFile(path.join(directory, 'reminders.md'), [
    '## Work',
    '- [ ] Active item [start::2020-01-01]',
    '- [ ] Future item [start::2099-01-01]',
    '- [ ] Recurring item [start::2026-08-14] [repeat::workday]',
    '- [ ] Invalid recurring item [start::2020-01-01] [start::2020-01-02] [repeat::week]',
    '- [x] Completed item [completion::2026-08-04]',
    '- [x] Completed recurring item [completion::2026-08-05] [start::2026-08-14] [repeat::week]',
    '- [ ] Project',
    '    - [ ] First child',
    '    - [ ] Second child',
    ''
  ].join('\n'), 'utf8');
  await fs.mkdir(path.join(directory, 'tasks'));
  await fs.link(
    path.join(directory, 'reminders.md'),
    path.join(directory, 'tasks', 'reminders.md')
  );

  await fs.writeFile(path.join(directory, 'settings.json'), `${JSON.stringify({
    window: {
      defaultWidth: 360,
      defaultHeight: 480,
      minimumWidth: 260,
      minimumHeight: 180,
      initialPosition: 'bottom-right',
      screenMargin: 24,
      backgroundColor: '#DCE6F2',
      backgroundOpacity: 0.45,
      cornerRadius: 24,
      outerPadding: 18
    },
    text: {
      fontFamily: 'Segoe UI',
      itemFontSize: 15,
      itemColor: '#40516B',
      groupFontSize: 17,
      groupColor: '#29405F',
      groupFontWeight: 650
    },
    layout: { groupSpacing: 18, itemSpacing: 8, checkboxTextSpacing: 10 },
    checkbox: { size: 18, accentColor: '#4A79B8', hoverColor: '#315F9E' },
    emptyState: {
      activeTitle: 'All done',
      activeMessage: 'No active reminders',
      allOpenTitle: 'All clear',
      allOpenMessage: 'No open reminders',
      completedTitle: 'No completed items',
      completedMessage: 'There are no completed reminders'
    },
    editor: { command: 'C:\\Notepad++\\notepad++.exe' },
    shortcut: { show: 'F24' }
  }, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(directory, 'state.json'), '{}\n', 'utf8');
  await fs.writeFile(
    path.join(directory, 'china-workdays.json'),
    '["2026-08-17","2026-08-18"]\n',
    'utf8'
  );
}
