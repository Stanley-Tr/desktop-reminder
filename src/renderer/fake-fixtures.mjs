// Fixed examples, not a Markdown parser or a calendar implementation.
export function createFixtureState(scenario) {
  if (scenario === 'empty') {
    return { documents: [], records: [] };
  }

  const main = {
    taskType: 'main-task',
    text: 'Prepare the release',
    note: {
      paragraphs: [
        'Keep the release checklist and its supporting decisions together.',
        'Only children matching the selected view appear under this context.'
      ]
    }
  };
  const records = [
    {
      taskDocumentName: 'work.md', lineNumber: 2, group: null,
      text: 'Review the daily plan', openView: 'active', completed: false,
      note: { paragraphs: ['Start with the highest-impact task.', 'Leave room for unplanned work.'] }
    },
    {
      taskDocumentName: 'work.md', lineNumber: 8, group: 'Work',
      text: 'Send the project update', openView: 'active', completed: false
    },
    {
      taskDocumentName: 'work.md', lineNumber: 12, group: 'Work',
      text: 'Weekly planning', openView: 'active', completed: false,
      weeklyStep: 0, weeklyDates: ['2026-11-02', '2026-11-09', '2026-11-16']
    },
    {
      taskDocumentName: 'work.md', lineNumber: 20, group: 'Work',
      text: 'Verify the checklist', openView: 'active', completed: false,
      taskType: 'sub-task', main
    },
    {
      taskDocumentName: 'work.md', lineNumber: 21, group: 'Work',
      text: 'Confirm the handoff', openView: 'active', completed: false,
      taskType: 'sub-task', main
    },
    {
      taskDocumentName: 'work.md', lineNumber: 22, group: 'Work',
      text: 'Schedule the release review', openView: 'upcoming', completed: false,
      displayDate: '2026-11-10', taskType: 'sub-task', main
    },
    {
      taskDocumentName: 'work.md', lineNumber: 23, group: 'Work',
      text: 'Collect the remaining questions', openView: 'inbox', completed: false,
      taskType: 'sub-task', main
    },
    {
      taskDocumentName: 'work.md', lineNumber: 24, group: 'Work',
      text: 'Draft the release summary', openView: 'active', completed: true,
      completionDate: '2026-11-05', taskType: 'sub-task', main
    },
    {
      taskDocumentName: 'work.md', lineNumber: 30, group: 'Work',
      text: 'Book the planning session', openView: 'upcoming', completed: false,
      displayDate: '2026-11-09'
    },
    {
      taskDocumentName: 'work.md', lineNumber: 34, group: 'Work',
      text: 'Investigate a small improvement', openView: 'inbox', completed: false
    },
    {
      taskDocumentName: 'work.md', lineNumber: 38, group: 'Work',
      text: 'Archive the previous report', openView: 'active', completed: true,
      completionDate: '2026-11-06'
    },
    {
      taskDocumentName: 'personal.md', lineNumber: 2, group: null,
      text: 'Capture an idea', openView: 'inbox', completed: false,
      note: { paragraphs: ['An ordinary unscheduled reminder from another source.'] }
    },
    {
      taskDocumentName: 'personal.md', lineNumber: 8, group: 'Work',
      text: 'Send the project update', openView: 'active', completed: false
    },
    {
      taskDocumentName: 'personal.md', lineNumber: 12, group: 'Work',
      text: 'Book the planning session', openView: 'upcoming', completed: false,
      displayDate: '2026-11-12'
    },
    {
      taskDocumentName: 'personal.md', lineNumber: 16, group: 'Home',
      text: 'Replace the desk lamp', openView: 'active', completed: true,
      completionDate: '2026-11-04'
    },
    {
      taskDocumentName: 'personal.md', lineNumber: 20, group: null,
      text: 'An older completed reminder', openView: 'inbox', completed: true
    }
  ];

  if (scenario === 'long-content') {
    records[0].text = 'Review a deliberately long reminder title with 中文 mixed into the text, '
      + 'multiple clauses, and a reference that should remain usable without truncating the source content';
    records[0].note.paragraphs = [
      'This note contains a long paragraph. '.repeat(18).trim(),
      'A second paragraph preserves plain text, including <tags>, & symbols, and 中文内容.',
      'A third paragraph supports scrolling while keeping the reminder title available.'
    ];
    main.text = 'Prepare the release with a long Main context title and carefully documented handoff expectations';
    main.note.paragraphs.push('Long Main notes stay attached to the context rather than copied onto each child. '.repeat(8).trim());
    records.push({
      taskDocumentName: 'personal.md', lineNumber: 24,
      group: 'A very long source heading for a detailed personal checklist with additional context',
      text: 'A single uninterrupted token: ' + 'VeryLongReminderToken'.repeat(16),
      openView: 'active', completed: false
    });
  }

  if (['links', 'link-error', 'browser-unavailable'].includes(scenario)) {
    records.forEach((record, index) => {
      record.text = `${record.text} [link-${index + 1}](https://example.com/${index + 1}/[start::2026-12-01])`;
    });
    records[0].text += ' and [second-link](https://example.com/second)';
    records[0].note.paragraphs = ['Literal [note-link](https://example.com/note) Task Note text.'];
    main.text = 'Prepare the [release](https://example.com/release)';
  }

  const documents = ['work.md', 'personal.md'];
  if (scenario === 'partial-error') documents.push('unavailable.md');
  return { documents, records };
}

export function projectFixture(state, view, grouping) {
  const groups = [];
  const ungroupedItems = [];
  const combinedGroups = new Map();

  for (const taskDocumentName of state.documents) {
    const records = state.records.filter((record) => record.taskDocumentName === taskDocumentName);
    const documentGroups = new Map();
    const seenMains = new Set();

    for (const record of records) {
      if ((record.completed ? 'completed' : record.openView) !== view) {
        continue;
      }

      let title = record.group;
      if (view === 'completed' && grouping === 'date') {
        // A tree is one date-grouped unit, using its latest completed child's recorded date.
        const dates = (record.main
          ? records.filter((child) => child.main === record.main && child.completed)
          : [record]).map((child) => child.completionDate).filter(Boolean);
        title = dates.sort().at(-1) || 'No recorded date';
      }

      let items = ungroupedItems;
      if (title !== null) {
        const byTitle = view === 'upcoming' ? documentGroups : combinedGroups;
        if (!byTitle.has(title)) {
          const group = { title, items: [] };
          byTitle.set(title, group);
          groups.push(group);
        }
        items = byTitle.get(title).items;
      }

      if (record.main && !seenMains.has(record.main)) {
        items.push(record.main);
        seenMains.add(record.main);
      }
      const item = {
        text: record.text,
        completed: record.completed,
        reference: {
          taskDocumentName: record.taskDocumentName,
          lineNumber: record.lineNumber,
          expectedCompleted: record.completed
        }
      };
      if (record.taskType) item.taskType = record.taskType;
      if (record.note) item.note = record.note;
      if (view === 'upcoming') {
        item.displayDate = record.weeklyDates
          ? record.weeklyDates[record.weeklyStep]
          : record.displayDate;
      }
      if (view === 'active' && record.weeklyDates) {
        item.scheduleAnchor = record.weeklyDates[record.weeklyStep];
      }
      items.push(item);
    }
  }

  if (view === 'completed' && grouping === 'date') {
    groups.sort((left, right) => {
      if (left.title === right.title) return 0;
      if (left.title === 'No recorded date') return 1;
      if (right.title === 'No recorded date') return -1;
      return right.title.localeCompare(left.title);
    });
  }
  return { groups, ungroupedItems };
}
