const vm = require('node:vm');

function assertPreloadHandlers(preloadSource, handlers) {
  const channels = new Set();
  let bridge;
  const electron = {
    contextBridge: {
      exposeInMainWorld(_name, api) {
        bridge = api;
      }
    },
    ipcRenderer: {
      invoke(channel) {
        channels.add(channel);
        return Promise.resolve();
      }
    }
  };
  vm.runInNewContext(preloadSource, {
    require(name) {
      if (name !== 'electron') {
        throw new Error(`Unexpected preload dependency: ${name}`);
      }
      return electron;
    }
  }, { filename: 'preload.js' });

  for (const [group, methods] of Object.entries(bridge)) {
    if (group === 'events') {
      continue;
    }
    for (const method of Object.values(methods)) {
      method();
    }
  }
  const missing = [...channels].filter((channel) => typeof handlers[channel] !== 'function');
  if (missing.length > 0) {
    throw new Error(`Missing preload IPC handlers: ${missing.sort().join(', ')}`);
  }
}

function createOrderingIpcHandlers(harness) {
  function pending(kind, fields) {
    return new Promise((resolve, reject) => harness.pending.push({ kind, ...fields, resolve, reject }));
  }

  function unsupportedHostAction(channel) {
    throw new Error(`Unsupported ordering-harness host action: ${channel}`);
  }

  return {
    'settings:get': () => harness.settings,
    'settings:reload': () => harness.holdSettings ? pending('settings', {}) : harness.settings,
    'reminders:load': (_event, view, completedGrouping) => harness.holdLoads
      ? pending('load', { view, completedGrouping })
      : harness.views[view],
    'reminders:toggle': (_event, view, reference, completedGrouping) => (
      pending('toggle', { view, reference, completedGrouping })
    ),
    'reminders:reload': (_event, completedGrouping) => pending('reload', { completedGrouping }),
    'reminders:change-view': (_event, view) => {
      harness.window.webContents.send('view:changed', view);
      return view;
    },
    'app:check-external-link-availability': () => true,
    'app:list-task-documents': () => ['work.md'],
    'app:open-context-menu': () => unsupportedHostAction('app:open-context-menu'),
    'app:open-reminder-editor': () => unsupportedHostAction('app:open-reminder-editor'),
    'app:open-external-link': () => unsupportedHostAction('app:open-external-link'),
    'app:exit': () => unsupportedHostAction('app:exit')
  };
}

module.exports = { assertPreloadHandlers, createOrderingIpcHandlers };
