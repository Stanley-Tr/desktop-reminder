import { mountDesktopReminder } from './renderer.mjs';
import { createElectronBackend } from './electron-backend.mjs';
import { createFrontendPreferences } from './frontend-preferences.mjs';

let frontendMounted = false;

async function start() {
  const preferences = { current: createFrontendPreferences() };
  const scenario = new URLSearchParams(window.location.search).get('preview');
  let backend;
  let preview;
  if (scenario !== null) {
    if (window.desktopReminder) {
      throw new Error('Fake preview must not run with the production preload bridge.');
    }
    const { createFakeBackend, FAKE_SCENARIOS } = await import('./fake-backend.mjs');
    preview = createFakeBackend({
      scenario,
      onHostCommand: (command) => {
        document.querySelector('#preview-command').textContent = command.taskDocumentName
          ? `${command.type}: ${command.taskDocumentName}`
          : command.url ? `${command.type}: ${command.url}` : command.type;
      }
    });
    backend = preview.backend;
    addPreviewControls(FAKE_SCENARIOS, scenario, preview);
  } else {
    backend = createElectronBackend(window.desktopReminder, (next) => {
      preferences.current = next;
    });
  }

  const frontend = mountDesktopReminder({ backend, preferences });
  frontendMounted = true;
  window.addEventListener('pagehide', frontend.dispose, { once: true });
  await frontend.ready;
}

function addPreviewControls(scenarios, currentScenario, preview) {
  document.body.classList.add('preview-mode');
  const toolbar = document.createElement('div');
  toolbar.className = 'preview-toolbar';
  const label = document.createElement('label');
  label.textContent = 'Preview ';
  const select = document.createElement('select');
  select.id = 'preview-scenario';
  for (const scenario of scenarios) {
    const option = document.createElement('option');
    option.value = scenario;
    option.textContent = scenario;
    select.append(option);
  }
  select.value = currentScenario;
  select.addEventListener('change', () => {
    preview.setScenario(select.value);
  });
  label.append(select);
  const command = document.createElement('span');
  command.id = 'preview-command';
  command.setAttribute('role', 'status');
  toolbar.append(label, command);
  document.body.prepend(toolbar);
}

start().catch((error) => {
  console.error('Unable to initialize the frontend.', error);
  if (frontendMounted) {
    return;
  }
  const message = document.querySelector('#operation-error-message');
  if (!message.textContent) {
    message.textContent = '无法启动界面，请检查 Terminal 日志。';
    document.querySelector('#operation-error').hidden = false;
  }
});
