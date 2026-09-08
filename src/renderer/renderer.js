const reminderApi = window.desktopReminder;
const content = document.querySelector('#content');
const editButton = document.querySelector('#edit-reminders');
const taskDocumentMenu = document.querySelector('#task-document-menu');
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
let completedGrouping = 'date';
let reminderRequestVersion = 0;
const views = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'inbox', label: 'Inbox' }
];

reminderApi.events.onSettingsChanged((settings) => {
  applySettings(settings);
  loadReminders();
});
reminderApi.events.onRemindersChanged(async () => {
  clearOperationError(true);
  await loadReminders();
});
reminderApi.events.onViewChanged((view) => {
  currentView = view;
  updateViewToggle();
  updateCompletedGroupingControls();
  loadReminders();
});
reminderApi.events.onOperationError(showOperationError);

dismissOperationErrorButton.addEventListener('click', clearOperationError);

editButton.addEventListener('click', async () => {
  const willOpen = taskDocumentMenu.hidden;
  closeMenus();
  if (!willOpen) {
    return;
  }

  editButton.disabled = true;
  try {
    const taskDocumentNames = await reminderApi.app.listTaskDocuments();
    taskDocumentMenu.replaceChildren(...taskDocumentNames.map((name) => createTaskDocumentMenuItem(name)));
    taskDocumentMenu.hidden = false;
    editButton.setAttribute('aria-expanded', 'true');
  } catch (error) {
    console.error('Unable to list Task Documents.', error);
  } finally {
    editButton.disabled = false;
  }
});

taskDocumentMenu.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-task-document-name]');
  if (!button) {
    closeMenus();
    return;
  }

  closeMenus();
  try {
    await reminderApi.app.openReminderEditor(button.dataset.taskDocumentName);
  } catch (error) {
    console.error('Unable to open the Task Document editor.', error);
  }
});

viewToggle.addEventListener('click', async () => {
  toggleMenu(viewMenu, viewToggle);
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
      await reminderApi.reminders.reload(completedGrouping);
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

completedGroupingToggle.addEventListener('click', () => {
  toggleMenu(completedGroupingMenu, completedGroupingToggle);
});

completedGroupingMenu.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-grouping]');
  if (!button) {
    return;
  }

  completedGrouping = button.dataset.grouping;
  updateCompletedGroupingControls();
  closeMenus();
  loadReminders();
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

window.addEventListener('blur', closeMenus);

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
  const requestVersion = ++reminderRequestVersion;
  const reminderView = await reminderApi.reminders.load(currentView, completedGrouping);
  if (requestVersion === reminderRequestVersion) {
    renderReminders(reminderView);
  }
}

function renderReminders(reminderView) {
  content.replaceChildren();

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

function updateCompletedGroupingControls() {
  const visible = currentView === 'completed';
  completedGroupingContainer.hidden = !visible;
  completedGroupingToggle.textContent = `By ${completedGrouping}`;
  completedGroupingMenu.replaceChildren(...['date', 'type'].map((grouping) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.role = 'menuitem';
    button.dataset.grouping = grouping;
    button.textContent = `By ${grouping}`;
    if (grouping === completedGrouping) {
      button.setAttribute('aria-current', 'true');
    }
    return button;
  }));

  if (!visible) {
    completedGroupingMenu.hidden = true;
    completedGroupingToggle.setAttribute('aria-expanded', 'false');
  }
}

function toggleMenu(menu, button) {
  const willOpen = menu.hidden;
  closeMenus();
  menu.hidden = !willOpen;
  button.setAttribute('aria-expanded', String(willOpen));
}

function createTaskDocumentMenuItem(name) {
  const button = document.createElement('button');
  button.type = 'button';
  button.role = 'menuitem';
  button.dataset.taskDocumentName = name;
  button.textContent = name;
  return button;
}

function closeMenus() {
  taskDocumentMenu.hidden = true;
  viewMenu.hidden = true;
  completedGroupingMenu.hidden = true;
  moreMenu.hidden = true;
  editButton.setAttribute('aria-expanded', 'false');
  viewToggle.setAttribute('aria-expanded', 'false');
  completedGroupingToggle.setAttribute('aria-expanded', 'false');
  moreButton.setAttribute('aria-expanded', 'false');
}

function createReminderItem(item) {
  const isMainTask = item.taskType === 'main-task';
  const container = document.createElement(isMainTask ? 'div' : 'label');
  container.className = `reminder-item${item.taskType ? ` ${item.taskType}` : ''}`;
  if (!isMainTask) {
    container.title = item.reference.taskDocumentName;
  }
  if (isOperationErrorTarget(item.reference)) {
    container.classList.add('operation-error-target');
  }

  const text = document.createElement('span');
  text.className = 'reminder-item-text';
  text.textContent = item.text;

  if (isMainTask) {
    container.append(text);
    return container;
  }

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = item.completed;
  checkbox.setAttribute('aria-label', `Toggle ${item.text}`);
  checkbox.addEventListener('change', async () => {
    checkbox.disabled = true;
    const requestVersion = ++reminderRequestVersion;
    const reminderView = await reminderApi.reminders.toggle(
      currentView,
      item.reference,
      completedGrouping
    );
    renderMutationResult(requestVersion, reminderView);
  });

  const date = item.displayDate || item.scheduleAnchor;
  if (date) {
    const displayedDate = document.createElement('span');
    displayedDate.className = 'reminder-schedule-anchor';
    displayedDate.textContent = date;
    text.append(document.createTextNode(' '), displayedDate);
  }
  container.append(checkbox, text);
  return container;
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
  const documentNames = Array.isArray(operationErrorPayload?.documentNames)
    ? operationErrorPayload.documentNames.filter((name) => typeof name === 'string')
    : [];
  operationErrorMessage.textContent = documentNames.length > 0
    ? `[${code}] ${message} ${documentNames.join('、')}`
    : `[${code}] ${message}`;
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
  return reference !== undefined
    && operationErrorReference !== null
    && reference.taskDocumentName === operationErrorReference.taskDocumentName
    && reference.lineNumber === operationErrorReference.lineNumber
    && reference.expectedCompleted === operationErrorReference.expectedCompleted;
}

function renderMutationResult(requestVersion, reminderView) {
  if (requestVersion === reminderRequestVersion) {
    renderReminders(reminderView);
    return;
  }

  loadReminders();
}

function isReminderReference(reference) {
  return typeof reference?.taskDocumentName === 'string'
    && Number.isInteger(reference.lineNumber)
    && reference.lineNumber > 0
    && typeof reference.expectedCompleted === 'boolean';
}

function viewSettingPrefix() {
  return currentView;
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
updateCompletedGroupingControls();
initialize().catch((error) => console.error('Unable to initialize renderer.', error));
