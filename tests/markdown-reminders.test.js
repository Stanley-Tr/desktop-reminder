const assert = require('node:assert/strict');
const test = require('node:test');
const {
  getRemindersForView,
  hasRepeatMarker,
  hasWorkdayRepeatMarker,
  parseReminders,
  toggleRecurringReminder,
  toggleReminder
} = require('../src/domain/markdown-reminders');

test('keeps start metadata inside a valid link URL visible and classifies the Task as Inbox', () => {
  const text = 'Read [docs](https://example.com/[start::2026-12-01])';
  const document = parseReminders(`- [ ] ${text}`);

  const inbox = getRemindersForView(document, 'inbox', '2026-11-30');
  assert.equal(inbox.ungroupedItems.length, 1);
  assert.equal(inbox.ungroupedItems[0].text, text);
  assert.equal(getRemindersForView(document, 'upcoming', '2026-11-30').ungroupedItems.length, 0);
});

test('protects links after malformed plain-text prefixes during classification, completion and restoration', () => {
  for (const prefix of ['[unfinished ', '] stray [unfinished ', '\\[literal ']) {
    const text = `${prefix}[docs](https://example.com/[start::2026-12-01]/[repeat::week]/[completion::2026-11-29])`;
    const document = parseReminders(`- [ ] ${text}`);
    const inbox = getRemindersForView(document, 'inbox', '2026-11-30');

    assert.equal(inbox.ungroupedItems.length, 1, prefix);
    assert.equal(inbox.ungroupedItems[0].text, text);
    const completedSource = toggleReminder(document, document.items[0].reference, '2026-11-30');
    assert.equal(completedSource, `- [x] ${text} [completion::2026-11-30]`);
    const completedDocument = parseReminders(completedSource);
    assert.equal(getRemindersForView(completedDocument, 'completed').groups[0].title, '2026-11-30');
    assert.equal(
      toggleReminder(completedDocument, completedDocument.items[0].reference, '2026-11-30'),
      `- [ ] ${text}`
    );
  }
});

test('advances only external recurring metadata after a malformed plain-text prefix', () => {
  const text = '[unfinished [docs](https://example.com/[start::2026-11-30]/[repeat::week])';
  const document = parseReminders(`- [ ] ${text} [start::2026-11-30] [repeat::week]`);

  assert.equal(getRemindersForView(document, 'active', '2026-11-30').ungroupedItems[0].scheduleAnchor, '2026-11-30');
  assert.equal(
    toggleRecurringReminder(document, document.items[0].reference),
    `- [ ] ${text} [start::2026-12-07] [repeat::week]`
  );
});

test('groups and restores a completed Task using only completion metadata outside its link URL', () => {
  const source = '- [x] Read [docs](https://example.com/[completion::2026-11-29]) [completion::2026-11-29]';
  const document = parseReminders(source);
  const completed = getRemindersForView(document, 'completed');

  assert.equal(completed.groups[0].title, '2026-11-29');
  assert.equal(completed.groups[0].items[0].text, 'Read [docs](https://example.com/[completion::2026-11-29])');
  assert.equal(
    toggleReminder(document, document.items[0].reference, '2026-11-30'),
    '- [ ] Read [docs](https://example.com/[completion::2026-11-29])'
  );
});

test('advances only the external recurring start marker when the URL contains identical markers', () => {
  const source = '- [ ] Read [docs](https://example.com/[start::2026-11-30]/[repeat::week]) [start::2026-11-30] [repeat::week]';
  const document = parseReminders(source);
  const active = getRemindersForView(document, 'active', '2026-11-30');

  assert.equal(active.ungroupedItems[0].scheduleAnchor, '2026-11-30');
  assert.equal(
    toggleRecurringReminder(document, document.items[0].reference),
    '- [ ] Read [docs](https://example.com/[start::2026-11-30]/[repeat::week]) [start::2026-12-07] [repeat::week]'
  );
});

test('does not treat a workday repeat marker inside a link URL as a recurring Task', () => {
  const source = '- [ ] Read [docs](https://example.com/[repeat::workday:3])';
  const document = parseReminders(source);

  assert.equal(hasRepeatMarker(document, document.items[0].reference), false);
  assert.equal(hasWorkdayRepeatMarker(document), false);
  assert.equal(
    toggleReminder(document, document.items[0].reference, '2026-11-30'),
    '- [x] Read [docs](https://example.com/[repeat::workday:3]) [completion::2026-11-30]'
  );
});

test('protects multiple valid link URLs but leaves unsupported link syntax subject to metadata rules', () => {
  const marker = '[start::2026-12-01]';
  const valid = `Read [one](https://example.com/${marker}) and [two](http://example.org/a%20b/${marker})`;
  const validDocument = parseReminders(`- [ ] ${valid}`);
  assert.equal(getRemindersForView(validDocument, 'inbox', '2026-11-30').ungroupedItems[0].text, valid);

  const unsupported = [
    `https://example.com/${marker}`,
    `[](https://example.com/${marker})`,
    `[ ](https://example.com/${marker})`,
    `[docs](mailto:person@example.com/${marker})`,
    `[docs](https:///${marker})`,
    `![docs](https://example.com/${marker})`,
    `[outer [docs](https://example.com/${marker})]`,
    `\\[docs](https://example.com/${marker})`,
    `[docs](https://example.com/${marker} "title")`
  ];
  for (const text of unsupported) {
    const document = parseReminders(`- [ ] ${text}`);
    assert.equal(getRemindersForView(document, 'upcoming', '2026-11-30').ungroupedItems.length, 1, text);
  }
});

test('attaches a valid Task Note to an independent Task without parsing its plain text as Tasks', () => {
  const document = parseReminders([
    '- [ ] Complete technical-sharing outline',
    '[note]',
    'Record the purpose',
    'and intended audience.',
    '',
    '- [ ] This is plain Task Note text',
    '[/note]',
    '- [ ] Follow up'
  ].join('\n'));

  assert.deepEqual(document.items.map(({ text, note }) => ({ text, note })), [
    {
      text: 'Complete technical-sharing outline',
      note: {
        paragraphs: [
          'Record the purpose\nand intended audience.',
          '- [ ] This is plain Task Note text'
        ]
      }
    },
    { text: 'Follow up', note: undefined }
  ]);
});

test('attaches a valid Task Note to a Main Task before its direct Sub-tasks', () => {
  const document = parseReminders([
    '## Study',
    '- Graduation project',
    '[note]',
    'This note describes the whole Task Tree.',
    '',
    'It is not attached to either Sub-task.',
    '[/note]',
    '    - [ ] Define the research question',
    '    - [ ] Collect validation data'
  ].join('\n'));

  assert.deepEqual(document.taskTrees.map((tree) => ({
    main: tree.main,
    children: tree.children.map((child) => child.text)
  })), [{
    main: {
      group: 'Study',
      text: 'Graduation project',
      note: {
        paragraphs: [
          'This note describes the whole Task Tree.',
          'It is not attached to either Sub-task.'
        ]
      }
    },
    children: ['Define the research question', 'Collect validation data']
  }]);
});

test('projects a Main Task Note with its visible Sub-task', () => {
  const document = parseReminders([
    '- Graduation project',
    '[note]',
    'This describes the whole Task Tree.',
    '[/note]',
    '    - [ ] Define the research question'
  ].join('\n'));

  assert.deepEqual(
    getRemindersForView(document, 'inbox', '2026-09-30').ungroupedItems.map(({ text, taskType, note }) => (
      { text, taskType, note }
    )),
    [
      {
        text: 'Graduation project',
        taskType: 'main-task',
        note: { paragraphs: ['This describes the whole Task Tree.'] }
      },
      { text: 'Define the research question', taskType: 'sub-task', note: undefined }
    ]
  );
});

test('keeps headings inside valid Task Notes out of Main Task grouping', () => {
  const document = parseReminders([
    '## Work',
    '- [ ] Preserve the current group',
    '[note]',
    '## This is plain Task Note text',
    '[/note]',
    '- Project',
    '    - [ ] Ship'
  ].join('\n'));

  assert.equal(document.taskTrees[0].main.group, 'Work');
});

test('rejects a duplicate Task Note delimiter without attaching a note', () => {
  const document = parseReminders([
    '- [ ] Plan the release',
    '[note]',
    'Keep the original scope.',
    '[note]',
    'This is a duplicate note attempt.',
    '[/note]'
  ].join('\n'));

  assert.equal(Object.hasOwn(document.items[0], 'note'), false);
});

test('does not create a Task Tree from Main Task syntax inside a valid Task Note', () => {
  const document = parseReminders([
    '- [ ] Preserve context',
    '[note]',
    '- This is plain Task Note text',
    '    - [ ] This is also plain Task Note text',
    '[/note]'
  ].join('\n'));

  assert.deepEqual(document.taskTrees, []);
});

test('leaves invalid Task Note candidates subject to normal Task parsing', () => {
  const document = parseReminders([
    '- [ ] Empty Task Note',
    '[note]',
    '[/note]',
    '- Project',
    '    - [ ] Sub-task',
    '[note]',
    '- [ ] Still an independent Task',
    '[/note]',
    '- [ ] Indented delimiter',
    '  [note]',
    '- [ ] Still parsed normally',
    '  [/note]',
    '- [ ] Missing closing delimiter',
    '[note]',
    '- [ ] Still parsed after the missing delimiter'
  ].join('\n'));

  assert.deepEqual(document.items.map((item) => [item.text, Object.hasOwn(item, 'note')]), [
    ['Empty Task Note', false],
    ['Sub-task', false],
    ['Still an independent Task', false],
    ['Indented delimiter', false],
    ['Still parsed normally', false],
    ['Missing closing delimiter', false],
    ['Still parsed after the missing delimiter', false]
  ]);
});

test('recognizes plain Main Tasks only when they own contiguous direct checkbox Sub-tasks', () => {
  const document = parseReminders([
    '- Release',
    '    - [ ] Ship',
    '\t- [x] Announce',
    '- Plain bullet',
    '- [ ] Legacy checkbox main',
    '    - [ ] Is independent',
    '  - [ ] Two spaces'
  ].join('\n'));

  assert.deepEqual(document.taskTrees.map((tree) => ({
    text: tree.main.text,
    children: tree.children.map((child) => child.text)
  })), [{ text: 'Release', children: ['Ship', 'Announce'] }]);
  assert.deepEqual(document.items.map((item) => item.text), [
    'Ship', 'Announce', 'Legacy checkbox main', 'Is independent', 'Two spaces'
  ]);
  assert.equal(Object.hasOwn(document.taskTrees[0].main, 'reference'), false);
});

test('projects each matching Sub-task with its non-actionable Main Task context', () => {
  const document = parseReminders([
    '## Work',
    '- Project',
    '    - [x] Done [completion::2026-08-01]',
    '    - [ ] Ready [start::2026-08-05]',
    '    - [ ] Later [start::2026-08-06]',
    '    - [ ] Unscheduled'
  ].join('\n'));

  assert.deepEqual(getRemindersForView(document, 'active', '2026-08-05').groups[0].items.map(itemSummary), [
    ['Project', 'main-task', undefined, undefined],
    ['Ready', 'sub-task', undefined, undefined]
  ]);
  assert.deepEqual(getRemindersForView(document, 'upcoming', '2026-08-05').groups[0].items.map(itemSummary), [
    ['Project', 'main-task', undefined, undefined],
    ['Later', 'sub-task', '2026-08-06', undefined]
  ]);
  assert.deepEqual(getRemindersForView(document, 'inbox', '2026-08-05').groups[0].items.map(itemSummary), [
    ['Project', 'main-task', undefined, undefined],
    ['Unscheduled', 'sub-task', undefined, undefined]
  ]);
  assert.deepEqual(getRemindersForView(document, 'completed', undefined, 'type').groups[0].items.map(itemSummary), [
    ['Project', 'main-task', undefined, undefined],
    ['Done', 'sub-task', undefined, undefined]
  ]);
});

test('classifies every checkbox exactly once from its first lowercase start marker', () => {
  const document = parseReminders([
    '- [x] Done [start::2026-09-10]',
    '- [ ] Active [start::2026-09-08]',
    '- [ ] Future [start::2026-09-09]',
    '- [ ] First invalid [start::invalid] [start::2026-09-01]',
    '- [ ] Calendar invalid [start::2026-02-30]',
    '- [ ] Missing',
    '- [ ] Cased [Start::2026-09-01]'
  ].join('\n'));

  assert.deepEqual(getRemindersForView(document, 'active', '2026-09-08').ungroupedItems.map((item) => item.text), ['Active']);
  assert.deepEqual(getRemindersForView(document, 'upcoming', '2026-09-08').ungroupedItems.map((item) => item.text), ['Future']);
  assert.deepEqual(getRemindersForView(document, 'inbox', '2026-09-08').ungroupedItems.map((item) => item.text), [
    'First invalid', 'Calendar invalid', 'Missing', 'Cased [Start::2026-09-01]'
  ]);
  assert.deepEqual(getRemindersForView(document, 'completed', undefined, 'type').ungroupedItems.map((item) => item.text), ['Done']);
});

test('groups Completed Task Trees by their latest valid completed Sub-task date', () => {
  const document = parseReminders([
    '- Project',
    '    - [x] Earlier [completion::2026-08-01]',
    '    - [x] Latest [completion::2026-08-03]',
    '    - [ ] Open',
    '- No dates',
    '    - [x] Unrecorded',
    '- [x] Independent [completion::2026-08-02]'
  ].join('\n'));

  const view = getRemindersForView(document, 'completed', undefined, 'date');
  assert.deepEqual(view.groups.map((group) => [group.title, group.items.map((item) => item.text)]), [
    ['2026-08-03', ['Project', 'Earlier', 'Latest']],
    ['2026-08-02', ['Independent']],
    ['No recorded date', ['No dates', 'Unrecorded']]
  ]);
});

test('supplies dates only for Upcoming Tasks and eligible Active recurring Tasks', () => {
  const document = parseReminders([
    '- [ ] Active normal [start::2026-09-08]',
    '- [ ] Active recurring [start::2026-09-08] [repeat::week]',
    '- [ ] Upcoming normal [start::2026-09-09]',
    '- [ ] Upcoming recurring [start::2026-09-10] [repeat::week]',
    '- [ ] Inbox'
  ].join('\n'));

  assert.deepEqual(getRemindersForView(document, 'active', '2026-09-08').ungroupedItems.map(itemSummary), [
    ['Active normal', undefined, undefined, undefined],
    ['Active recurring', undefined, undefined, '2026-09-08']
  ]);
  assert.deepEqual(getRemindersForView(document, 'upcoming', '2026-09-08').ungroupedItems.map(itemSummary), [
    ['Upcoming normal', undefined, '2026-09-09', undefined],
    ['Upcoming recurring', undefined, '2026-09-10', undefined]
  ]);
  assert.deepEqual(getRemindersForView(document, 'inbox', '2026-09-08').ungroupedItems.map(itemSummary), [
    ['Inbox', undefined, undefined, undefined]
  ]);
});

test('toggles only the referenced Sub-task and never rewrites legacy checkbox Main syntax', () => {
  const source = [
    '- Project',
    '    - [ ] Ship',
    '- [ ] Legacy',
    '    - [ ] Independent'
  ].join('\r\n');
  const document = parseReminders(source);

  assert.equal(
    toggleReminder(document, document.taskTrees[0].children[0].reference, '2026-09-08'),
    [
      '- Project',
      '    - [x] Ship [completion::2026-09-08]',
      '- [ ] Legacy',
      '    - [ ] Independent'
    ].join('\r\n')
  );
});

test('preserves an adjacent valid Task Note when closing its host', () => {
  const source = [
    '- [ ] Complete technical-sharing outline [start::2026-09-08]',
    '[note]',
    'Record the purpose and intended audience.',
    '',
    '- [ ] This remains plain Task Note text',
    '[/note]'
  ].join('\r\n');
  const document = parseReminders(source);
  const closedMarkdown = toggleReminder(document, document.items[0].reference, '2026-09-08');
  const restoredDocument = parseReminders(closedMarkdown);
  const restoredMarkdown = toggleReminder(
    restoredDocument,
    restoredDocument.items[0].reference,
    '2026-09-08'
  );

  assert.deepEqual(
    [closedMarkdown, restoredMarkdown],
    [[
      '- [x] Complete technical-sharing outline [start::2026-09-08] [completion::2026-09-08]',
      '[note]',
      'Record the purpose and intended audience.',
      '',
      '- [ ] This remains plain Task Note text',
      '[/note]'
    ].join('\r\n'), source]
  );
});

test('advances only independent recurring Tasks and rejects recurring Sub-tasks', () => {
  const independent = parseReminders('- [ ] Weekly [start::2026-09-08] [repeat::week]');
  const tree = parseReminders('- Project\n    - [ ] Child [start::2026-09-08] [repeat::week]');

  assert.equal(
    toggleRecurringReminder(independent, independent.items[0].reference),
    '- [ ] Weekly [start::2026-09-15] [repeat::week]'
  );
  assert.throws(
    () => toggleRecurringReminder(tree, tree.taskTrees[0].children[0].reference),
    { code: 'RECURRENCE_TASK_NOT_INDEPENDENT' }
  );
});

test('advances a workday-count recurrence to its Nth later Workday', () => {
  const document = parseReminders('- [ ] Report [start::2026-10-01] [repeat::workday:3]');

  assert.equal(
    toggleRecurringReminder(
      document,
      document.items[0].reference,
      ['2026-10-02', '2026-10-08', '2026-10-09', '2026-10-12']
    ),
    '- [ ] Report [start::2026-10-09] [repeat::workday:3]'
  );
});

test('rejects non-positive or non-integer workday counts', () => {
  for (const repeat of ['workday:0', 'workday:-1', 'workday:1.5', 'workday:01']) {
    const document = parseReminders(`- [ ] Report [start::2026-10-01] [repeat::${repeat}]`);

    assert.throws(
      () => toggleRecurringReminder(document, document.items[0].reference, ['2026-10-02']),
      { code: 'RECURRENCE_REPEAT_MARKER_INVALID' }
    );
  }
});

test('does not advance a workday-count recurrence when schedule lacks enough Workdays', () => {
  const document = parseReminders('- [ ] Report [start::2026-10-01] [repeat::workday:3]');

  assert.throws(
    () => toggleRecurringReminder(
      document,
      document.items[0].reference,
      ['2026-10-02', '2026-10-08']
    ),
    { code: 'WORKDAY_SCHEDULE_EXHAUSTED' }
  );
});

test('treats workday-count one as the existing workday cadence', () => {
  const document = parseReminders('- [ ] Report [start::2026-10-01] [repeat::workday:1]');

  assert.equal(
    toggleRecurringReminder(
      document,
      document.items[0].reference,
      ['2026-10-02', '2026-10-08']
    ),
    '- [ ] Report [start::2026-10-02] [repeat::workday:1]'
  );
});

function itemSummary(item) {
  return [item.text, item.taskType, item.displayDate, item.scheduleAnchor];
}
