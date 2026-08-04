const reminderApi = window.desktopReminder;
const content = document.querySelector('#content');
const editButton = document.querySelector('#edit-reminders');
const viewToggle = document.querySelector('#view-toggle');
let currentView = 'active';

reminderApi.events.onSettingsChanged((settings) => {
  applySettings(settings);
  loadReminders();
});
reminderApi.events.onRemindersChanged(() => loadReminders());
reminderApi.events.onViewChanged((view) => {
  currentView = view;
  updateViewToggle();
  loadReminders();
});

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
  viewToggle.disabled = true;

  try {
    await reminderApi.reminders.changeView(currentView === 'active' ? 'completed' : 'active');
  } catch (error) {
    console.error('Unable to change reminder view.', error);
    viewToggle.disabled = false;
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
  viewToggle.textContent = currentView === 'active' ? 'Show completed items' : 'Show active items';
  viewToggle.disabled = false;
}

function createReminderItem(item) {
  const label = document.createElement('label');
  label.className = 'reminder-item';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = item.completed;
  checkbox.setAttribute('aria-label', `Toggle ${item.text}`);
  checkbox.addEventListener('change', async () => {
    checkbox.disabled = true;
    const reminderView = await reminderApi.reminders.toggle(currentView, item.reference);
    renderReminders(reminderView);
  });

  const text = document.createElement('span');
  text.textContent = item.text;

  label.append(checkbox, text);
  return label;
}

function createEmptyState() {
  const emptyState = document.createElement('section');
  emptyState.className = 'empty-state';

  const title = document.createElement('h2');
  title.textContent = currentView === 'active'
    ? currentSettings.emptyState.activeTitle
    : currentSettings.emptyState.completedTitle;
  const message = document.createElement('p');
  message.textContent = currentView === 'active'
    ? currentSettings.emptyState.activeMessage
    : currentSettings.emptyState.completedMessage;

  emptyState.append(title, message);
  return emptyState;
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

initialize().catch((error) => console.error('Unable to initialize renderer.', error));
