const reminderApi = window.desktopReminder;
const content = document.querySelector('#content');
const editButton = document.querySelector('#edit-reminders');
const viewToggle = document.querySelector('#view-toggle');
const viewMenu = document.querySelector('#view-menu');
const completedGroupingContainer = document.querySelector('#completed-grouping-container');
const completedGroupingToggle = document.querySelector('#completed-grouping-toggle');
const completedGroupingMenu = document.querySelector('#completed-grouping-menu');
const moreButton = document.querySelector('#more-actions');
const moreMenu = document.querySelector('#more-menu');
const operationError = document.querySelector('#operation-error');
const operationErrorMessage = document.querySelector('#operation-error-message');
const dismissOperationErrorButton = document.querySelector('#dismiss-operation-error');
let currentView = 'active';
let operationErrorReference = null;
const prototypeMode = new URLSearchParams(window.location.search).get('prototype');
let prototypeGrouping = 'date';
const views = [
  { value: 'active', label: 'Active' },
  { value: 'all-open', label: 'All open' },
  { value: 'completed', label: 'Completed' }
];

reminderApi.events.onSettingsChanged((settings) => {
  applySettings(settings);
  loadReminders();
});
reminderApi.events.onRemindersChanged(async () => {
  clearOperationError(true);
  if (prototypeMode === 'completed-date-grouping' && currentView === 'completed') {
    renderCompletedGroupingPrototype();
  } else {
    await loadReminders();
  }
});
reminderApi.events.onViewChanged((view) => {
  currentView = view;
  updateViewToggle();
  if (prototypeMode === 'completed-date-grouping') {
    updateCompletedGroupingPrototypeControls();
    if (currentView === 'completed') {
      renderCompletedGroupingPrototype();
      return;
    }
  }
  loadReminders();
});
reminderApi.events.onOperationError(showOperationError);

dismissOperationErrorButton.addEventListener('click', clearOperationError);

editButton.addEventListener('click', async () => {
  editButton.disabled = true;

  try {
    await reminderApi.app.openReminderEditor();
  } catch (error) {
    console.error('Unable to open the reminder editor.', error);
  } finally {
    editButton.disabled = false;
  }
});

viewToggle.addEventListener('click', async () => {
  toggleMenu(viewMenu, viewToggle);
});

completedGroupingToggle.addEventListener('click', () => {
  toggleMenu(completedGroupingMenu, completedGroupingToggle);
});

completedGroupingMenu.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-grouping]');
  if (!button) {
    return;
  }

  prototypeGrouping = button.dataset.grouping;
  closeMenus();
  renderCompletedGroupingPrototype();
});

viewMenu.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-view]');
  if (!button) {
    return;
  }

  closeMenus();
  try {
    await reminderApi.reminders.changeView(button.dataset.view);
  } catch (error) {
    console.error('Unable to change reminder view.', error);
  }
});

moreButton.addEventListener('click', () => toggleMenu(moreMenu, moreButton));

moreMenu.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-command]');
  if (!button) {
    return;
  }

  closeMenus();
  try {
    if (button.dataset.command === 'reload-reminders') {
      await reminderApi.reminders.reload();
    } else if (button.dataset.command === 'reload-settings') {
      applySettings(await reminderApi.settings.reload());
      await loadReminders();
    } else if (button.dataset.command === 'exit') {
      await reminderApi.app.exit();
    }
  } catch (error) {
    console.error('Unable to run reminder command.', error);
  }
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.card-menu-container')) {
    closeMenus();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMenus();
  }
});

document.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  reminderApi.app.openContextMenu()
    .catch((error) => console.error('Unable to open the application context menu.', error));
}, { capture: true });

async function initialize() {
  applySettings(await reminderApi.settings.reload());
  await loadReminders();
}

async function loadReminders() {
  const reminderView = await reminderApi.reminders.load(currentView);
  renderReminders(reminderView);
}

function renderReminders(reminderView) {
  content.replaceChildren();
  document.querySelector('.confirmation-overlay')?.remove();

  for (const item of reminderView.ungroupedItems) {
    content.append(createReminderItem(item));
  }

  for (const group of reminderView.groups) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = group.title;
    section.append(heading);

    for (const item of group.items) {
      section.append(createReminderItem(item));
    }

    content.append(section);
  }

  if (content.childElementCount === 0) {
    content.append(createEmptyState());
  }
}

function updateViewToggle() {
  viewToggle.textContent = views.find((view) => view.value === currentView).label;
  viewToggle.disabled = false;
  viewMenu.replaceChildren(...views.map((view) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.role = 'menuitem';
    button.dataset.view = view.value;
    button.textContent = view.label;
    if (view.value === currentView) {
      button.setAttribute('aria-current', 'true');
    }
    return button;
  }));
}

function toggleMenu(menu, button) {
  const willOpen = menu.hidden;
  closeMenus();
  menu.hidden = !willOpen;
  button.setAttribute('aria-expanded', String(willOpen));
}

function closeMenus() {
  viewMenu.hidden = true;
  completedGroupingMenu.hidden = true;
  moreMenu.hidden = true;
  viewToggle.setAttribute('aria-expanded', 'false');
  completedGroupingToggle.setAttribute('aria-expanded', 'false');
  moreButton.setAttribute('aria-expanded', 'false');
}

function createReminderItem(item) {
  const label = document.createElement('label');
  label.className = `reminder-item${item.taskType ? ` ${item.taskType}` : ''}`;
  if (isOperationErrorTarget(item.reference)) {
    label.classList.add('operation-error-target');
  }

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = item.completed;
  checkbox.setAttribute('aria-label', `Toggle ${item.text}`);
  checkbox.addEventListener('change', async () => {
    checkbox.disabled = true;
    if (item.taskType === 'main-task') {
      await handleMainTaskToggle(item);
      return;
    }

    const reminderView = await reminderApi.reminders.toggle(currentView, item.reference);
    renderReminders(reminderView);
  });

  const text = document.createElement('span');
  text.className = 'reminder-item-text';
  text.textContent = item.text;

  if (item.scheduleAnchor) {
    const scheduleAnchor = document.createElement('span');
    scheduleAnchor.className = 'reminder-schedule-anchor';
    scheduleAnchor.textContent = item.scheduleAnchor;
    text.append(document.createTextNode(' '), scheduleAnchor);
  }

  label.append(checkbox, text);
  return label;
}

function createPrototypeReminderItem(text, taskType) {
  const label = document.createElement('label');
  label.className = `reminder-item${taskType ? ` ${taskType}` : ''}`;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = true;
  checkbox.disabled = true;
  checkbox.setAttribute('aria-label', `Completed prototype item: ${text}`);

  const itemText = document.createElement('span');
  itemText.className = 'reminder-item-text';
  itemText.textContent = text;

  label.append(checkbox, itemText);
  return label;
}

function renderCompletedGroupingPrototype() {
  const groups = prototypeGrouping === 'date'
    ? [
      { title: '2026-08-26', items: [['Release notes'], ['Project follow-up', 'main-task'], ['Prepare screenshots', 'sub-task'], ['Send review link', 'sub-task']] },
      { title: '2026-08-25', items: [['Update reminder examples']] },
      { title: 'No recorded date', items: [['Historical completed item']] }
    ]
    : [
      { title: 'Work', items: [['Release notes'], ['Project follow-up', 'main-task'], ['Prepare screenshots', 'sub-task'], ['Send review link', 'sub-task']] },
      { title: 'Personal', items: [['Update reminder examples'], ['Historical completed item']] }
    ];

  content.replaceChildren();
  const caption = document.createElement('p');
  caption.className = 'prototype-caption';
  caption.textContent = 'PROTOTYPE - Completed grouping; checkboxes are disabled.';
  content.append(caption);

  for (const group of groups) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = group.title;
    section.append(heading, ...group.items.map(([text, taskType]) => createPrototypeReminderItem(text, taskType)));
    content.append(section);
  }

  completedGroupingToggle.textContent = `By ${prototypeGrouping}`;
  completedGroupingMenu.replaceChildren(...['date', 'type'].map((grouping) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.role = 'menuitem';
    button.dataset.grouping = grouping;
    button.textContent = `By ${grouping}`;
    if (grouping === prototypeGrouping) {
      button.setAttribute('aria-current', 'true');
    }
    return button;
  }));
}

function updateCompletedGroupingPrototypeControls() {
  completedGroupingContainer.hidden = currentView !== 'completed';
  if (completedGroupingContainer.hidden) {
    completedGroupingMenu.hidden = true;
    completedGroupingToggle.setAttribute('aria-expanded', 'false');
  }
}

async function handleMainTaskToggle(item) {
  const result = await reminderApi.reminders.toggleMainTask(currentView, item.reference, false);
  if (result.confirmationRequired) {
    showMainTaskConfirmation(item);
    return;
  }
  renderReminders(result);
}

function showMainTaskConfirmation(item) {
  const overlay = document.createElement('div');
  overlay.className = 'confirmation-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'confirmation-title');

  const dialog = document.createElement('section');
  dialog.className = 'confirmation-dialog';
  const title = document.createElement('h2');
  title.id = 'confirmation-title';
  title.textContent = 'Complete task?';
  const message = document.createElement('p');
  message.textContent = `This will complete ${item.text} and its unfinished sub-tasks.`;
  const actions = document.createElement('div');
  actions.className = 'confirmation-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  const confirm = document.createElement('button');
  confirm.type = 'button';
  confirm.className = 'confirm';
  confirm.textContent = 'Confirm';

  cancel.addEventListener('click', () => loadReminders());
  confirm.addEventListener('click', async () => {
    cancel.disabled = true;
    confirm.disabled = true;
    const reminderView = await reminderApi.reminders.toggleMainTask(currentView, item.reference, true);
    renderReminders(reminderView);
  });

  actions.append(cancel, confirm);
  dialog.append(title, message, actions);
  overlay.append(dialog);
  document.querySelector('#card').append(overlay);
  confirm.focus();
}

function createEmptyState() {
  const emptyState = document.createElement('section');
  emptyState.className = 'empty-state';

  const title = document.createElement('h2');
  title.textContent = currentSettings.emptyState[`${viewSettingPrefix()}Title`];
  const message = document.createElement('p');
  message.textContent = currentSettings.emptyState[`${viewSettingPrefix()}Message`];

  emptyState.append(title, message);
  return emptyState;
}

function showOperationError(operationErrorPayload) {
  const code = typeof operationErrorPayload?.code === 'string'
    ? operationErrorPayload.code
    : 'OPERATION_FAILED';
  operationErrorReference = isReminderReference(operationErrorPayload?.reference)
    ? operationErrorPayload.reference
    : null;
  const message = window.operationErrorMessages[code] || '操作失败，请检查 Terminal 日志。';
  operationErrorMessage.textContent = `[${code}] ${message}`;
  operationError.hidden = false;
  loadReminders();
}

function clearOperationError(clearTarget = false) {
  operationError.hidden = true;
  operationErrorMessage.textContent = '';
  if (clearTarget) {
    operationErrorReference = null;
  }
}

function isOperationErrorTarget(reference) {
  return operationErrorReference !== null
    && reference.lineNumber === operationErrorReference.lineNumber
    && reference.expectedCompleted === operationErrorReference.expectedCompleted;
}

function isReminderReference(reference) {
  return Number.isInteger(reference?.lineNumber)
    && reference.lineNumber > 0
    && typeof reference.expectedCompleted === 'boolean';
}

function viewSettingPrefix() {
  return currentView === 'all-open' ? 'allOpen' : currentView;
}

let currentSettings;

function applySettings(settings) {
  currentSettings = settings;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--background-color', settings.window.backgroundColor);
  rootStyle.setProperty('--background-opacity', settings.window.backgroundOpacity);
  rootStyle.setProperty('--corner-radius', `${settings.window.cornerRadius}px`);
  rootStyle.setProperty('--outer-padding', `${settings.window.outerPadding}px`);
  rootStyle.setProperty('--font-family', settings.text.fontFamily);
  rootStyle.setProperty('--item-font-size', `${settings.text.itemFontSize}px`);
  rootStyle.setProperty('--item-color', settings.text.itemColor);
  rootStyle.setProperty('--group-font-size', `${settings.text.groupFontSize}px`);
  rootStyle.setProperty('--group-color', settings.text.groupColor);
  rootStyle.setProperty('--group-font-weight', settings.text.groupFontWeight);
  rootStyle.setProperty('--group-spacing', `${settings.layout.groupSpacing}px`);
  rootStyle.setProperty('--item-spacing', `${settings.layout.itemSpacing}px`);
  rootStyle.setProperty('--checkbox-text-spacing', `${settings.layout.checkboxTextSpacing}px`);
  rootStyle.setProperty('--checkbox-size', `${settings.checkbox.size}px`);
  rootStyle.setProperty('--checkbox-accent-color', settings.checkbox.accentColor);
  rootStyle.setProperty('--checkbox-hover-color', settings.checkbox.hoverColor);
}

updateViewToggle();
if (prototypeMode === 'completed-date-grouping') {
  document.title = 'PROTOTYPE - Completed date grouping';
  moreButton.disabled = true;
  editButton.disabled = true;
  initialize()
    .then(updateCompletedGroupingPrototypeControls)
    .catch((error) => console.error('Unable to initialize Completed grouping prototype.', error));
} else {
  initialize().catch((error) => console.error('Unable to initialize renderer.', error));
}
