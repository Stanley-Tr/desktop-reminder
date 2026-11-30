const path = require('node:path');
const { _electron: electron, expect, test } = require('@playwright/test');

const root = path.resolve(__dirname, '..', '..');
let application;
let window;

test.beforeEach(async () => {
  application = await electron.launch({
    executablePath: require('electron'),
    args: [path.join(root, 'scripts', 'frontend-preview.cjs')]
  });
  window = await application.firstWindow();
  await expect(window.getByLabel('Toggle Review the daily plan')).toBeVisible();
});

test.afterEach(async () => {
  await application?.close();
});

test('runs the real frontend without production preload, Node, IPC or user data', async () => {
  expect(await window.evaluate(() => ({
    bridge: typeof window.desktopReminder,
    require: typeof require,
    ipc: typeof ipcRenderer
  }))).toEqual({ bridge: 'undefined', require: 'undefined', ipc: 'undefined' });
  for (const view of ['Completed', 'Upcoming', 'Inbox', 'Active']) {
    await selectView(view);
    await expect(window.locator('.reminder-item').first()).toBeVisible();
    await expect(window.locator('#view-toggle')).toHaveText(view);
  }
  await selectView('Completed');
  await window.locator('#completed-grouping-toggle').click();
  await window.getByRole('menuitem', { name: 'By type' }).click();
  await expect(window.locator('#completed-grouping-toggle')).toHaveText('By type');
});

test('ordinary completion and restoration use the fake contract, not frontend business rules', async () => {
  await expect(window.getByLabel('Toggle Review the daily plan')).not.toBeChecked();
  // Completion removes this input, so assert the resulting view rather than its detached checked state.
  await window.getByLabel('Toggle Review the daily plan').click();
  await expect(window.getByLabel('Toggle Review the daily plan')).toHaveCount(0);
  await selectView('Completed');
  await expect(window.getByLabel('Toggle Review the daily plan')).toBeChecked();
  await window.getByLabel('Toggle Review the daily plan').click();
  await expect(window.getByLabel('Toggle Review the daily plan')).toHaveCount(0);
  await selectView('Active');
  await expect(window.getByLabel('Toggle Review the daily plan')).not.toBeChecked();
});

test('renders and opens task links without changing checkbox or Task Note behavior', async () => {
  await chooseScenario('links');
  const firstLink = window.getByRole('link', { name: 'link-1', exact: true });
  const firstItem = window.locator('.reminder-item').filter({ has: firstLink });
  await expect(firstLink).toHaveAttribute('href', 'https://example.com/1/[start::2026-12-01]');
  await expect(firstLink).toHaveAttribute('title', 'https://example.com/1/[start::2026-12-01]');
  await expect(window.getByRole('link', { name: 'second-link' })).toBeVisible();
  await expect(window.getByRole('link', { name: 'release' })).toBeVisible();
  await expect(firstItem.getByRole('checkbox')).not.toBeChecked();

  await firstLink.hover();
  await expect(firstLink).toHaveAttribute('title', 'https://example.com/1/[start::2026-12-01]');
  await firstLink.click();
  await expect(window.locator('#preview-command'))
    .toHaveText('open-external-link: https://example.com/1/[start::2026-12-01]');
  await expect(firstItem.getByRole('checkbox')).not.toBeChecked();

  const secondLink = window.getByRole('link', { name: 'second-link' });
  await secondLink.focus();
  await window.keyboard.press('Enter');
  await expect(window.locator('#preview-command'))
    .toHaveText('open-external-link: https://example.com/second');
  await expect(firstItem.getByRole('checkbox')).not.toBeChecked();

  await window.locator('.task-note-trigger').first().click();
  const dialog = window.getByRole('dialog');
  await expect(dialog.locator('.task-note-dialog-title')).toHaveText('Review the daily plan link-1 and second-link');
  await expect(dialog.locator('.task-note-dialog-title a')).toHaveCount(0);
  await expect(dialog.locator('.task-note-dialog-content'))
    .toHaveText('Literal [note-link](https://example.com/note) Task Note text.');
  await window.keyboard.press('Escape');

  await firstItem.getByRole('checkbox').focus();
  await window.keyboard.press('Tab');
  await expect(firstLink).toBeFocused();
  await window.keyboard.press('Tab');
  await expect(window.getByRole('link', { name: 'second-link', exact: true })).toBeFocused();
  await window.keyboard.press('Enter');
  await expect(window.locator('#preview-command'))
    .toHaveText('open-external-link: https://example.com/second');

  await firstItem.locator('.reminder-item-label').first().click();
  await expect(firstItem).toHaveCount(0);

  await selectView('Upcoming');
  await expect(window.getByRole('link', { name: 'link-9' })).toBeVisible();
  await selectView('Inbox');
  await expect(window.getByRole('link', { name: 'link-10' })).toBeVisible();
  await selectView('Completed');
  await expect(window.getByRole('link', { name: 'link-11' })).toBeVisible();
});

test('disables links and reports unavailable or failed browser opening', async () => {
  await chooseScenario('browser-unavailable');
  await expect(window.locator('#operation-error-message')).toContainText('EXTERNAL_LINK_OPEN_FAILED');
  await expect(window.getByRole('link', { name: 'link-1', exact: true })).toHaveAttribute('aria-disabled', 'true');

  await chooseScenario('link-error');
  const link = window.getByRole('link', { name: 'link-1', exact: true });
  await expect(link).toHaveAttribute('aria-disabled', 'false');
  await link.click();
  await expect(window.locator('#operation-error-message')).toContainText('EXTERNAL_LINK_OPEN_FAILED');
  await expect(window.getByRole('link', { name: 'link-1', exact: true })).toHaveAttribute('aria-disabled', 'true');
});

test('existing menus support keyboard navigation and focus restoration without new shortcuts', async () => {
  await window.locator('#view-toggle').focus();
  await window.keyboard.press('Enter');
  await expect(window.getByRole('menuitem', { name: 'Active', exact: true })).toBeFocused();
  await window.keyboard.press('ArrowDown');
  await expect(window.getByRole('menuitem', { name: 'Completed', exact: true })).toBeFocused();
  await window.keyboard.press('End');
  await expect(window.getByRole('menuitem', { name: 'Inbox', exact: true })).toBeFocused();
  await window.keyboard.press('Escape');
  await expect(window.locator('#view-menu')).toBeHidden();
  await expect(window.locator('#view-toggle')).toBeFocused();
});

test('empty, loading and rejected reads are distinct, and scenario recovery clears the failure', async () => {
  await chooseScenario('empty');
  await expect(window.locator('.empty-state')).toBeVisible();
  await window.locator('#edit-reminders').click();
  await expect(window.locator('.menu-empty')).toHaveText('No Task Documents');
  await window.keyboard.press('Escape');
  await chooseScenario('loading');
  await expect(window.locator('#request-status')).toContainText('Loading');
  await expect(window.locator('#content')).toHaveAttribute('aria-busy', 'true');
  await expect(window.getByLabel('Toggle Review the daily plan')).toBeVisible();
  await expect(window.locator('#request-status')).toBeHidden();
  await chooseScenario('load-rejection');
  await expect(window.locator('#operation-error')).toContainText('FRONTEND_REQUEST_FAILED');
  await expect(window.locator('#request-status')).toContainText('未确认');
  expect(await window.locator('#content').evaluate((element) => element.inert)).toBe(true);
  await chooseScenario('normal');
  await expect(window.locator('#operation-error')).toBeHidden();
  await expect(window.locator('#request-status')).toBeHidden();
  expect(await window.locator('#content').evaluate((element) => element.inert)).toBe(false);
});

test('controlled toggle and reload failures retain actual recovery views and error semantics', async () => {
  await chooseScenario('toggle-error');
  await window.getByLabel('Toggle Review the daily plan').click();
  await expect(window.locator('.operation-error-target')).toContainText('Review the daily plan');
  await expect(window.getByLabel('Toggle Review the daily plan')).not.toBeChecked();
  await expect(window.locator('#operation-error')).toContainText('REMINDER_TOGGLE_FAILED');
  await chooseScenario('reload-error');
  await reload();
  await expect(window.locator('#operation-error')).toContainText('REMINDER_LOAD_FAILED');
  await expect(window.getByLabel('Toggle Review the daily plan')).toBeVisible();
  await chooseScenario('partial-error');
  await reload();
  await expect(window.locator('#operation-error')).toContainText('unavailable.md');
  await expect(window.getByLabel('Toggle Review the daily plan')).toBeVisible();
});

test('editor commands are recorded rather than executed, and editor/settings errors are visible', async () => {
  await window.locator('#edit-reminders').click();
  await window.getByRole('menuitem', { name: 'work.md', exact: true }).click();
  await expect(window.locator('#preview-command')).toHaveText('open-reminder-editor: work.md');
  await chooseScenario('editor-error');
  await window.locator('#edit-reminders').click();
  await window.getByRole('menuitem', { name: 'work.md', exact: true }).click();
  await expect(window.locator('#operation-error')).toContainText('REMINDER_EDITOR_OPEN_FAILED');
  await chooseScenario('settings-error');
  await window.locator('#more-actions').click();
  await window.getByRole('menuitem', { name: 'Reload settings' }).click();
  await expect(window.locator('#operation-error')).toContainText('SETTINGS_RELOAD_FAILED');
});

test('long content, notes and errors remain inside the default and minimum card sizes', async () => {
  await chooseScenario('long-content');
  for (const size of [{ width: 360, height: 520 }, { width: 260, height: 220 }]) {
    await window.setViewportSize(size);
    const content = window.locator('#content');
    expect(await content.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await window.getByRole('button', { name: /^View note for Review a deliberately/ }).click();
    await expect(window.getByRole('dialog')).toBeVisible();
    expect(await window.locator('.task-note-dialog-content')
      .evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await window.locator('.task-note-dialog-content').evaluate((element) => {
      const style = getComputedStyle(element);
      return element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    })).toBeGreaterThanOrEqual(24);
    await window.keyboard.press('Escape');
  }
  await chooseScenario('reload-error');
  await reload();
  expect(await window.evaluate(() => {
    const error = document.querySelector('#operation-error').getBoundingClientRect();
    const content = document.querySelector('#content').getBoundingClientRect();
    const controls = document.querySelector('.view-controls').getBoundingClientRect();
    return error.bottom <= content.top && content.bottom <= controls.top && content.height > 0;
  })).toBe(true);
});

test('unmounting removes event and DOM subscriptions, including presentation from pending reads', async () => {
  const result = await window.evaluate(async () => {
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    const { mountDesktopReminder } = await import('./renderer.mjs');
    const { createFrontendPreferences } = await import('./frontend-preferences.mjs');
    const { createFakeBackend } = await import('./fake-backend.mjs');
    const { backend } = createFakeBackend({ latency: 20 });
    const frontend = mountDesktopReminder({
      backend, preferences: { current: createFrontendPreferences() }
    });
    frontend.dispose();
    frontend.dispose();
    await frontend.ready;
    await backend.reminders.changeView('completed');
    document.querySelector('#view-toggle').click();
    return {
      view: document.querySelector('#view-toggle').textContent,
      menuHidden: document.querySelector('#view-menu').hidden
    };
  });
  expect(result).toEqual({ view: 'Active', menuHidden: true });
});

async function selectView(view) {
  await window.locator('#view-toggle').click();
  await window.getByRole('menuitem', { name: view, exact: true }).click();
}

async function chooseScenario(scenario) {
  await window.locator('#preview-scenario').selectOption(scenario);
}

async function reload() {
  await window.locator('#more-actions').click();
  await window.getByRole('menuitem', { name: 'Reload reminders' }).click();
}
