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
const card = document.querySelector('#card');
let currentView = 'active';
let operationErrorReference = null;
let completedGrouping = 'date';
let reminderRequestVersion = 0;
let reminderInputId = 0;
let taskNoteDialog = null;
let taskNoteTrigger = null;
let taskNoteDialogTitleId = 0;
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
  if (event.key === 'Tab' && taskNoteDialog) {
    keepTaskNoteFocus(event);
    return;
  }
  if (event.key === 'Escape') {
    if (closeTaskNoteDialog()) {
      event.preventDefault();
      return;
    }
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
  closeTaskNoteDialog({ restoreFocus: false });
  content.replaceChildren();
  reminderInputId = 0;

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
  const container = document.createElement('div');
  container.className = `reminder-item${item.taskType ? ` ${item.taskType}` : ''}`;
  if (!isMainTask) {
    container.title = item.reference.taskDocumentName;
  }
  if (isOperationErrorTarget(item.reference)) {
    container.classList.add('operation-error-target');
  }

  const text = document.createElement('span');
  text.className = 'reminder-item-text';

  if (isMainTask) {
    text.textContent = item.text;
    if (hasTaskNote(item)) {
      text.append(createTaskNoteTrigger(item));
    }
    container.append(text);
    return container;
  }

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = `reminder-checkbox-${++reminderInputId}`;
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

  const label = document.createElement('label');
  label.className = 'reminder-item-label';
  label.htmlFor = checkbox.id;
  label.textContent = item.text;
  text.append(label);
  if (hasTaskNote(item)) {
    text.append(createTaskNoteTrigger(item));
  }

  const date = item.displayDate || item.scheduleAnchor;
  if (date) {
    const displayedDate = document.createElement('span');
    displayedDate.className = 'reminder-schedule-anchor';
    displayedDate.textContent = date;
    const dateLabel = document.createElement('label');
    dateLabel.className = 'reminder-item-date-label';
    dateLabel.htmlFor = checkbox.id;
    dateLabel.append(document.createTextNode(' '), displayedDate);
    text.append(dateLabel);
  }
  container.append(checkbox, text);
  return container;
}

function hasTaskNote(item) {
  return item.taskType !== 'sub-task'
    && Array.isArray(item.note?.paragraphs)
    && item.note.paragraphs.length > 0
    && item.note.paragraphs.every((paragraph) => typeof paragraph === 'string');
}

function createTaskNoteTrigger(item) {
  const trigger = document.createElement('button');
  trigger.className = 'task-note-trigger';
  trigger.type = 'button';
  trigger.title = 'View task note';
  trigger.setAttribute('aria-label', `View note for ${item.text}`);
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    openTaskNoteDialog(item, trigger);
  });

  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('viewBox', '0 0 12 14');
  const page = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  page.setAttribute('d', 'M2 1.5h5L10 4.5v8H2z');
  const fold = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  fold.setAttribute('d', 'M7 1.5v3h3');
  icon.append(page, fold);
  trigger.append(icon);
  return trigger;
}

function openTaskNoteDialog(item, trigger) {
  closeTaskNoteDialog({ restoreFocus: false });

  const backdrop = document.createElement('div');
  backdrop.className = 'task-note-dialog-backdrop';
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeTaskNoteDialog();
    }
  });

  const dialog = document.createElement('section');
  dialog.className = 'task-note-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const titleId = `task-note-dialog-title-${++taskNoteDialogTitleId}`;
  dialog.setAttribute('aria-labelledby', titleId);

  const header = document.createElement('header');
  header.className = 'task-note-dialog-header';
  const heading = document.createElement('div');
  heading.className = 'task-note-dialog-heading';
  const title = document.createElement('h2');
  title.className = 'task-note-dialog-title';
  title.id = titleId;
  title.textContent = item.text;
  const description = document.createElement('p');
  description.className = 'task-note-dialog-description';
  description.textContent = 'Task Note';
  heading.append(title, description);

  const closeButton = document.createElement('button');
  closeButton.className = 'task-note-dialog-close';
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close task note');
  closeButton.append(createTaskNoteCloseIcon());
  closeButton.addEventListener('click', closeTaskNoteDialog);
  header.append(heading, closeButton);

  const dialogContent = document.createElement('article');
  dialogContent.className = 'task-note-dialog-content';
  for (const paragraphText of item.note.paragraphs) {
    const paragraph = document.createElement('p');
    paragraph.className = 'task-note-dialog-paragraph';
    paragraph.textContent = paragraphText;
    dialogContent.append(paragraph);
  }
  dialogContent.scrollTop = 0;

  dialog.append(header, dialogContent);
  backdrop.append(dialog);
  card.append(backdrop);
  taskNoteDialog = backdrop;
  taskNoteTrigger = trigger;
  closeButton.focus();
}

function closeTaskNoteDialog({ restoreFocus = true } = {}) {
  if (!taskNoteDialog) {
    return false;
  }

  const trigger = taskNoteTrigger;
  taskNoteDialog.remove();
  taskNoteDialog = null;
  taskNoteTrigger = null;
  if (restoreFocus && trigger?.isConnected) {
    trigger.focus();
  }
  return true;
}

function keepTaskNoteFocus(event) {
  const focusable = [...taskNoteDialog.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )].filter((element) => element.tabIndex >= 0);
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }

  const first = focusable[0];
  const last = focusable.at(-1);
  const activeElement = document.activeElement;
  const focusIsOutsideDialog = !taskNoteDialog.contains(activeElement);
  if (focusIsOutsideDialog || (!event.shiftKey && activeElement === last)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && activeElement === first) {
    event.preventDefault();
    last.focus();
  }
}

function createTaskNoteCloseIcon() {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('viewBox', '0 0 24 24');
  for (const pathData of ['m7 7 10 10', 'm17 7-10 10']) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    icon.append(path);
  }
  return icon;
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
