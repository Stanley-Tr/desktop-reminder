import { createFixtureState, projectFixture } from './fake-fixtures.mjs';

export const FAKE_SCENARIOS = Object.freeze([
  'normal', 'empty', 'long-content', 'loading', 'partial-error',
  'toggle-error', 'load-rejection', 'reload-error', 'editor-error', 'settings-error',
  'links', 'link-error', 'browser-unavailable'
]);

const VIEWS = ['active', 'completed', 'upcoming', 'inbox'];

/**
 * Browser-only scripted backend. Zero latency still yields asynchronously; loading has a 600ms floor.
 * onHostCommand receives development commands, never launches an editor or browser.
 * The controller resets fixture mutations, retains the selected view, and emits changed only on use.
 * Pending reads/writes retain their old fixtures, so they cannot mutate a freshly selected scenario.
 * partial-error announces its initial partial read once on settings.reload, never on load.
 * @returns {{backend: import('./backend-contract').DesktopReminderBackend, setScenario: (name: string) => void}}
 */
export function createFakeBackend({ scenario = 'normal', latency = 0, onHostCommand = () => {} } = {}) {
  validateScenario(scenario);
  if (typeof latency !== 'number' || !Number.isFinite(latency) || latency < 0) {
    throw new TypeError('Fake latency must be a finite nonnegative number.');
  }
  if (typeof onHostCommand !== 'function') {
    throw new TypeError('Host command recorder must be a function.');
  }

  let state = createFixtureState(scenario);
  let currentView = 'active';
  let partialErrorPending = scenario === 'partial-error';
  const listeners = {
    remindersChanged: new Set(), settingsChanged: new Set(),
    viewChanged: new Set(), operationError: new Set()
  };

  const subscribe = (event, callback) => {
    if (typeof callback !== 'function') {
      throw new TypeError('Event callback must be a function.');
    }
    // Separate registrations of the same callback have independent disposers.
    const listener = { callback };
    listeners[event].add(listener);
    return () => { listeners[event].delete(listener); };
  };
  const emit = (event, payload) => {
    for (const { callback } of [...listeners[event]]) {
      if (payload === undefined) callback();
      else callback(copy(payload));
    }
  };
  const wait = () => new Promise((resolve) => {
    setTimeout(resolve, Math.max(latency, scenario === 'loading' ? 600 : 0));
  });
  const recoveryView = (view, grouping, source = state) => copy(projectFixture(source, view, grouping));
  const partialError = () => ({ code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['unavailable.md'] });

  const backend = {
    reminders: {
      async load(view, grouping = 'date') {
        validateView(view);
        validateGrouping(grouping);
        const source = state;
        const selectedScenario = scenario;
        await wait();
        if (selectedScenario === 'load-rejection') {
          throw Object.assign(new Error('The scripted reminder read failed.'), { code: 'REMINDER_LOAD_FAILED' });
        }
        return recoveryView(view, grouping, source);
      },
      async reload(grouping = 'date') {
        validateGrouping(grouping);
        const source = state;
        const selectedScenario = scenario;
        const selectedView = currentView;
        await wait();
        const result = recoveryView(selectedView, grouping, source);
        if (source !== state) return result;
        if (selectedScenario === 'reload-error' || selectedScenario === 'load-rejection') {
          emit('operationError', { code: 'REMINDER_LOAD_FAILED', documentNames: ['work.md'] });
        } else if (selectedScenario === 'partial-error') {
          emit('operationError', partialError());
        } else {
          emit('remindersChanged');
        }
        return result;
      },
      async toggle(view, reference, grouping = 'date') {
        validateView(view);
        validateGrouping(grouping);
        validateReference(reference);
        const target = {
          taskDocumentName: reference.taskDocumentName,
          lineNumber: reference.lineNumber,
          expectedCompleted: reference.expectedCompleted
        };
        const source = state;
        const selectedScenario = scenario;
        await wait();
        const record = source.records.find((candidate) => (
          candidate.taskDocumentName === target.taskDocumentName
          && candidate.lineNumber === target.lineNumber
        ));
        if (!record || record.completed !== target.expectedCompleted) {
          throw new RangeError('The reminder reference no longer matches the fixture state.');
        }
        if (selectedScenario === 'toggle-error') {
          const result = recoveryView(view, grouping, source);
          if (source === state) emit('operationError', { code: 'REMINDER_TOGGLE_FAILED', reference: target });
          return result;
        }
        if (record.weeklyDates && !record.completed) {
          // Only the two predefined week advances are scripted; no arbitrary calendar calculation.
          if (record.weeklyStep === record.weeklyDates.length - 1) {
            const result = recoveryView(view, grouping, source);
            if (source === state) emit('operationError', { code: 'REMINDER_TOGGLE_FAILED', reference: target });
            return result;
          }
          record.weeklyStep += 1;
          record.openView = 'upcoming';
        } else {
          record.completed = !record.completed;
          if (record.completed) record.completionDate = '2026-11-06';
          else delete record.completionDate;
        }
        return recoveryView(view, grouping, source);
      },
      async changeView(view) {
        validateView(view);
        await wait();
        currentView = view;
        emit('viewChanged', view);
        return view;
      }
    },
    settings: {
      async get() {
        await wait();
        if (scenario === 'settings-error') {
          emit('operationError', { code: 'SETTINGS_RELOAD_FAILED' });
        } else if (partialErrorPending) {
          partialErrorPending = false;
          emit('operationError', partialError());
        }
      },
      async reload() {
        await wait();
        emit('settingsChanged');
        if (scenario === 'settings-error') {
          emit('operationError', { code: 'SETTINGS_RELOAD_FAILED' });
        } else if (partialErrorPending) {
          partialErrorPending = false;
          emit('operationError', partialError());
        }
      }
    },
    app: {
      async listTaskDocuments() {
        await wait();
        return [...state.documents];
      },
      async openReminderEditor(name) {
        validateDocumentName(name);
        await wait();
        if (!state.documents.includes(name)) {
          throw new RangeError('Unknown fixture Task Document.');
        }
        if (scenario === 'editor-error') {
          emit('operationError', { code: 'REMINDER_EDITOR_OPEN_FAILED' });
          return;
        }
        await onHostCommand({ type: 'open-reminder-editor', taskDocumentName: name });
      },
      async checkExternalLinkAvailability() {
        await wait();
        return scenario !== 'browser-unavailable';
      },
      async openExternalLink(url) {
        if (typeof url !== 'string') {
          throw new TypeError('External link URL must be a string.');
        }
        await wait();
        if (scenario === 'link-error') {
          emit('operationError', { code: 'EXTERNAL_LINK_OPEN_FAILED' });
          return;
        }
        await onHostCommand({ type: 'open-external-link', url });
      },
      async openContextMenu() {
        await wait();
        await onHostCommand({ type: 'open-context-menu' });
      },
      async exit() {
        await wait();
        await onHostCommand({ type: 'exit' });
      }
    },
    events: {
      onRemindersChanged: (callback) => subscribe('remindersChanged', callback),
      onSettingsChanged: (callback) => subscribe('settingsChanged', callback),
      onViewChanged: (callback) => subscribe('viewChanged', callback),
      onOperationError: (callback) => subscribe('operationError', callback)
    }
  };

  function setScenario(name) {
    validateScenario(name);
    const previousLinkAvailability = scenario !== 'browser-unavailable';
    scenario = name;
    state = createFixtureState(name);
    partialErrorPending = name === 'partial-error';
    emit('remindersChanged');
    if (previousLinkAvailability !== (scenario !== 'browser-unavailable')) {
      emit('settingsChanged');
    }
  }

  return { backend, setScenario };
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function validateScenario(scenario) {
  if (!FAKE_SCENARIOS.includes(scenario)) {
    throw new TypeError('Unknown fake backend scenario.');
  }
}

function validateView(view) {
  if (!VIEWS.includes(view)) {
    throw new TypeError('Reminder view must be active, completed, upcoming, or inbox.');
  }
}

function validateGrouping(grouping) {
  if (grouping !== 'date' && grouping !== 'type') {
    throw new TypeError('Completed reminder grouping must be date or type.');
  }
}

function validateDocumentName(name) {
  if (globalThis.desktopReminderTaskDocumentName) {
    globalThis.desktopReminderTaskDocumentName.assertValidTaskDocumentName(name, 'Invalid Task Document name.');
    return;
  }
  if (typeof name !== 'string'
    || name.length <= 3
    || name === '.'
    || name === '..'
    || /[\\/:]/.test(name)
    || /[\u0000-\u001f]/.test(name)
    || !name.toLowerCase().endsWith('.md')) {
    throw new TypeError('Invalid Task Document name.');
  }
}

function validateReference(reference) {
  if (!reference || typeof reference !== 'object') {
    throw new TypeError('Invalid reminder reference.');
  }
  validateDocumentName(reference.taskDocumentName);
  if (!Number.isInteger(reference.lineNumber) || reference.lineNumber < 1
    || typeof reference.expectedCompleted !== 'boolean') {
    throw new TypeError('Invalid reminder reference.');
  }
}
