import { createTaskViewState } from './task-view-state.mjs';
import { operationErrorMessages } from './error-code-catalog.mjs';

/**
 * Mounts the frontend without a production host or import-time DOM effects.
 * @param {{backend: import('./backend-contract').DesktopReminderBackend,
 * preferences: {current: ReturnType<typeof import('./frontend-preferences.mjs').createFrontendPreferences>},
 * root?: Document}} options
 */
export function mountDesktopReminder({ backend, preferences, root = document }) {
  const document = root;
  const window = document.defaultView;
  const reminderApi = backend;
  const subscriptions = [];
  const listeners = [];
  let disposed = false;
  let openMenuTrigger = null;
  let editMenuRequest = 0;
  let requestFailed = false;
  let externalLinksEnabled = true;
  let activeOperationErrorCode = null;
  let currentSettings = preferences.current;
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
  const requestStatus = document.querySelector('#request-status');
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
  const taskViewState = createTaskViewState({
    reminders: reminderApi.reminders,
    onSelectionChanged: ({ view, completedGrouping }) => {
      updateViewToggle(view);
      updateCompletedGroupingControls(view, completedGrouping);
    },
    onOperationErrorChanged: presentOperationError,
    onRender: renderReminders,
    onRequestFailed: presentRequestFailure,
    onRequestStateChanged: ({ loading, reloading }) => {
      if (disposed) {
        return;
      }
      content.setAttribute('aria-busy', String(loading || reloading));
      if (!requestFailed) {
        requestStatus.hidden = !loading && !reloading;
        requestStatus.textContent = reloading ? 'Reloading…' : loading ? 'Loading…' : '';
      }
    }
  });

  subscriptions.push(
    reminderApi.events.onSettingsChanged(() => {
      applySettings(preferences.current);
      runCommand('Unable to apply frontend settings.', async () => {
        await refreshExternalLinkAvailability();
        await taskViewState.load();
      }, console.error);
    }),
    reminderApi.events.onRemindersChanged(() => (
      runCommand('Unable to refresh reminders.', () => taskViewState.remindersChanged(), console.error)
    )),
    reminderApi.events.onViewChanged((view) => (
      runCommand('Unable to load the selected view.', () => taskViewState.changeView(view), console.error)
    )),
    reminderApi.events.onOperationError((error) => {
      if (error?.code === 'EXTERNAL_LINK_OPEN_FAILED') {
        externalLinksEnabled = false;
      }
      return runCommand(
        'Unable to recover reminders.',
        () => taskViewState.showOperationError(error),
        console.error
      );
    })
  );

  listen(dismissOperationErrorButton, 'click', taskViewState.dismissOperationError);

  listen(editButton, 'click', async () => {
    const willOpen = taskDocumentMenu.hidden;
    closeMenus();
    if (!willOpen) {
      return;
    }
    const request = editMenuRequest;

    editButton.disabled = true;
    try {
      const taskDocumentNames = await reminderApi.app.listTaskDocuments();
      if (disposed || request !== editMenuRequest) {
        return;
      }
      taskDocumentMenu.replaceChildren(...taskDocumentNames.map((name) => createTaskDocumentMenuItem(name)));
      if (taskDocumentNames.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'menu-empty';
        empty.textContent = 'No Task Documents';
        taskDocumentMenu.append(empty);
      }
      openMenu(taskDocumentMenu, editButton);
    } catch (error) {
      console.error('Unable to list Task Documents.', error);
      void taskViewState.showOperationError(
        { code: 'TASK_DOCUMENT_LIST_FAILED', documentNames: [] },
        { reload: false }
      );
    } finally {
      editButton.disabled = false;
    }
  });

  listen(taskDocumentMenu, 'click', async (event) => {
    const button = event.target.closest('button[data-task-document-name]');
    if (!button) {
      closeMenus();
      return;
    }

    closeMenus({ restoreFocus: true });
    await runCommand('Unable to open the Task Document editor.',
      () => reminderApi.app.openReminderEditor(button.dataset.taskDocumentName));
  });

  listen(viewToggle, 'click', () => {
    toggleMenu(viewMenu, viewToggle);
  });

  listen(viewMenu, 'click', async (event) => {
    const button = event.target.closest('button[data-view]');
    if (!button) {
      return;
    }

    closeMenus({ restoreFocus: true });
    await runCommand('Unable to change reminder view.',
      () => reminderApi.reminders.changeView(button.dataset.view));
  });

  listen(moreButton, 'click', () => toggleMenu(moreMenu, moreButton));

  listen(moreMenu, 'click', async (event) => {
    const button = event.target.closest('button[data-command]');
    if (!button) {
      return;
    }

    closeMenus({ restoreFocus: true });
    if (button.dataset.command === 'reload-reminders') {
      await runCommand('Unable to reload reminders.', () => taskViewState.reload(), console.error);
      return;
    }
    await runCommand('Unable to run reminder command.', async () => {
      if (button.dataset.command === 'reload-settings') {
        await reminderApi.settings.reload();
        applySettings(preferences.current);
        await runCommand('Unable to load reminders after settings.', () => taskViewState.load(), console.error);
      } else if (button.dataset.command === 'exit') {
        await reminderApi.app.exit();
      }
    });
  });

  listen(completedGroupingToggle, 'click', () => {
    toggleMenu(completedGroupingMenu, completedGroupingToggle);
  });

  listen(completedGroupingMenu, 'click', async (event) => {
    const button = event.target.closest('button[data-grouping]');
    if (!button) {
      return;
    }

    closeMenus({ restoreFocus: true });
    await runCommand('Unable to change Completed grouping.',
      () => taskViewState.changeCompletedGrouping(button.dataset.grouping), console.error);
  });

  listen(document, 'click', (event) => {
    if (!event.target.closest('.card-menu-container')) {
      closeMenus();
    }
  });

  listen(document, 'keydown', (event) => {
    if (event.key === 'Tab' && taskNoteDialog) {
      keepTaskNoteFocus(event);
      return;
    }
    if (event.key === 'Escape') {
      if (closeTaskNoteDialog()) {
        event.preventDefault();
        return;
      }
      if (openMenuTrigger) {
        event.preventDefault();
        closeMenus({ restoreFocus: true });
      }
      return;
    }
    if (openMenuTrigger) {
      if (event.key === 'Tab') {
        closeMenus({ restoreFocus: true });
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const menu = [taskDocumentMenu, viewMenu, completedGroupingMenu, moreMenu]
          .find((candidate) => !candidate.hidden);
        const buttons = [...menu.querySelectorAll('button:not(:disabled)')];
        if (buttons.length === 0) {
          return;
        }
        const index = buttons.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0
          : event.key === 'End' ? buttons.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        event.preventDefault();
        buttons[next].focus();
      }
    }
  });

  listen(window, 'blur', () => closeMenus());

  listen(document, 'contextmenu', (event) => {
    event.preventDefault();
    runCommand('Unable to open the application context menu.',
      () => reminderApi.app.openContextMenu());
  }, { capture: true });

  async function initialize() {
    try {
      await reminderApi.settings.get();
      applySettings(preferences.current);
    } catch (error) {
      presentRequestFailure();
      throw error;
    }
    await refreshExternalLinkAvailability();
    await taskViewState.load();
  }

  async function refreshExternalLinkAvailability() {
    let available;
    try {
      available = await reminderApi.app.checkExternalLinkAvailability();
    } catch (error) {
      console.error('Unable to check the configured link browser.', error);
      available = false;
    }

    externalLinksEnabled = available;
    if (!available) {
      if (activeOperationErrorCode !== 'SETTINGS_RELOAD_FAILED') {
        void taskViewState.showOperationError(
          { code: 'EXTERNAL_LINK_OPEN_FAILED', documentNames: [] },
          { reload: false }
        );
      }
    } else if (activeOperationErrorCode === 'EXTERNAL_LINK_OPEN_FAILED') {
      taskViewState.dismissOperationError();
    }
  }

  function renderReminders(reminderView, { view, errorReference }) {
    if (disposed) {
      return;
    }
    requestFailed = false;
    requestStatus.hidden = true;
    content.inert = false;
    const focusedCheckbox = document.activeElement.closest?.('.reminder-item input');
    const focusedIndex = [...content.querySelectorAll('input')].indexOf(focusedCheckbox);
    const focusedReference = focusedCheckbox?.closest('.reminder-item')?.dataset;
    const scrollTop = content.scrollTop;
    closeTaskNoteDialog({ restoreFocus: false });
    content.replaceChildren();
    reminderInputId = 0;

    for (const item of reminderView.ungroupedItems) {
      content.append(createReminderItem(item, errorReference));
    }

    for (const group of reminderView.groups) {
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = group.title;
      section.append(heading);

      for (const item of group.items) {
        section.append(createReminderItem(item, errorReference));
      }

      content.append(section);
    }

    if (content.childElementCount === 0) {
      content.append(createEmptyState(view));
    }
    content.scrollTop = scrollTop;
    if (focusedCheckbox) {
      const inputs = [...content.querySelectorAll('input')];
      const matching = inputs.find((input) => {
        const reference = input.closest('.reminder-item').dataset;
        return reference.taskDocumentName === focusedReference.taskDocumentName
          && reference.lineNumber === focusedReference.lineNumber;
      });
      (matching || inputs[Math.min(focusedIndex, inputs.length - 1)])?.focus({ preventScroll: true });
    }
  }

  function updateViewToggle(currentView) {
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

  function updateCompletedGroupingControls(currentView, completedGrouping) {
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
    if (willOpen) {
      openMenu(menu, button);
    }
  }

  function openMenu(menu, button) {
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    openMenuTrigger = button;
    (menu.querySelector('button[aria-current="true"]') || menu.querySelector('button'))?.focus();
  }

  function createTaskDocumentMenuItem(name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.role = 'menuitem';
    button.dataset.taskDocumentName = name;
    button.textContent = name;
    return button;
  }

  function closeMenus({ restoreFocus = false } = {}) {
    editMenuRequest += 1;
    taskDocumentMenu.hidden = true;
    viewMenu.hidden = true;
    completedGroupingMenu.hidden = true;
    moreMenu.hidden = true;
    editButton.setAttribute('aria-expanded', 'false');
    viewToggle.setAttribute('aria-expanded', 'false');
    completedGroupingToggle.setAttribute('aria-expanded', 'false');
    moreButton.setAttribute('aria-expanded', 'false');
    if (restoreFocus && openMenuTrigger?.isConnected) {
      openMenuTrigger.focus();
    }
    openMenuTrigger = null;
  }

  function createReminderItem(item, errorReference) {
    const isMainTask = item.taskType === 'main-task';
    const container = document.createElement('div');
    container.className = `reminder-item${item.taskType ? ` ${item.taskType}` : ''}`;
    if (!isMainTask) {
      container.title = item.reference.taskDocumentName;
      container.dataset.taskDocumentName = item.reference.taskDocumentName;
      container.dataset.lineNumber = String(item.reference.lineNumber);
    }
    if (isOperationErrorTarget(item.reference, errorReference)) {
      container.classList.add('operation-error-target');
    }

    const text = document.createElement('span');
    text.className = 'reminder-item-text';

    if (isMainTask) {
      const mainTaskText = createTaskText(item.text);
      text.append(mainTaskText.element);
      if (hasTaskNote(item)) {
        text.append(createTaskNoteTrigger(item, mainTaskText.visibleText));
      }
      container.append(text);
      return container;
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `reminder-checkbox-${++reminderInputId}`;
    checkbox.checked = item.completed;
    const taskText = createTaskText(item.text, checkbox);
    checkbox.setAttribute('aria-label', `Toggle ${taskText.visibleText}`);
    checkbox.addEventListener('change', async () => {
      checkbox.disabled = true;
      try {
        await taskViewState.toggle(item.reference);
      } catch (error) {
        checkbox.checked = item.completed;
        console.error('Unable to toggle reminder.', error);
      } finally {
        checkbox.disabled = false;
      }
    });

    text.append(taskText.element);
    if (hasTaskNote(item)) {
      text.append(createTaskNoteTrigger(item, taskText.visibleText));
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

  function createTaskText(value, checkbox = null, { interactiveLinks = true } = {}) {
    const fragment = document.createDocumentFragment();
    const links = window.desktopReminderLinks.findSimpleMarkdownLinks(value);
    let cursor = 0;
    let visibleText = '';

    for (const link of links) {
      const plainText = value.slice(cursor, link.start);
      appendTaskTextSegment(fragment, plainText, checkbox);
      visibleText += plainText;

      if (interactiveLinks) {
        const anchor = document.createElement('a');
        anchor.className = 'task-text-link';
        anchor.href = link.url;
        anchor.title = link.url;
        anchor.setAttribute('aria-description', link.url);
        anchor.textContent = link.label;
        anchor.setAttribute('aria-disabled', String(!externalLinksEnabled));
        if (!externalLinksEnabled) {
          anchor.tabIndex = -1;
        }
        anchor.addEventListener('auxclick', (event) => {
          event.preventDefault();
          event.stopPropagation();
        });
        anchor.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!externalLinksEnabled) {
            return;
          }
          void reminderApi.app.openExternalLink(link.url).catch((error) => {
            console.error('Unable to request external link opening.', error);
            externalLinksEnabled = false;
            void runCommand(
              'Unable to refresh reminders after link failure.',
              () => taskViewState.showOperationError({ code: 'EXTERNAL_LINK_OPEN_FAILED', documentNames: [] })
            );
          });
        });
        fragment.append(anchor);
      } else {
        const label = document.createElement('span');
        label.textContent = link.label;
        fragment.append(label);
      }

      visibleText += link.label;
      cursor = link.end;
    }

    const plainText = value.slice(cursor);
    appendTaskTextSegment(fragment, plainText, checkbox);
    visibleText += plainText;
    return { element: fragment, visibleText };
  }

  function appendTaskTextSegment(parent, value, checkbox) {
    if (!value) {
      return;
    }
    if (!checkbox) {
      parent.append(document.createTextNode(value));
      return;
    }
    const label = document.createElement('label');
    label.className = 'reminder-item-label';
    label.htmlFor = checkbox.id;
    label.textContent = value;
    parent.append(label);
  }

  function hasTaskNote(item) {
    return item.taskType !== 'sub-task'
      && Array.isArray(item.note?.paragraphs)
      && item.note.paragraphs.length > 0
      && item.note.paragraphs.every((paragraph) => typeof paragraph === 'string');
  }

  function createTaskNoteTrigger(item, visibleText = item.text) {
    const trigger = document.createElement('button');
    trigger.className = 'task-note-trigger';
    trigger.type = 'button';
    trigger.title = 'View task note';
    trigger.setAttribute('aria-label', `View note for ${visibleText}`);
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
    title.append(createTaskText(item.text, null, { interactiveLinks: false }).element);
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

  function createEmptyState(view) {
    const emptyState = document.createElement('section');
    emptyState.className = 'empty-state';

    const title = document.createElement('h2');
    title.textContent = currentSettings.emptyState[`${view}Title`];
    const message = document.createElement('p');
    message.textContent = currentSettings.emptyState[`${view}Message`];

    emptyState.append(title, message);
    return emptyState;
  }

  function presentOperationError(error) {
    if (disposed) {
      return;
    }
    if (error === null) {
      activeOperationErrorCode = null;
      operationError.hidden = true;
      operationErrorMessage.textContent = '';
      return;
    }

    const { code, documentNames } = error;
    activeOperationErrorCode = code;
    const message = operationErrorMessages[code] || '操作失败，请检查 Terminal 日志。';
    operationErrorMessage.textContent = documentNames.length > 0
      ? `[${code}] ${message} ${documentNames.join('、')}`
      : `[${code}] ${message}`;
    operationError.hidden = false;
  }

  function isOperationErrorTarget(reference, errorReference) {
    return reference !== undefined
      && errorReference !== null
      && reference.taskDocumentName === errorReference.taskDocumentName
      && reference.lineNumber === errorReference.lineNumber
      && reference.expectedCompleted === errorReference.expectedCompleted;
  }

  function applySettings(settings) {
    if (disposed) {
      return;
    }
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

  function listen(target, name, listener, options) {
    target.addEventListener(name, listener, options);
    listeners.push(() => target.removeEventListener(name, listener, options));
  }

  function reportRequestFailure(message, error) {
    console.error(message, error);
    presentRequestFailure();
  }

  function presentRequestFailure() {
    if (disposed) {
      return;
    }
    requestFailed = true;
    content.inert = true;
    requestStatus.hidden = false;
    requestStatus.textContent = '更新失败，当前内容未确认。请 Reload。';
    void taskViewState.showOperationError(
      { code: 'FRONTEND_REQUEST_FAILED', documentNames: [] },
      { reload: false }
    );
  }

  async function runCommand(message, command, onFailure = reportRequestFailure) {
    try {
      await command();
    } catch (error) {
      onFailure(message, error);
    }
  }

  const ready = initialize();

  return {
    ready,
    dispose() {
      disposed = true;
      closeTaskNoteDialog({ restoreFocus: false });
      subscriptions.forEach((unsubscribe) => unsubscribe());
      listeners.forEach((remove) => remove());
    }
  };
}
