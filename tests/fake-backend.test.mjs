import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createFakeBackend, FAKE_SCENARIOS } from '../src/renderer/fake-backend.mjs';

const views = ['active', 'completed', 'upcoming', 'inbox'];
const emptyView = { groups: [], ungroupedItems: [] };
const ordinaryReference = { taskDocumentName: 'work.md', lineNumber: 2, expectedCompleted: false };
const childReference = (lineNumber, expectedCompleted = false) => ({
  taskDocumentName: 'work.md', lineNumber, expectedCompleted
});
const allItems = (view) => [...view.ungroupedItems, ...view.groups.flatMap((group) => group.items)];
const tasks = (view) => allItems(view).filter((item) => item.reference);
const matches = (item, reference) => item.reference?.taskDocumentName === reference.taskDocumentName
  && item.reference.lineNumber === reference.lineNumber;
const findTask = (view, reference) => tasks(view).find((item) => matches(item, reference));

function assertViewShape(view) {
  assert.deepEqual(Object.keys(view).sort(), ['groups', 'ungroupedItems']);
  for (const group of view.groups) {
    assert.deepEqual(Object.keys(group).sort(), ['items', 'title']);
    assert.equal(typeof group.title, 'string');
    assert.ok(Array.isArray(group.items));
  }
  for (const item of allItems(view)) {
    assert.equal(typeof item.text, 'string');
    if (item.note) {
      assert.deepEqual(Object.keys(item.note), ['paragraphs']);
      assert.ok(item.note.paragraphs.every((paragraph) => typeof paragraph === 'string'));
    }
    if (item.taskType === 'main-task') {
      assert.equal('reference' in item, false);
      assert.equal('completed' in item, false);
    } else {
      assert.equal(typeof item.completed, 'boolean');
      assert.deepEqual(Object.keys(item.reference).sort(), [
        'expectedCompleted', 'lineNumber', 'taskDocumentName'
      ]);
      assert.ok(Number.isInteger(item.reference.lineNumber) && item.reference.lineNumber > 0);
      assert.equal(item.reference.expectedCompleted, item.completed);
    }
    for (const date of [item.displayDate, item.scheduleAnchor].filter(Boolean)) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    }
  }
}

test('factory exports the exact scenario list and keeps its controller outside the contract', () => {
  assert.deepEqual(FAKE_SCENARIOS, [
    'normal', 'empty', 'long-content', 'loading', 'partial-error',
    'toggle-error', 'load-rejection', 'reload-error', 'editor-error', 'settings-error',
    'links', 'link-error', 'browser-unavailable'
  ]);
  assert.ok(Object.isFrozen(FAKE_SCENARIOS));
  for (const scenario of FAKE_SCENARIOS) {
    const fake = createFakeBackend({ scenario });
    assert.deepEqual(Object.keys(fake).sort(), ['backend', 'setScenario']);
    assert.deepEqual(Object.keys(fake.backend).sort(), ['app', 'events', 'reminders', 'settings']);
    assert.deepEqual(Object.keys(fake.backend.reminders).sort(), ['changeView', 'load', 'reload', 'toggle']);
    assert.deepEqual(Object.keys(fake.backend.settings).sort(), ['get', 'reload']);
    assert.deepEqual(Object.keys(fake.backend.app).sort(), [
      'checkExternalLinkAvailability', 'exit', 'listTaskDocuments', 'openContextMenu',
      'openExternalLink', 'openReminderEditor'
    ]);
    assert.deepEqual(Object.keys(fake.backend.events).sort(), [
      'onOperationError', 'onRemindersChanged', 'onSettingsChanged', 'onViewChanged'
    ]);
  }
});

test('fake backend records link opening and models an unavailable browser', async () => {
  const commands = [];
  const { backend } = createFakeBackend({
    scenario: 'links',
    onHostCommand: (command) => commands.push(command)
  });
  const url = 'https://example.com/doc';

  assert.equal(await backend.app.checkExternalLinkAvailability(), true);
  await backend.app.openExternalLink(url);
  assert.deepEqual(commands, [{ type: 'open-external-link', url }]);

  const unavailable = createFakeBackend({ scenario: 'browser-unavailable' });
  assert.equal(await unavailable.backend.app.checkExternalLinkAvailability(), false);
});

test('declarations and fake modules contain no implementation or transport dependencies', async () => {
  const contract = await readFile(new URL('../src/renderer/backend-contract.d.ts', import.meta.url), 'utf8');
  assert.match(contract, /export interface DesktopReminderBackend/);
  assert.match(contract, /readonly onSettingsChanged: \(callback: \(\) => void\) => Unsubscribe/);
  assert.doesNotMatch(contract, /\b(?:import|ipc|channel|path|css|colors|spacing)\b/i);
  for (const name of ['fake-backend.mjs', 'fake-fixtures.mjs']) {
    const source = await readFile(new URL(`../src/renderer/${name}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /(?:node:|electron|require\(|\.\.\/(?:domain|application|infrastructure))/);
  }
});

test('normal fixtures cover all views, source duplicates, notes, and literal dates', async () => {
  const { backend } = createFakeBackend();
  assert.deepEqual(await backend.app.listTaskDocuments(), ['work.md', 'personal.md']);
  for (const view of views) {
    const result = await backend.reminders.load(view);
    assertViewShape(result);
    assert.ok(tasks(result).length > 0);
    assert.ok(allItems(result).some((item) => item.taskType === 'main-task' && item.note.paragraphs.length > 1));
  }
  const active = await backend.reminders.load('active');
  const duplicates = tasks(active).filter((item) => item.text === 'Send the project update');
  assert.deepEqual(duplicates.map((item) => item.reference.taskDocumentName), ['work.md', 'personal.md']);
  assert.equal(findTask(active, childReference(12)).scheduleAnchor, '2026-11-02');
  assert.equal(findTask(active, ordinaryReference).note.paragraphs.length, 2);
  const upcoming = await backend.reminders.load('upcoming');
  assert.deepEqual(upcoming.groups.map((group) => group.title), ['Work', 'Work']);
  assert.deepEqual(upcoming.groups[1].items.map((item) => item.displayDate), ['2026-11-12']);
  assert.equal(findTask(upcoming, childReference(22)).displayDate, '2026-11-10');
});

test('Completed defaults to date grouping and type grouping preserves source headings and order', async () => {
  const { backend } = createFakeBackend();
  const dates = await backend.reminders.load('completed');
  assert.deepEqual(dates, await backend.reminders.load('completed', 'date'));
  assert.deepEqual(dates.groups.map((group) => group.title), [
    '2026-11-06', '2026-11-05', '2026-11-04', 'No recorded date'
  ]);
  assert.deepEqual(dates.ungroupedItems, []);
  const types = await backend.reminders.load('completed', 'type');
  assert.deepEqual(types.groups.map((group) => group.title), ['Work', 'Home']);
  assert.deepEqual(types.groups[0].items.map((item) => item.text), [
    'Prepare the release', 'Draft the release summary', 'Archive the previous report'
  ]);
  assert.deepEqual(types.ungroupedItems.map((item) => item.text), ['An older completed reminder']);
  assert.deepEqual(await backend.reminders.load('active', 'date'), await backend.reminders.load('active', 'type'));
});

test('every empty view and grouping is an explicit valid projection, with no documents', async () => {
  const { backend } = createFakeBackend({ scenario: 'empty' });
  assert.deepEqual(await backend.app.listTaskDocuments(), []);
  for (const view of views) {
    for (const grouping of ['date', 'type']) {
      assert.deepEqual(await backend.reminders.load(view, grouping), emptyView);
    }
  }
  assert.deepEqual(await backend.reminders.reload(), emptyView);
  await assert.rejects(backend.app.openReminderEditor('work.md'), RangeError);
});

test('long-content contains long titles, source headings, Main context and multi-paragraph notes', async () => {
  const { backend } = createFakeBackend({ scenario: 'long-content' });
  const active = await backend.reminders.load('active');
  assertViewShape(active);
  assert.ok(findTask(active, ordinaryReference).text.length > 150);
  assert.ok(findTask(active, ordinaryReference).note.paragraphs[0].length > 500);
  assert.ok(active.groups.some((group) => group.title.length > 60));
  assert.ok(allItems(active).find((item) => item.taskType === 'main-task').note.paragraphs.length > 2);
});

test('returned views, nested notes, references and document lists cannot mutate fixture state', async () => {
  const { backend } = createFakeBackend();
  const original = await backend.reminders.load('active');
  const damaged = await backend.reminders.load('active');
  damaged.groups[0].title = 'Corrupted';
  damaged.groups[0].items[0].reference.taskDocumentName = 'wrong.md';
  damaged.ungroupedItems[0].text = 'Corrupted';
  damaged.ungroupedItems[0].note.paragraphs.splice(0);
  allItems(damaged).find((item) => item.taskType === 'main-task').note.paragraphs.push('Corrupted');
  const documents = await backend.app.listTaskDocuments();
  documents.splice(0);
  assert.deepEqual(await backend.reminders.load('active'), original);
  assert.deepEqual(await backend.app.listTaskDocuments(), ['work.md', 'personal.md']);
  assert.notEqual(original, await backend.reminders.load('active'));
});

test('ordinary toggles move to Completed and restoring preserves Inbox, Upcoming and source order', async () => {
  const { backend } = createFakeBackend();
  const initialActive = await backend.reminders.load('active');
  const returnedActive = await backend.reminders.toggle('active', ordinaryReference);
  assert.equal(findTask(returnedActive, ordinaryReference), undefined);
  const completed = findTask(await backend.reminders.load('completed'), ordinaryReference);
  assert.equal(completed.completed, true);
  assert.equal(completed.reference.expectedCompleted, true);
  assert.deepEqual(await backend.reminders.toggle('active', completed.reference), initialActive);

  for (const [view, reference] of [
    ['inbox', { taskDocumentName: 'personal.md', lineNumber: 2, expectedCompleted: false }],
    ['upcoming', childReference(30)]
  ]) {
    const initial = await backend.reminders.load(view);
    await backend.reminders.toggle(view, reference);
    const checked = findTask(await backend.reminders.load('completed', 'type'), reference);
    assert.equal(checked.completed, true);
    await backend.reminders.toggle('completed', checked.reference, 'type');
    assert.deepEqual(await backend.reminders.load(view), initial);
  }
});

test('duplicate task text toggles only the source-qualified reference and rejects stale references', async () => {
  const { backend } = createFakeBackend();
  const work = childReference(8);
  await backend.reminders.toggle('active', work);
  const personal = { ...work, taskDocumentName: 'personal.md' };
  assert.equal(findTask(await backend.reminders.load('active'), personal).completed, false);
  await assert.rejects(backend.reminders.toggle('active', work), RangeError);
});

test('plain Main context is shown once with matching children only and disappears with the last match', async () => {
  const { backend } = createFakeBackend();
  await backend.reminders.toggle('active', childReference(20));
  let active = await backend.reminders.load('active');
  assert.equal(allItems(active).filter((item) => item.taskType === 'main-task').length, 1);
  assert.deepEqual(tasks(active).filter((item) => item.taskType === 'sub-task').map((item) => item.text), [
    'Confirm the handoff'
  ]);
  await backend.reminders.toggle('active', childReference(21));
  active = await backend.reminders.load('active');
  assert.equal(allItems(active).some((item) => item.taskType === 'main-task'), false);

  const dates = await backend.reminders.load('completed');
  const treeGroup = dates.groups.find((group) => group.title === '2026-11-06');
  assert.deepEqual(treeGroup.items.slice(0, 4).map((item) => item.text), [
    'Prepare the release', 'Verify the checklist', 'Confirm the handoff', 'Draft the release summary'
  ]);
  assert.equal(dates.groups.filter((group) => group.items.some((item) => item.taskType === 'main-task')).length, 1);
  const main = treeGroup.items[0];
  assert.equal('reference' in main, false);
  assert.equal('completed' in main, false);
  await assert.rejects(backend.reminders.toggle('completed', main), TypeError);
  await backend.reminders.toggle('completed', childReference(20, true));
  assert.deepEqual(tasks(await backend.reminders.load('active')).filter((item) => item.taskType === 'sub-task')
    .map((item) => item.text), ['Verify the checklist']);
});

test('weekly fixture advances predefined dates without completing or adding completion history', async () => {
  const { backend } = createFakeBackend();
  const weekly = childReference(12);
  assert.equal(findTask(await backend.reminders.load('active'), weekly).scheduleAnchor, '2026-11-02');
  const active = await backend.reminders.toggle('active', weekly);
  assert.equal(findTask(active, weekly), undefined);
  let upcoming = findTask(await backend.reminders.load('upcoming'), weekly);
  assert.equal(upcoming.displayDate, '2026-11-09');
  assert.equal(upcoming.completed, false);
  assert.equal(upcoming.reference.expectedCompleted, false);
  await backend.reminders.toggle('upcoming', upcoming.reference);
  upcoming = findTask(await backend.reminders.load('upcoming'), weekly);
  assert.equal(upcoming.displayDate, '2026-11-16');
  assert.equal(upcoming.reference.expectedCompleted, false);
  assert.equal(findTask(await backend.reminders.load('completed'), weekly), undefined);
  const errors = [];
  backend.events.onOperationError((error) => errors.push(error));
  await backend.reminders.toggle('upcoming', upcoming.reference);
  assert.deepEqual(errors, [{ code: 'REMINDER_TOGGLE_FAILED', reference: weekly }]);
  assert.equal(findTask(await backend.reminders.load('upcoming'), weekly).displayDate, '2026-11-16');
});

test('load never emits errors or reminders changed, including controlled load rejections', async () => {
  const { backend } = createFakeBackend({ scenario: 'load-rejection' });
  const events = [];
  backend.events.onOperationError((error) => events.push(error));
  backend.events.onRemindersChanged(() => events.push('changed'));
  for (const view of views) {
    await assert.rejects(backend.reminders.load(view), { code: 'REMINDER_LOAD_FAILED' });
  }
  assert.deepEqual(events, []);
});

test('reload success and view change publish before resolution and honor the host-selected view', async () => {
  const { backend } = createFakeBackend();
  const order = [];
  backend.events.onViewChanged((view) => order.push(`view:${view}`));
  backend.events.onRemindersChanged(() => order.push('changed'));
  backend.events.onOperationError(() => order.push('error'));
  assert.equal(await backend.reminders.changeView('completed').then((view) => {
    order.push('change-resolved');
    return view;
  }), 'completed');
  await backend.reminders.load('inbox');
  const result = await backend.reminders.reload('type').then((view) => {
    order.push('reload-resolved');
    return view;
  });
  assert.deepEqual(result, await backend.reminders.load('completed', 'type'));
  assert.deepEqual(order, ['view:completed', 'change-resolved', 'changed', 'reload-resolved']);
});

test('toggle-error publishes its copied target before returning an unchanged recovery projection', async () => {
  const { backend } = createFakeBackend({ scenario: 'toggle-error' });
  const initial = await backend.reminders.load('active');
  const order = [];
  let received;
  backend.events.onOperationError((error) => {
    order.push('error');
    received = error;
    error.reference.taskDocumentName = 'corrupted.md';
  });
  const otherErrors = [];
  backend.events.onOperationError((error) => otherErrors.push(error));
  backend.events.onRemindersChanged(() => order.push('changed'));
  const reference = { ...ordinaryReference };
  const result = await backend.reminders.toggle('active', reference).then((view) => {
    order.push('resolved');
    return view;
  });
  assert.deepEqual(order, ['error', 'resolved']);
  assert.deepEqual(result, initial);
  assert.notEqual(received.reference, reference);
  assert.deepEqual(reference, ordinaryReference);
  assert.deepEqual(otherErrors, [{ code: 'REMINDER_TOGGLE_FAILED', reference: ordinaryReference }]);
});

test('reload-error publishes one operation error and no changed event, with a valid recovery view', async () => {
  const { backend } = createFakeBackend({ scenario: 'reload-error' });
  const order = [];
  const reads = [];
  backend.events.onOperationError((error) => {
    order.push(error.code);
    reads.push(backend.reminders.load('active'));
  });
  backend.events.onRemindersChanged(() => order.push('changed'));
  const result = await backend.reminders.reload().then((view) => {
    order.push('resolved');
    return view;
  });
  assertViewShape(result);
  await Promise.all(reads);
  assert.deepEqual(order, ['REMINDER_LOAD_FAILED', 'resolved']);
});

test('partial-error announces once during settings initialization, not in recovery loads', async () => {
  const { backend, setScenario } = createFakeBackend({ scenario: 'partial-error' });
  const errors = [];
  const reloads = [];
  backend.events.onOperationError((error) => {
    errors.push(error);
    reloads.push(backend.reminders.load('active'));
  });
  await backend.reminders.load('active');
  assert.deepEqual(errors, []);
  assert.equal(await backend.settings.reload(), undefined);
  await Promise.all(reloads);
  await backend.settings.reload();
  await backend.reminders.load('inbox');
  assert.deepEqual(errors, [{ code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['unavailable.md'] }]);
  assert.ok((await backend.app.listTaskDocuments()).includes('unavailable.md'));
  await backend.reminders.reload();
  await Promise.all(reloads);
  assert.equal(errors.length, 2);
  setScenario('partial-error');
  await backend.settings.reload();
  await Promise.all(reloads);
  assert.equal(errors.length, 3);
});

test('error document-name arrays are isolated between listeners and future events', async () => {
  const { backend } = createFakeBackend({ scenario: 'partial-error' });
  const errors = [];
  backend.events.onOperationError((error) => error.documentNames.splice(0));
  backend.events.onOperationError((error) => errors.push(error));
  await backend.settings.reload();
  await backend.reminders.reload();
  assert.deepEqual(errors, [
    { code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['unavailable.md'] },
    { code: 'TASK_DOCUMENT_LOAD_FAILED', documentNames: ['unavailable.md'] }
  ]);
});

test('settings-error returns void and publishes payload-free settings change then a stable error', async () => {
  const { backend } = createFakeBackend({ scenario: 'settings-error' });
  const order = [];
  backend.events.onSettingsChanged((...args) => {
    assert.deepEqual(args, []);
    order.push('settings');
  });
  backend.events.onOperationError((error) => order.push(error.code));
  const result = await backend.settings.reload().then((value) => {
    order.push('resolved');
    return value;
  });
  assert.equal(result, undefined);
  assert.deepEqual(order, ['settings', 'SETTINGS_RELOAD_FAILED', 'resolved']);
  assertViewShape(await backend.reminders.load('active'));
});

test('editor-error emits before void resolution without host commands or corrupting views', async () => {
  const commands = [];
  const { backend } = createFakeBackend({ scenario: 'editor-error', onHostCommand: (command) => commands.push(command) });
  const order = [];
  backend.events.onOperationError((error) => order.push(error.code));
  assert.equal(await backend.app.openReminderEditor('work.md').then((value) => {
    order.push('resolved');
    return value;
  }), undefined);
  assert.deepEqual(order, ['REMINDER_EDITOR_OPEN_FAILED', 'resolved']);
  assert.deepEqual(commands, []);
  assertViewShape(await backend.reminders.load('active'));
});

test('host commands are development records, await the recorder and return no data', async () => {
  const commands = [];
  const { backend } = createFakeBackend({
    async onHostCommand(command) {
      await Promise.resolve();
      commands.push(command);
    }
  });
  assert.equal(await backend.app.openReminderEditor('work.md'), undefined);
  assert.equal(await backend.app.openContextMenu(), undefined);
  assert.equal(await backend.app.exit(), undefined);
  assert.deepEqual(commands, [
    { type: 'open-reminder-editor', taskDocumentName: 'work.md' },
    { type: 'open-context-menu' },
    { type: 'exit' }
  ]);
  const rejected = createFakeBackend({ onHostCommand: () => { throw new Error('Recorder failed'); } }).backend;
  await assert.rejects(rejected.app.exit(), /Recorder failed/);
});

test('subscriptions validate callbacks synchronously and independent unsubscribers are idempotent', async () => {
  const { backend } = createFakeBackend();
  for (const subscribe of Object.values(backend.events)) {
    for (const invalid of [undefined, null, 0, 'callback', {}]) {
      assert.throws(() => subscribe(invalid), TypeError);
    }
  }
  let calls = 0;
  const callback = () => { calls += 1; };
  const first = backend.events.onRemindersChanged(callback);
  const second = backend.events.onRemindersChanged(callback);
  assert.equal(first(), undefined);
  assert.equal(first(), undefined);
  await backend.reminders.reload();
  assert.equal(calls, 1);
  second();
  await backend.reminders.reload();
  assert.equal(calls, 1);

  for (const [subscribe, trigger] of [
    [backend.events.onSettingsChanged, () => backend.settings.reload()],
    [backend.events.onViewChanged, () => backend.reminders.changeView('inbox')]
  ]) {
    const unsubscribe = subscribe(callback);
    unsubscribe();
    await trigger();
    assert.equal(calls, 1);
  }

  const failing = createFakeBackend({ scenario: 'toggle-error' }).backend;
  const unsubscribeError = failing.events.onOperationError(callback);
  unsubscribeError();
  unsubscribeError();
  await failing.reminders.toggle('active', ordinaryReference);
  assert.equal(calls, 1);
});

test('invalid views, groupings, documents and references reject instead of silently falling back', async () => {
  const { backend } = createFakeBackend();
  const errors = [];
  backend.events.onOperationError((error) => errors.push(error));
  for (const view of [undefined, null, '', 'Active', 'missing', {}]) {
    await assert.rejects(backend.reminders.load(view), TypeError);
    await assert.rejects(backend.reminders.changeView(view), TypeError);
    await assert.rejects(backend.reminders.toggle(view, ordinaryReference), TypeError);
  }
  for (const grouping of [null, '', 'DATE', 'missing', {}]) {
    await assert.rejects(backend.reminders.load('active', grouping), TypeError);
    await assert.rejects(backend.reminders.reload(grouping), TypeError);
    await assert.rejects(backend.reminders.toggle('active', ordinaryReference, grouping), TypeError);
  }
  for (const name of [undefined, null, '', 'work.txt', '..\\work.md', '../work.md', 'a\u0000.md']) {
    await assert.rejects(backend.app.openReminderEditor(name), TypeError);
    await assert.rejects(backend.reminders.toggle('active', { ...ordinaryReference, taskDocumentName: name }), TypeError);
  }
  for (const reference of [
    undefined, null, {}, { ...ordinaryReference, lineNumber: 0 },
    { ...ordinaryReference, lineNumber: 1.5 }, { ...ordinaryReference, expectedCompleted: 'false' }
  ]) {
    await assert.rejects(backend.reminders.toggle('active', reference), TypeError);
  }
  await assert.rejects(backend.app.openReminderEditor('missing.md'), RangeError);
  await assert.rejects(backend.reminders.toggle('active', { ...ordinaryReference, taskDocumentName: 'missing.md' }), RangeError);
  await assert.rejects(backend.reminders.toggle('active', { ...ordinaryReference, lineNumber: 999 }), RangeError);
  assert.deepEqual(errors, []);
});

test('factory and controller reject invalid options without resetting valid data', async () => {
  for (const scenario of ['', null, 'missing']) {
    assert.throws(() => createFakeBackend({ scenario }), TypeError);
  }
  for (const latency of [-1, Infinity, NaN, '0', null]) {
    assert.throws(() => createFakeBackend({ latency }), TypeError);
  }
  assert.throws(() => createFakeBackend({ onHostCommand: null }), TypeError);
  const { backend, setScenario } = createFakeBackend();
  const initial = await backend.reminders.load('active');
  assert.throws(() => setScenario('missing'), TypeError);
  assert.deepEqual(await backend.reminders.load('active'), initial);
});

test('scenario changes reset mutations, retain view selection and emit one refresh, not initialization events', async () => {
  const { backend, setScenario } = createFakeBackend();
  const events = [];
  backend.events.onRemindersChanged((...args) => {
    assert.deepEqual(args, []);
    events.push('changed');
  });
  assert.deepEqual(events, []);
  const initial = await backend.reminders.load('active');
  await backend.reminders.toggle('active', ordinaryReference);
  await backend.reminders.changeView('completed');
  setScenario('empty');
  assert.deepEqual(await backend.reminders.reload(), emptyView);
  setScenario('normal');
  assert.deepEqual(await backend.reminders.load('active'), initial);
  assert.deepEqual(await backend.reminders.reload('type'), await backend.reminders.load('completed', 'type'));
  assert.deepEqual(events, ['changed', 'changed', 'changed', 'changed']);
});

test('pending toggles snapshot references and cannot mutate a newly reset scenario', async () => {
  const { backend, setScenario } = createFakeBackend({ latency: 15 });
  const reference = { ...ordinaryReference };
  const pending = backend.reminders.toggle('active', reference);
  reference.taskDocumentName = 'wrong.md';
  setScenario('normal');
  assert.equal(findTask(await pending, ordinaryReference), undefined);
  assert.equal(findTask(await backend.reminders.load('active'), ordinaryReference).completed, false);
});

test('all operations yield asynchronously and configured latency postpones observable effects', async () => {
  const { backend } = createFakeBackend({ latency: 15 });
  let changed = false;
  backend.events.onRemindersChanged(() => { changed = true; });
  const reloading = backend.reminders.reload();
  assert.ok(reloading instanceof Promise);
  await Promise.resolve();
  assert.equal(changed, false);
  await reloading;
  assert.equal(changed, true);

  const normal = createFakeBackend().backend;
  for (const operation of [
    () => normal.reminders.load('active'), () => normal.reminders.reload(),
    () => normal.reminders.toggle('active', ordinaryReference),
    () => normal.reminders.changeView('inbox'), () => normal.settings.reload(),
    () => normal.app.listTaskDocuments(), () => normal.app.openReminderEditor('work.md'),
    () => normal.app.openContextMenu(), () => normal.app.exit()
  ]) {
    let settled = false;
    const pending = operation().then(() => { settled = true; });
    await Promise.resolve();
    assert.equal(settled, false);
    await pending;
  }
});

test('loading scenario has an inspectable delay and settles into a valid normal projection', async () => {
  const { backend } = createFakeBackend({ scenario: 'loading' });
  let settled = false;
  const started = performance.now();
  const loading = backend.reminders.load('active').then((view) => {
    settled = true;
    return view;
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(settled, false);
  assertViewShape(await loading);
  assert.ok(performance.now() - started >= 500);
});
