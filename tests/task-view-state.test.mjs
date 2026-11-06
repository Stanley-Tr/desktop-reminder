import assert from 'node:assert/strict';
import test from 'node:test';
import { createTaskViewState } from '../src/renderer/task-view-state.mjs';

const reference = { taskDocumentName: 'work.md', lineNumber: 1, expectedCompleted: false };
const error = { code: 'REMINDER_TOGGLE_FAILED', reference };

test('initial selection is presented without loading or exposing mutable state', () => {
  const harness = createHarness();

  assert.deepEqual(harness.selections, [{ view: 'active', completedGrouping: 'date' }]);
  assert.deepEqual(harness.requests, []);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(harness.renders, []);
});

test('load uses the default selection and presents its consumed result', async () => {
  const harness = createHarness();
  const loading = harness.state.load();
  const request = await harness.nextRequest('load', ['active', 'date']);
  const view = taskView('First');
  request.resolve(view);
  await loading;

  assert.deepEqual(harness.renders, [{
    view,
    context: { view: 'active', completedGrouping: 'date', errorReference: null }
  }]);
});

test('selection is presented before loading and Completed grouping survives leaving the view', async () => {
  const harness = createHarness();
  for (const [operation, selection] of [
    [() => harness.state.changeView('completed'), { view: 'completed', completedGrouping: 'date' }],
    [() => harness.state.changeCompletedGrouping('type'), { view: 'completed', completedGrouping: 'type' }],
    [() => harness.state.changeView('inbox'), { view: 'inbox', completedGrouping: 'type' }],
    [() => harness.state.changeView('completed'), { view: 'completed', completedGrouping: 'type' }]
  ]) {
    const changing = operation();
    assert.deepEqual(harness.selections.at(-1), selection);
    const request = await harness.nextRequest('load', [selection.view, selection.completedGrouping]);
    request.resolve(taskView(selection.view));
    await changing;
    assert.deepEqual(harness.renders.at(-1).context, { ...selection, errorReference: null });
  }
});

test('a newer load rejects the older result even when the selection does not change', async () => {
  const harness = createHarness();
  const older = harness.state.load();
  const olderRequest = await harness.nextRequest('load', ['active', 'date']);
  const newer = harness.state.load();
  const newerRequest = await harness.nextRequest('load', ['active', 'date']);
  const view = taskView('Newer');
  newerRequest.resolve(view);
  await newer;
  olderRequest.resolve(taskView('Older'));
  await older;

  assert.deepEqual(harness.renders.map((render) => render.view), [view]);
});

test('toggle invalidates an earlier load and renders without clearing an existing error', async () => {
  const harness = createHarness();
  await showError(harness);
  const loading = harness.state.load();
  const loadRequest = await harness.nextRequest('load', ['active', 'date']);
  const toggling = harness.state.toggle(reference);
  const toggleRequest = await harness.nextRequest('toggle', ['active', reference, 'date']);
  const view = taskView('Persisted');
  toggleRequest.resolve(view);
  await toggling;
  loadRequest.resolve(taskView('Old read'));
  await loading;

  assert.deepEqual(harness.renders.at(-1), {
    view,
    context: { view: 'active', completedGrouping: 'date', errorReference: reference }
  });
  assert.deepEqual(harness.errors, [{ code: error.code, documentNames: [] }]);
});

test('outdated toggle rereads the current view and grouping instead of rendering its returned view', async () => {
  const harness = createHarness();
  const toggling = harness.state.toggle(reference);
  const toggleRequest = await harness.nextRequest('toggle', ['active', reference, 'date']);
  const changingView = harness.state.changeView('completed');
  const dateRequest = await harness.nextRequest('load', ['completed', 'date']);
  const changingGrouping = harness.state.changeCompletedGrouping('type');
  const typeRequest = await harness.nextRequest('load', ['completed', 'type']);
  typeRequest.resolve(taskView('Current type'));
  await changingGrouping;
  toggleRequest.resolve(taskView('Old active'));
  const recoveryRequest = await harness.nextRequest('load', ['completed', 'type']);
  recoveryRequest.resolve(taskView('Actual type'));
  await toggling;
  dateRequest.resolve(taskView('Old date'));
  await changingView;

  assert.deepEqual(harness.renders.map((render) => render.view.ungroupedItems[0].text), [
    'Current type', 'Actual type'
  ]);
  assert.deepEqual(harness.renders.at(-1).context, {
    view: 'completed', completedGrouping: 'type', errorReference: null
  });
});

test('an older toggle after a newer toggle still rereads potentially changed disk content', async () => {
  const harness = createHarness();
  const older = harness.state.toggle(reference);
  const olderRequest = await harness.nextRequest('toggle', ['active', reference, 'date']);
  const otherReference = { ...reference, lineNumber: 2 };
  const newer = harness.state.toggle(otherReference);
  const newerRequest = await harness.nextRequest('toggle', ['active', otherReference, 'date']);
  newerRequest.resolve(taskView('Newer operation'));
  await newer;
  olderRequest.resolve(taskView('Older operation'));
  const recoveryRequest = await harness.nextRequest('load', ['active', 'date']);
  recoveryRequest.resolve(taskView('Actual disk'));
  await older;

  assert.deepEqual(harness.renders.map((render) => render.view.ungroupedItems[0].text), [
    'Newer operation', 'Actual disk'
  ]);
});

for (const order of ['event-first', 'invoke-first']) {
  test(`operation error ${order} preserves the Target and recovers the actual view`, async () => {
    const harness = createHarness();
    const toggling = harness.state.toggle(reference);
    const toggleRequest = await harness.nextRequest('toggle', ['active', reference, 'date']);
    if (order === 'invoke-first') {
      toggleRequest.resolve(taskView('Returned view'));
      await toggling;
    }
    const recovering = harness.state.showOperationError(error);
    assert.deepEqual(harness.errors.at(-1), { code: error.code, documentNames: [] });
    const errorRequest = await harness.nextRequest('load', ['active', 'date']);
    errorRequest.resolve(taskView('Error recovery'));
    await recovering;
    if (order === 'event-first') {
      toggleRequest.resolve(taskView('Returned view'));
      const recoveryRequest = await harness.nextRequest('load', ['active', 'date']);
      recoveryRequest.resolve(taskView('Actual disk'));
      await toggling;
    }

    assert.equal(harness.renders.at(-1).view.ungroupedItems[0].text,
      order === 'event-first' ? 'Actual disk' : 'Error recovery');
    assert.deepEqual(harness.renders.at(-1).context.errorReference, reference);
    assert.deepEqual(harness.errors, [{ code: error.code, documentNames: [] }]);
  });

  test(`Reload ${order} ignores its invoke view and clears errors only when changed is received`, async () => {
    const harness = createHarness();
    await showError(harness);
    const reloading = harness.state.reload();
    const reloadRequest = await harness.nextRequest('reload', ['date']);
    const rendersBeforeReply = harness.renders.length;
    if (order === 'invoke-first') {
      reloadRequest.resolve(taskView('Ignored invoke'));
      await reloading;
      assert.equal(harness.renders.length, rendersBeforeReply);
      assert.deepEqual(harness.errors.at(-1), { code: error.code, documentNames: [] });
    }
    const changing = harness.state.remindersChanged();
    assert.equal(harness.errors.at(-1), null);
    const loadRequest = await harness.nextRequest('load', ['active', 'date']);
    const view = taskView('Reloaded disk');
    loadRequest.resolve(view);
    await changing;
    if (order === 'event-first') {
      reloadRequest.resolve(taskView('Ignored invoke'));
      await reloading;
    }

    assert.deepEqual(harness.renders.at(-1), {
      view,
      context: { view: 'active', completedGrouping: 'date', errorReference: null }
    });
    assert.equal(harness.renders.length, rendersBeforeReply + 1);
  });
}

test('Reload uses the retained grouping and does not invalidate a pending load', async () => {
  const harness = createHarness();
  const changing = harness.state.changeCompletedGrouping('type');
  const loadRequest = await harness.nextRequest('load', ['active', 'type']);
  const reloading = harness.state.reload();
  const reloadRequest = await harness.nextRequest('reload', ['type']);
  loadRequest.resolve(taskView('Pending read'));
  await changing;
  reloadRequest.resolve(taskView('Ignored'));
  await reloading;

  assert.deepEqual(harness.renders.map((render) => render.view.ungroupedItems[0].text), ['Pending read']);
});

test('dismiss clears the error without loading or rendering and removes the Target from the next render', async () => {
  const harness = createHarness();
  await showError(harness);
  const requestsBeforeDismiss = harness.requests.length;
  const rendersBeforeDismiss = harness.renders.length;
  harness.state.dismissOperationError();

  assert.equal(harness.errors.at(-1), null);
  assert.equal(harness.requests.length, requestsBeforeDismiss);
  assert.equal(harness.renders.length, rendersBeforeDismiss);
  assert.deepEqual(harness.renders.at(-1).context.errorReference, reference);
  const loading = harness.state.load();
  const request = await harness.nextRequest('load', ['active', 'date']);
  request.resolve(taskView('Next render'));
  await loading;
  assert.equal(harness.renders.at(-1).context.errorReference, null);
});

test('dismiss does not invalidate a pending result and the accepted render uses the cleared Target', async () => {
  const harness = createHarness();
  const recovering = harness.state.showOperationError(error);
  const request = await harness.nextRequest('load', ['active', 'date']);
  harness.state.dismissOperationError();
  request.resolve(taskView('Pending recovery'));
  await recovering;

  assert.equal(harness.renders.at(-1).view.ungroupedItems[0].text, 'Pending recovery');
  assert.equal(harness.renders.at(-1).context.errorReference, null);
});

test('unknown and non-Task errors share the same replacement, fallback and document-name rules', async () => {
  const harness = createHarness();
  await showError(harness);
  for (const [payload, normalized] of [
    [{ code: 'SETTINGS_LOAD_FAILED' }, { code: 'SETTINGS_LOAD_FAILED', documentNames: [] }],
    [{ code: 'REMINDER_EDITOR_OPEN_FAILED' }, { code: 'REMINDER_EDITOR_OPEN_FAILED', documentNames: [] }],
    [{
      code: 'FUTURE_ERROR', documentNames: ['good.md', 42, 'other.md', null]
    }, { code: 'FUTURE_ERROR', documentNames: ['good.md', 'other.md'] }],
    [null, { code: 'OPERATION_FAILED', documentNames: [] }],
    [{ code: 17, documentNames: 'not-an-array' }, { code: 'OPERATION_FAILED', documentNames: [] }]
  ]) {
    const recovering = harness.state.showOperationError(payload);
    assert.deepEqual(harness.errors.at(-1), normalized);
    const request = await harness.nextRequest('load', ['active', 'date']);
    request.resolve(taskView('Recovery'));
    await recovering;
    assert.equal(harness.renders.at(-1).context.errorReference, null);
  }
});

test('Target validation preserves the existing Renderer shape rules', async () => {
  const harness = createHarness();
  for (const candidate of [
    undefined, null, {}, { ...reference, taskDocumentName: 17 },
    { ...reference, lineNumber: 0 }, { ...reference, lineNumber: 1.5 },
    { ...reference, expectedCompleted: 'false' }, reference,
    { ...reference, taskDocumentName: '', expectedCompleted: true }
  ]) {
    const recovering = harness.state.showOperationError({ code: error.code, reference: candidate });
    const request = await harness.nextRequest('load', ['active', 'date']);
    request.resolve(taskView('Recovery'));
    await recovering;
    assert.deepEqual(harness.renders.at(-1).context.errorReference,
      candidate === reference || candidate?.taskDocumentName === '' ? candidate : null);
  }
});

test('selection, payload and render snapshots cannot mutate the module selection or Target', async () => {
  const harness = createHarness();
  harness.selections[0].view = 'inbox';
  const payload = { ...error, reference: { ...reference } };
  const recovering = harness.state.showOperationError(payload);
  const request = await harness.nextRequest('load', ['active', 'date']);
  payload.reference.lineNumber = 99;
  request.resolve(taskView('Recovery'));
  await recovering;
  harness.renders.at(-1).context.errorReference.lineNumber = 88;
  harness.renders.at(-1).context.view = 'completed';
  const loading = harness.state.load();
  const nextRequest = await harness.nextRequest('load', ['active', 'date']);
  nextRequest.resolve(taskView('Next render'));
  await loading;

  assert.deepEqual(harness.renders.at(-1).context, {
    view: 'active', completedGrouping: 'date', errorReference: reference
  });
});

for (const kind of ['load', 'toggle', 'reload']) {
  test(`${kind} invoke rejection propagates without a fabricated render or clearing the error`, async () => {
    const harness = createHarness();
    await showError(harness);
    const requestsBeforeOperation = harness.requests.length;
    const rendersBeforeOperation = harness.renders.length;
    const operation = kind === 'toggle' ? harness.state.toggle(reference) : harness.state[kind]();
    const rejected = assert.rejects(operation, /Transport rejected/);
    const request = await harness.nextRequest(kind,
      kind === 'toggle' ? ['active', reference, 'date'] : kind === 'load' ? ['active', 'date'] : ['date']);
    request.reject(new Error('Transport rejected'));
    await rejected;

    assert.equal(harness.renders.length, rendersBeforeOperation);
    assert.equal(harness.requests.length, requestsBeforeOperation + 1);
    assert.deepEqual(harness.errors, [{ code: error.code, documentNames: [] }]);
  });
}

test('an outdated toggle recovery rejection propagates without applying the outdated result', async () => {
  const harness = createHarness();
  const toggling = harness.state.toggle(reference);
  const rejected = assert.rejects(toggling, /Recovery rejected/);
  const toggleRequest = await harness.nextRequest('toggle', ['active', reference, 'date']);
  const loading = harness.state.load();
  const loadRequest = await harness.nextRequest('load', ['active', 'date']);
  loadRequest.resolve(taskView('Current read'));
  await loading;
  toggleRequest.resolve(taskView('Outdated result'));
  const recoveryRequest = await harness.nextRequest('load', ['active', 'date']);
  recoveryRequest.reject(new Error('Recovery rejected'));
  await rejected;

  assert.deepEqual(harness.renders.map((render) => render.view.ungroupedItems[0].text), ['Current read']);
  assert.deepEqual(harness.failures.map((error) => error.message), ['Recovery rejected']);
});

test('request presentation tracks overlapping reads and Reload without changing result authority', async () => {
  const harness = createHarness();
  const older = harness.state.load();
  const oldRequest = await harness.nextRequest('load', ['active', 'date']);
  const newer = harness.state.load();
  const newRequest = await harness.nextRequest('load', ['active', 'date']);
  const reloading = harness.state.reload();
  const reloadRequest = await harness.nextRequest('reload', ['date']);
  assert.deepEqual(harness.requestStates.at(-1), { loading: true, reloading: true });
  newRequest.resolve(taskView('Latest'));
  await newer;
  assert.deepEqual(harness.requestStates.at(-1), { loading: true, reloading: true });
  oldRequest.resolve(taskView('Outdated'));
  await older;
  assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: true });
  reloadRequest.resolve(taskView('Ignored'));
  await reloading;
  assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: false });
  assert.deepEqual(harness.renders.map((render) => render.view.ungroupedItems[0].text), ['Latest']);
});

test('rejected requests settle presentation state while preserving rejection and existing errors', async () => {
  const harness = createHarness();
  const loading = harness.state.load();
  const rejected = assert.rejects(loading, /Read unavailable/);
  const request = await harness.nextRequest('load', ['active', 'date']);
  request.reject(new Error('Read unavailable'));
  await rejected;
  assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: false });
  assert.deepEqual(harness.renders, []);
});

for (const kind of ['load', 'toggle', 'reload']) {
  test(`current ${kind} rejection notifies presentation and preserves the original rejection`, async () => {
    const harness = createHarness();
    const failure = new Error('Current request failed');
    const operation = kind === 'toggle' ? harness.state.toggle(reference) : harness.state[kind]();
    const rejected = assert.rejects(operation, (error) => error === failure);
    const request = await harness.nextRequest(kind,
      kind === 'toggle' ? ['active', reference, 'date'] : kind === 'load' ? ['active', 'date'] : ['date']);
    request.reject(failure);
    await rejected;

    assert.deepEqual(harness.failures, [failure]);
    assert.deepEqual(harness.renders, []);
    assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: false });
  });

  test(`obsolete ${kind} rejection cannot present a failure over a newer accepted view`, async () => {
    const harness = createHarness();
    const failure = new Error('Obsolete request failed');
    const operation = kind === 'toggle' ? harness.state.toggle(reference) : harness.state[kind]();
    const rejected = assert.rejects(operation, (error) => error === failure);
    const request = await harness.nextRequest(kind,
      kind === 'toggle' ? ['active', reference, 'date'] : kind === 'load' ? ['active', 'date'] : ['date']);
    const changing = harness.state.changeView('inbox');
    const currentRequest = await harness.nextRequest('load', ['inbox', 'date']);
    const currentView = taskView('Confirmed Inbox');
    currentRequest.resolve(currentView);
    await changing;
    request.reject(failure);
    await rejected;

    assert.deepEqual(harness.failures, []);
    assert.deepEqual(harness.renders.map((render) => render.view), [currentView]);
    assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: false });
  });
}

test('obsolete rejection while the current load waits does not end loading or present an error', async () => {
  const harness = createHarness();
  const older = harness.state.load();
  const rejected = assert.rejects(older, /Obsolete read/);
  const oldRequest = await harness.nextRequest('load', ['active', 'date']);
  const newer = harness.state.changeView('inbox');
  const newRequest = await harness.nextRequest('load', ['inbox', 'date']);
  oldRequest.reject(new Error('Obsolete read'));
  await rejected;

  assert.deepEqual(harness.failures, []);
  assert.deepEqual(harness.renders, []);
  assert.deepEqual(harness.requestStates.at(-1), { loading: true, reloading: false });
  newRequest.resolve(taskView('Current'));
  await newer;
  assert.deepEqual(harness.requestStates.at(-1), { loading: false, reloading: false });
});

test('obsolete rejection preserves the current operation error and its accepted Target', async () => {
  const harness = createHarness();
  const older = harness.state.load();
  const rejected = assert.rejects(older, /Obsolete read/);
  const oldRequest = await harness.nextRequest('load', ['active', 'date']);
  await showError(harness);
  oldRequest.reject(new Error('Obsolete read'));
  await rejected;

  assert.deepEqual(harness.failures, []);
  assert.deepEqual(harness.errors, [{ code: error.code, documentNames: [] }]);
  assert.deepEqual(harness.renders.at(-1).context.errorReference, reference);
});

async function showError(harness) {
  const recovering = harness.state.showOperationError(error);
  const request = await harness.nextRequest('load', ['active', 'date']);
  request.resolve(taskView('Error recovery'));
  await recovering;
}

function taskView(text) {
  return { groups: [], ungroupedItems: [{ text, completed: false, reference }] };
}

function createHarness() {
  const harness = { requests: [], selections: [], errors: [], renders: [], requestStates: [], failures: [] };
  const pending = [];
  const waiting = [];
  function invoke(kind, args) {
    let resolve;
    let reject;
    const promise = new Promise((accept, fail) => { resolve = accept; reject = fail; });
    const request = { kind, args, resolve, reject };
    harness.requests.push(request);
    if (waiting.length > 0) {
      waiting.shift()(request);
    } else {
      pending.push(request);
    }
    return promise;
  }
  harness.nextRequest = async (kind, args) => {
    const request = pending.length > 0 ? pending.shift() : await new Promise((resolve) => waiting.push(resolve));
    assert.equal(request.kind, kind);
    assert.deepEqual(request.args, args);
    return request;
  };
  harness.state = createTaskViewState({
    reminders: {
      load: (...args) => invoke('load', args),
      toggle: (...args) => invoke('toggle', args),
      reload: (...args) => invoke('reload', args)
    },
    onSelectionChanged: (selection) => harness.selections.push(selection),
    onOperationErrorChanged: (error) => harness.errors.push(error),
    onRender: (view, context) => harness.renders.push({ view, context }),
    onRequestStateChanged: (state) => harness.requestStates.push(state),
    onRequestFailed: (error) => harness.failures.push(error)
  });
  return harness;
}
