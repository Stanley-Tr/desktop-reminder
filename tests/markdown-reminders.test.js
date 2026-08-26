const assert = require('node:assert/strict');
const test = require('node:test');
const {
  getRemindersForView,
  parseReminders,
  toggleMainTask,
  toggleRecurringReminder,
  toggleReminder
} = require('../src/domain/markdown-reminders');

test('parses groups, supported checklist states, unknown lines, and ungrouped items', () => {
  const document = parseReminders([
    'intro text',
    '- [ ] Ungrouped',
    '',
    '## Work',
    '- [x] Done',
    '- [X] Also done',
    '- [ ] Active',
    'unsupported *Markdown*'
  ].join('\n'));

  assert.deepEqual(document.items, [
    { reference: { lineNumber: 2, expectedCompleted: false }, group: null, text: 'Ungrouped', completed: false, startDate: null },
    { reference: { lineNumber: 5, expectedCompleted: true }, group: 'Work', text: 'Done', completed: true, startDate: null },
    { reference: { lineNumber: 6, expectedCompleted: true }, group: 'Work', text: 'Also done', completed: true, startDate: null },
    { reference: { lineNumber: 7, expectedCompleted: false }, group: 'Work', text: 'Active', completed: false, startDate: null }
  ]);
});

test('filters active and completed items without empty group headings', () => {
  const document = parseReminders('## Work\n- [ ] Active\n## Done\n- [x] Finished\n- [ ] Ungrouped');

  assert.deepEqual(getRemindersForView(document, 'active', '2026-08-05'), {
    groups: [{ title: 'Work', items: [document.items[0]] }, { title: 'Done', items: [document.items[2]] }],
    ungroupedItems: []
  });

  test('filters all open items by completion state while preserving complete open trees', () => {
    const document = parseReminders([
      '## Work',
      '- [ ] Open',
      '- [ ] Future [start::2099-01-01]',
      '- [x] Done',
      '- [ ] Open project',
      '    - [x] Done child',
      '    - [ ] Future child [start::2099-01-01]',
      '- [x] Closed project',
      '    - [ ] Open child'
    ].join('\n'));

    const items = getRemindersForView(document, 'all-open').groups[0].items;
    assert.deepEqual(items.map((item) => item.text), [
      'Open', 'Future', 'Open project', 'Done child', 'Future child'
    ]);
    assert.deepEqual(items.map((item) => item.taskType), [
      undefined, undefined, 'main-task', 'sub-task', 'sub-task'
    ]);
  });
  assert.deepEqual(getRemindersForView(document, 'completed'), {
    groups: [{ title: 'Done', items: [document.items[1]] }],
    ungroupedItems: []
  });
});

test('groups completed display units by a strict main-task-owned completion date', () => {
  const document = parseReminders([
    '## Work',
    '- [x] Older [completion::2026-08-01]',
    '- [x] Latest [completion::2026-08-03]',
    '- [x] Invalid [completion::2026-02-30]',
    '- [x] Duplicate [completion::2026-08-02] [completion::2026-08-03]',
    '- [x] Differently cased [Completion::2026-08-04]',
    '- [x] Project [completion::2026-08-02]',
    '    - [x] Completed child [completion::2026-08-04]',
    '- [x] Historical'
  ].join('\n'));

  const completed = getRemindersForView(document, 'completed', undefined, 'date');

  assert.deepEqual(completed, {
    groups: [
      { title: '2026-08-03', items: [document.items[1]] },
      {
        title: '2026-08-02',
        items: [
          { ...document.items[5], taskType: 'main-task' },
          { ...document.items[6], taskType: 'sub-task' }
        ]
      },
      { title: '2026-08-01', items: [document.items[0]] },
      {
        title: 'No recorded date',
        items: [document.items[2], document.items[3], document.items[4], document.items[7]]
      }
    ],
    ungroupedItems: []
  });
});

test('toggles the exact referenced duplicate item and preserves unknown lines, order, and CRLF', () => {
  const source = '## Work\r\n- [ ] Duplicate\r\nunknown\r\n- [ ] Duplicate\r\n';
  const document = parseReminders(source);

  const result = toggleReminder(document, document.items[1].reference, '2026-08-04');

  assert.equal(
    result,
    '## Work\r\n- [ ] Duplicate\r\nunknown\r\n- [x] Duplicate [completion::2026-08-04]\r\n'
  );
});

test('rejects a stale reminder reference', () => {
  const document = parseReminders('- [x] Done');

  assert.throws(
    () => toggleReminder(document, { lineNumber: 1, expectedCompleted: false }),
    /no longer matches/
  );
});

test('restores an uppercase completed marker to an active item', () => {
  const document = parseReminders('- [X] Done');

  assert.equal(toggleReminder(document, document.items[0].reference), '- [ ] Done');
});

test('hides all completion markers from visible reminder text', () => {
  const document = parseReminders(
    '- [x] Buy [completion::old] milk [completion::2026-08-04] [Completion::not-hidden]'
  );

  assert.equal(document.items[0].text, 'Buy milk [Completion::not-hidden]');
});

test('extracts first start date and hides all start and completion markers from visible text', () => {
  const document = parseReminders(
    '- [x] Buy [start::2026-08-10] milk [completion::2026-08-04] [start::2026-08-01]'
  );

  assert.equal(document.items[0].startDate, '2026-08-10');
  assert.equal(document.items[0].text, 'Buy milk');
});

test('filters only future standard start dates from active view', () => {
  const document = parseReminders([
    '## Work',
    '- [ ] No start date',
    '- [ ] Starts today [start::2026-08-05]',
    '- [ ] Starts later [start::2026-08-06]',
    '- [ ] Invalid start date [start::invalid]',
    '- [ ] Calendar-invalid start date [start::2026-99-99]',
    '- [ ] Empty start date [start::]',
    '- [x] Completed future item [start::2026-08-10]'
  ].join('\n'));

  assert.deepEqual(
    getRemindersForView(document, 'active', '2026-08-05').groups[0].items.map((item) => item.text),
    ['No start date', 'Starts today', 'Invalid start date', 'Empty start date']
  );
  assert.deepEqual(
    getRemindersForView(document, 'completed').groups[0].items.map((item) => item.text),
    ['Completed future item']
  );
});

test('keeps uppercase start metadata as visible text', () => {
  const document = parseReminders('- [ ] Buy milk [Start::2026-08-10]');

  assert.equal(document.items[0].startDate, null);
  assert.equal(document.items[0].text, 'Buy milk [Start::2026-08-10]');
  assert.equal(getRemindersForView(document, 'active', '2026-08-05').ungroupedItems.length, 1);
});

test('hides lowercase repeat metadata and preserves uppercase repeat text', () => {
  const document = parseReminders(
    '- [ ] Weekly review [start::2026-08-14] [repeat::week] [Repeat::week]'
  );

  assert.equal(document.items[0].text, 'Weekly review [Repeat::week]');
});

test('adds schedule anchors only to valid open independent recurring tasks in active and all open views', () => {
  const document = parseReminders([
    '- [ ] Valid [start::2026-08-14] [repeat::week]',
    '- [ ] Duplicate start [start::2026-08-14] [start::2026-08-15] [repeat::week]',
    '- [ ] Unknown repeat [start::2026-08-14] [repeat::year]',
    '- [x] Completed [start::2026-08-14] [repeat::week]',
    '- [ ] Parent [start::2026-08-14] [repeat::week]',
    '    - [ ] Child'
  ].join('\n'));

  const activeItems = getRemindersForView(document, 'active', '2026-08-24').ungroupedItems;
  const allOpenItems = getRemindersForView(document, 'all-open').ungroupedItems;
  const completedItems = getRemindersForView(document, 'completed').ungroupedItems;

  assert.deepEqual(
    activeItems.map((item) => [item.text, item.scheduleAnchor]),
    [
      ['Valid', '2026-08-14'],
      ['Duplicate start', undefined],
      ['Unknown repeat', undefined],
      ['Parent', undefined],
      ['Child', undefined]
    ]
  );
  assert.deepEqual(
    allOpenItems.map((item) => [item.text, item.scheduleAnchor]),
    [
      ['Valid', '2026-08-14'],
      ['Duplicate start', undefined],
      ['Unknown repeat', undefined],
      ['Parent', undefined],
      ['Child', undefined]
    ]
  );
  assert.deepEqual(
    completedItems.map((item) => [item.text, item.scheduleAnchor]),
    [['Completed', undefined]]
  );
});

test('advances independent recurring tasks without completing them', () => {
  const source = [
    '- [ ] Workday [start::2026-08-14] [repeat::workday]',
    '- [ ] Week [start::2026-08-14] [repeat::week]',
    '- [ ] Month [start::2026-01-31] [repeat::month]'
  ].join('\r\n');
  const document = parseReminders(source);

  assert.equal(
    toggleRecurringReminder(document, document.items[0].reference, ['2026-08-17', '2026-08-18']),
    [
      '- [ ] Workday [start::2026-08-17] [repeat::workday]',
      '- [ ] Week [start::2026-08-14] [repeat::week]',
      '- [ ] Month [start::2026-01-31] [repeat::month]'
    ].join('\r\n')
  );
  assert.equal(
    toggleRecurringReminder(document, document.items[1].reference),
    [
      '- [ ] Workday [start::2026-08-14] [repeat::workday]',
      '- [ ] Week [start::2026-08-21] [repeat::week]',
      '- [ ] Month [start::2026-01-31] [repeat::month]'
    ].join('\r\n')
  );
  assert.equal(
    toggleRecurringReminder(document, document.items[2].reference),
    [
      '- [ ] Workday [start::2026-08-14] [repeat::workday]',
      '- [ ] Week [start::2026-08-14] [repeat::week]',
      '- [ ] Month [start::2026-02-28] [repeat::month]'
    ].join('\r\n')
  );
});

test('rejects ambiguous recurring metadata and task-tree recurring markers', () => {
  const ambiguous = parseReminders(
    '- [ ] Ambiguous [start::2026-08-14] [start::2026-08-15] [repeat::week]'
  );
  const tree = parseReminders('- [ ] Parent [start::2026-08-14] [repeat::week]\n    - [ ] Child');

  assert.throws(
    () => toggleRecurringReminder(ambiguous, ambiguous.items[0].reference),
    { code: 'RECURRENCE_START_MARKER_INVALID' }
  );
  assert.throws(
    () => toggleRecurringReminder(tree, tree.items[0].reference),
    { code: 'RECURRENCE_TASK_NOT_INDEPENDENT' }
  );
});

test('rejects invalid or exhausted workday schedules without changing the source', () => {
  const document = parseReminders('- [ ] Workday [start::2026-08-14] [repeat::workday]');

  assert.throws(
    () => toggleRecurringReminder(document, document.items[0].reference, ['2026-08-18', '2026-08-17']),
    { code: 'WORKDAY_SCHEDULE_INVALID' }
  );
  assert.throws(
    () => toggleRecurringReminder(document, document.items[0].reference, ['2026-08-14']),
    { code: 'WORKDAY_SCHEDULE_EXHAUSTED' }
  );
});

test('adds one current completion marker after removing old markers and separator spaces', () => {
  const document = parseReminders(
    '- [ ] Buy milk  [completion::old]  [completion::2026-08-01]'
  );

  assert.equal(
    toggleReminder(document, document.items[0].reference, '2026-08-04'),
    '- [x] Buy milk [completion::2026-08-04]'
  );
});

test('preserves start metadata and unknown content when toggling a reminder', () => {
  const activeDocument = parseReminders('- [ ] Buy milk [start::2026-08-05] # note');
  const completedDocument = parseReminders(
    '- [x] Buy milk [start::2026-08-05] # note [completion::2026-08-05]'
  );

  assert.equal(
    toggleReminder(activeDocument, activeDocument.items[0].reference, '2026-08-05'),
    '- [x] Buy milk [start::2026-08-05] # note [completion::2026-08-05]'
  );
  assert.equal(
    toggleReminder(completedDocument, completedDocument.items[0].reference),
    '- [ ] Buy milk [start::2026-08-05] # note'
  );
});

test('adds a completion marker without a duplicate separator for an empty item', () => {
  const document = parseReminders('- [ ] ');

  assert.equal(
    toggleReminder(document, document.items[0].reference, '2026-08-04'),
    '- [x] [completion::2026-08-04]'
  );
});

test('removes all completion markers when restoring an item', () => {
  const document = parseReminders(
    '- [X] Buy [completion::old] milk [completion::2026-08-04]'
  );

  assert.equal(
    toggleReminder(document, document.items[0].reference),
    '- [ ] Buy milk'
  );
});

test('handles empty documents and documents without checklist items', () => {
  assert.deepEqual(parseReminders('').items, []);
  assert.deepEqual(parseReminders('## Group\nparagraph').items, []);
});

test('parses only contiguous tab or four-space sub-tasks into a task tree', () => {
  const document = parseReminders([
    '- [ ] Main',
    '\t- [ ] Tab child',
    '    - [x] Space child',
    '',
    '  - [ ] Two-space standalone',
    '        - [ ] Eight-space standalone'
  ].join('\n'));

  assert.equal(document.taskTrees.length, 1);
  assert.deepEqual(
    document.taskTrees[0].children.map((item) => item.text),
    ['Tab child', 'Space child']
  );
  assert.deepEqual(
    getRemindersForView(document, 'active', '2026-08-05').ungroupedItems.map((item) => item.text),
    ['Main', 'Tab child', 'Space child', 'Two-space standalone', 'Eight-space standalone']
  );
});

test('shows whole active tree only when a child is available or all children are complete', () => {
  const document = parseReminders([
    '- [ ] Available main [start::2099-01-01]',
    '    - [x] Done child',
    '    - [ ] Future child [start::2026-08-06]',
    '- [ ] Finished children main',
    '    - [x] Done child'
  ].join('\n'));

  assert.deepEqual(
    getRemindersForView(document, 'active', '2026-08-05').ungroupedItems.map((item) => item.text),
    ['Finished children main', 'Done child']
  );

  const availableDocument = parseReminders([
    '- [ ] Main',
    '    - [x] Done child',
    '    - [ ] Available child [start::2026-08-05]',
    '    - [ ] Future child [start::2026-08-06]'
  ].join('\n'));
  const items = getRemindersForView(availableDocument, 'active', '2026-08-05').ungroupedItems;
  assert.deepEqual(items.map((item) => item.text), ['Main', 'Done child', 'Available child', 'Future child']);
  assert.deepEqual(items.map((item) => item.taskType), ['main-task', 'sub-task', 'sub-task', 'sub-task']);
});

test('shows completed task trees only after main task is complete', () => {
  const source = [
    '- [ ] Open main',
    '    - [x] Completed child',
    '- [x] Closed main',
    '    - [ ] Open child'
  ].join('\n');
  const document = parseReminders(source);

  assert.deepEqual(
    getRemindersForView(document, 'completed').ungroupedItems.map((item) => item.text),
    ['Closed main', 'Open child']
  );
});

test('closes a main task and unfinished direct children with one completion date', () => {
  const source = [
    '- [ ] Main [completion::old]',
    '    - [x] Done child [completion::2026-08-01]',
    '    - [ ] Open child [completion::old]',
    '    - [ ] Other child'
  ].join('\r\n');
  const document = parseReminders(source);

  assert.equal(
    toggleMainTask(document, document.taskTrees[0].main.reference, '2026-08-05'),
    [
      '- [x] Main [completion::2026-08-05]',
      '    - [x] Done child [completion::2026-08-01]',
      '    - [x] Open child [completion::2026-08-05]',
      '    - [x] Other child [completion::2026-08-05]'
    ].join('\r\n')
  );
});

test('restores only completed main task without restoring its children', () => {
  const source = '- [x] Main [completion::2026-08-05]\n    - [x] Child [completion::2026-08-05]';
  const document = parseReminders(source);

  assert.equal(
    toggleMainTask(document, document.taskTrees[0].main.reference, '2026-08-06'),
    '- [ ] Main\n    - [x] Child [completion::2026-08-05]'
  );
});

test('restores a completed main task when restoring one of its completed sub-tasks', () => {
  const source = [
    '- [x] Main [completion::2026-08-05]',
    '    - [x] Reopened child [completion::2026-08-05]',
    '    - [x] Other child [completion::2026-08-05]'
  ].join('\n');
  const document = parseReminders(source);

  assert.equal(
    toggleReminder(document, document.taskTrees[0].children[0].reference),
    [
      '- [ ] Main',
      '    - [ ] Reopened child',
      '    - [x] Other child [completion::2026-08-05]'
    ].join('\n')
  );
});
