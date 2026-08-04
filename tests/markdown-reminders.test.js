const assert = require('node:assert/strict');
const test = require('node:test');
const {
  getRemindersForView,
  parseReminders,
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
    { reference: { lineNumber: 2, expectedCompleted: false }, group: null, text: 'Ungrouped', completed: false },
    { reference: { lineNumber: 5, expectedCompleted: true }, group: 'Work', text: 'Done', completed: true },
    { reference: { lineNumber: 6, expectedCompleted: true }, group: 'Work', text: 'Also done', completed: true },
    { reference: { lineNumber: 7, expectedCompleted: false }, group: 'Work', text: 'Active', completed: false }
  ]);
});

test('filters active and completed items without empty group headings', () => {
  const document = parseReminders('## Work\n- [ ] Active\n## Done\n- [x] Finished\n- [ ] Ungrouped');

  assert.deepEqual(getRemindersForView(document, 'active'), {
    groups: [{ title: 'Work', items: [document.items[0]] }, { title: 'Done', items: [document.items[2]] }],
    ungroupedItems: []
  });
  assert.deepEqual(getRemindersForView(document, 'completed'), {
    groups: [{ title: 'Done', items: [document.items[1]] }],
    ungroupedItems: []
  });
});

test('toggles the exact referenced duplicate item and preserves unknown lines, order, and CRLF', () => {
  const source = '## Work\r\n- [ ] Duplicate\r\nunknown\r\n- [ ] Duplicate\r\n';
  const document = parseReminders(source);

  const result = toggleReminder(document, document.items[1].reference);

  assert.equal(result, '## Work\r\n- [ ] Duplicate\r\nunknown\r\n- [x] Duplicate\r\n');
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

test('handles empty documents and documents without checklist items', () => {
  assert.deepEqual(parseReminders('').items, []);
  assert.deepEqual(parseReminders('## Group\nparagraph').items, []);
});
