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
    env: { ...process.env, DESKTOP_REMINDER_DATA_DIR: dataDirectory }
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

test('offers exactly the four views in the required order', async () => {
  await window.locator('#view-toggle').click();
  await expect(window.locator('#view-menu').getByRole('menuitem')).toHaveText([
    'Active', 'Completed', 'Upcoming', 'Inbox'
  ]);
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
    .toContain('    - [x] Ready child [start::2000-01-01] [completion::2026-09-08]');
  await selectView('Completed');
  await expect(window.getByText('Project', { exact: true })).toBeVisible();
  await expect(window.getByText('Ready child', { exact: true })).toBeVisible();
});

async function selectView(label) {
  await window.locator('#view-toggle').click();
  await window.locator('#view-menu').getByRole('menuitem', { name: label }).click();
}

async function writeFixtureData(directory) {
  await fs.writeFile(path.join(directory, 'reminders.md'), [
    '## Work',
    '- [ ] Active item [start::2000-01-01]',
    '- [ ] Recurring active [start::2000-01-01] [repeat::week]',
    '- [ ] Upcoming item [start::2099-01-01]',
    '- [ ] Upcoming recurring [start::2099-01-02] [repeat::week]',
    '- [ ] Inbox item [start::invalid]',
    '- Project',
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
    shortcut: { show: 'F24' }
  })}\n`);
  await fs.writeFile(path.join(directory, 'state.json'), '{}\n');
  await fs.writeFile(path.join(directory, 'china-workdays.json'), '["2026-09-09"]\n');
}
