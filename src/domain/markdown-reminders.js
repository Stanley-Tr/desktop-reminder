function parseReminders(markdown) {
  const lines = splitLines(markdown);
  let currentGroup = null;
  const items = [];
  const itemsByLineNumber = new Map();

  lines.forEach((line, index) => {
    const groupMatch = /^## (.*)$/.exec(line.content);
    if (groupMatch) {
      currentGroup = groupMatch[1];
      return;
    }

    const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(line.content);
    if (!itemMatch) {
      return;
    }

    const item = {
      reference: {
        lineNumber: index + 1,
        expectedCompleted: itemMatch[2].toLowerCase() === 'x'
      },
      group: currentGroup,
      text: removeMetadataMarkers(itemMatch[3]),
      completed: itemMatch[2].toLowerCase() === 'x',
      startDate: extractStartDate(itemMatch[3])
    };
    items.push(item);
    itemsByLineNumber.set(index + 1, item);
  });

  const taskTrees = [];
  const childLineNumbers = new Set();

  lines.forEach((line, index) => {
    if (!/^- \[([ xX])\] /.test(line.content)) {
      return;
    }

    const children = [];
    let childIndex = index + 1;
    while (childIndex < lines.length && /^(?:\t| {4})- \[([ xX])\] /.test(lines[childIndex].content)) {
      const child = itemsByLineNumber.get(childIndex + 1);
      children.push(child);
      childLineNumbers.add(childIndex + 1);
      childIndex += 1;
    }

    if (children.length > 0) {
      taskTrees.push({ main: itemsByLineNumber.get(index + 1), children });
    }
  });

  return { lines, items, taskTrees, childLineNumbers };
}

function getRemindersForView(document, view, today, completedGrouping = 'type') {
  if (view !== 'active' && view !== 'all-open' && view !== 'completed') {
    throw new RangeError(`Unsupported reminder view: ${view}`);
  }

  if (view === 'active' && (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today))) {
    throw new TypeError('Active reminder view requires a local date in YYYY-MM-DD format.');
  }

  if (view === 'completed' && completedGrouping === 'date') {
    return getCompletedRemindersByDate(document);
  }

  if (view === 'completed' && completedGrouping !== 'type') {
    throw new RangeError(`Unsupported completed reminder grouping: ${completedGrouping}`);
  }

  const groups = [];
  const ungroupedItems = [];
  const groupsByName = new Map();
  const treesByMainLine = new Map(document.taskTrees.map((tree) => [tree.main.reference.lineNumber, tree]));

  for (const item of document.items) {
    if (document.childLineNumbers.has(item.reference.lineNumber)) {
      continue;
    }

    const tree = treesByMainLine.get(item.reference.lineNumber);
    const visibleItems = tree
      ? getVisibleTreeItems(tree, view, today)
      : getVisibleStandaloneItems(document, item, view, today);

    for (const visibleItem of visibleItems) {
      addItemToView(visibleItem, groups, ungroupedItems, groupsByName);
    }
  }

  return { groups, ungroupedItems };
}

function getCompletedRemindersByDate(document) {
  const groupsByDate = new Map();
  const treesByMainLine = new Map(document.taskTrees.map((tree) => [tree.main.reference.lineNumber, tree]));

  for (const item of document.items) {
    if (document.childLineNumbers.has(item.reference.lineNumber)) {
      continue;
    }

    const tree = treesByMainLine.get(item.reference.lineNumber);
    const visibleItems = tree
      ? getVisibleTreeItems(tree, 'completed')
      : getVisibleStandaloneItems(document, item, 'completed');
    if (visibleItems.length === 0) {
      continue;
    }

    const completionDate = getCompletionDate(document, tree?.main || item) || 'No recorded date';
    const group = groupsByDate.get(completionDate) || [];
    group.push(...visibleItems);
    groupsByDate.set(completionDate, group);
  }

  const datedGroups = [...groupsByDate.entries()]
    .filter(([date]) => date !== 'No recorded date')
    .sort(([leftDate], [rightDate]) => rightDate.localeCompare(leftDate))
    .map(([title, items]) => ({ title, items }));
  const undatedItems = groupsByDate.get('No recorded date');

  if (undatedItems) {
    datedGroups.push({ title: 'No recorded date', items: undatedItems });
  }

  return { groups: datedGroups, ungroupedItems: [] };
}

function getCompletionDate(document, item) {
  const markers = Array.from(
    getItemSourceText(document, item.reference).matchAll(/\[completion::([^\]]*)\]/g)
  );

  return markers.length === 1 && isCalendarDate(markers[0][1]) ? markers[0][1] : null;
}

function getVisibleTreeItems(tree, view, today) {
  if (view === 'all-open') {
    return tree.main.completed ? [] : [
      { ...tree.main, taskType: 'main-task' },
      ...tree.children.map((child) => ({ ...child, taskType: 'sub-task' }))
    ];
  }

  if (view === 'completed') {
    return tree.main.completed ? [
      { ...tree.main, taskType: 'main-task' },
      ...tree.children.map((child) => ({ ...child, taskType: 'sub-task' }))
    ] : [];
  }

  if (tree.main.completed) {
    return [];
  }

  const unfinishedChildren = tree.children.filter((child) => !child.completed);
  const isVisible = unfinishedChildren.length === 0
    || unfinishedChildren.some((child) => !shouldHideFromActiveView(child, today));

  return isVisible ? [
    { ...tree.main, taskType: 'main-task' },
    ...tree.children.map((child) => ({ ...child, taskType: 'sub-task' }))
  ] : [];
}

function getVisibleStandaloneItems(document, item, view, today) {
  if (view === 'all-open') {
    return item.completed ? [] : [toStandaloneViewItem(document, item)];
  }

  if (item.completed !== (view === 'completed') || (view === 'active' && shouldHideFromActiveView(item, today))) {
    return [];
  }

  return [view === 'completed' ? item : toStandaloneViewItem(document, item)];
}

function toStandaloneViewItem(document, item) {
  const scheduleAnchor = getRecurringScheduleAnchor(document, item);
  return scheduleAnchor ? { ...item, scheduleAnchor } : item;
}

function getRecurringScheduleAnchor(document, item) {
  if (item.completed || isTaskTreeItem(document, item.reference.lineNumber)) {
    return null;
  }

  const sourceText = getItemSourceText(document, item.reference);
  const startMarkers = Array.from(sourceText.matchAll(/\[start::([^\]]*)\]/g));
  const repeatMarkers = Array.from(sourceText.matchAll(/\[repeat::([^\]]*)\]/g));

  if (startMarkers.length !== 1
    || !isCalendarDate(startMarkers[0][1])
    || repeatMarkers.length !== 1
    || !['workday', 'week', 'month'].includes(repeatMarkers[0][1])) {
    return null;
  }

  return startMarkers[0][1];
}

function addItemToView(item, groups, ungroupedItems, groupsByName) {
  if (item.group === null) {
    ungroupedItems.push(item);
    return;
  }

  let group = groupsByName.get(item.group);
  if (!group) {
    group = { title: item.group, items: [] };
    groupsByName.set(item.group, group);
    groups.push(group);
  }
  group.items.push(item);
}

function countUnfinishedSubtasks(document, reference) {
  const tree = findTaskTree(document, reference);
  return tree.children.filter((child) => !child.completed).length;
}

function toggleMainTask(document, reference, completionDate) {
  const tree = findTaskTree(document, reference);

  if (tree.main.completed) {
    return toggleReminder(document, reference, completionDate);
  }

  const lineNumbers = [
    tree.main.reference.lineNumber,
    ...tree.children
      .filter((child) => !child.completed)
      .map((child) => child.reference.lineNumber)
  ];
  return updateItems(document, lineNumbers, false, completionDate);
}

function findTaskTree(document, reference) {
  validateReference(reference);
  const tree = document.taskTrees.find((candidate) => (
    candidate.main.reference.lineNumber === reference.lineNumber
  ));

  if (!tree) {
    throw new RangeError('The reminder reference does not point to a main task.');
  }
  if (tree.main.completed !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }

  return tree;
}

function toggleReminder(document, reference, completionDate) {
  validateReference(reference);
  const lineIndex = reference.lineNumber - 1;
  const line = document.lines[lineIndex];
  if (!line) {
    throw new RangeError('The reminder reference does not point to a document line.');
  }

  const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(line.content);
  if (!itemMatch || (itemMatch[2].toLowerCase() === 'x') !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }

  const parentTree = document.taskTrees.find((tree) => (
    tree.children.some((child) => child.reference.lineNumber === reference.lineNumber)
  ));
  if (reference.expectedCompleted && parentTree?.main.completed) {
    return updateItems(
      document,
      [parentTree.main.reference.lineNumber, reference.lineNumber],
      true,
      completionDate
    );
  }

  return updateItems(document, [reference.lineNumber], reference.expectedCompleted, completionDate);
}

function toggleRecurringReminder(document, reference, workdays) {
  const item = findReferencedItem(document, reference);

  if (item.completed) {
    throw new RecurrenceError('RECURRENCE_TASK_NOT_OPEN');
  }
  if (isTaskTreeItem(document, reference.lineNumber)) {
    throw new RecurrenceError('RECURRENCE_TASK_NOT_INDEPENDENT');
  }

  const sourceText = getItemSourceText(document, reference);
  const startMarkers = Array.from(sourceText.matchAll(/\[start::([^\]]*)\]/g));
  const repeatMarkers = Array.from(sourceText.matchAll(/\[repeat::([^\]]*)\]/g));

  if (startMarkers.length !== 1 || !isCalendarDate(startMarkers[0][1])) {
    throw new RecurrenceError('RECURRENCE_START_MARKER_INVALID');
  }
  if (repeatMarkers.length !== 1 || !['workday', 'week', 'month'].includes(repeatMarkers[0][1])) {
    throw new RecurrenceError('RECURRENCE_REPEAT_MARKER_INVALID');
  }

  const nextStartDate = getNextRecurringDate(
    startMarkers[0][1],
    repeatMarkers[0][1],
    workdays
  );
  const lineIndex = reference.lineNumber - 1;
  const nextLines = document.lines.map((line, index) => (
    index === lineIndex
      ? { ...line, content: line.content.replace(startMarkers[0][0], `[start::${nextStartDate}]`) }
      : line
  ));

  return serializeLines(nextLines);
}

function hasRepeatMarker(document, reference) {
  return /\[repeat::[^\]]*\]/.test(getItemSourceText(document, reference));
}

function hasWorkdayRepeatMarker(document) {
  return document.items.some((item) => (
    /\[repeat::workday\]/.test(document.lines[item.reference.lineNumber - 1].content)
  ));
}

function validateChinaWorkdays(workdays) {
  if (!Array.isArray(workdays) || workdays.length === 0) {
    throw new RecurrenceError('WORKDAY_SCHEDULE_INVALID');
  }

  for (let index = 0; index < workdays.length; index += 1) {
    if (!isCalendarDate(workdays[index])
      || (index > 0 && workdays[index - 1] >= workdays[index])) {
      throw new RecurrenceError('WORKDAY_SCHEDULE_INVALID');
    }
  }

  return workdays;
}

function getNextRecurringDate(startDate, repeat, workdays) {
  if (repeat === 'workday') {
    const validatedWorkdays = validateChinaWorkdays(workdays);
    const nextWorkday = validatedWorkdays.find((workday) => workday > startDate);
    if (!nextWorkday) {
      throw new RecurrenceError('WORKDAY_SCHEDULE_EXHAUSTED');
    }
    return nextWorkday;
  }

  const date = parseCalendarDate(startDate);
  if (repeat === 'week') {
    date.setUTCDate(date.getUTCDate() + 7);
    return formatCalendarDate(date);
  }

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const targetYear = month === 12 ? year + 1 : year;
  const targetMonth = month === 12 ? 0 : month;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return formatCalendarDate(new Date(Date.UTC(targetYear, targetMonth, Math.min(day, lastDay))));
}

function findReferencedItem(document, reference) {
  validateReference(reference);
  const item = document.items.find((candidate) => (
    candidate.reference.lineNumber === reference.lineNumber
  ));

  if (!item || item.completed !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }

  return item;
}

function getItemSourceText(document, reference) {
  findReferencedItem(document, reference);
  const line = document.lines[reference.lineNumber - 1];
  const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(line?.content);

  if (!itemMatch || (itemMatch[2].toLowerCase() === 'x') !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }

  return itemMatch[3];
}

function isTaskTreeItem(document, lineNumber) {
  return document.childLineNumbers.has(lineNumber)
    || document.taskTrees.some((tree) => tree.main.reference.lineNumber === lineNumber);
}

function isCalendarDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && formatCalendarDate(parseCalendarDate(value)) === value;
}

function parseCalendarDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatCalendarDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

class RecurrenceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function updateItems(document, lineNumbers, currentlyCompleted, completionDate) {
  const lineNumberSet = new Set(lineNumbers);
  const nextLines = document.lines.map((line, index) => {
    if (!lineNumberSet.has(index + 1)) {
      return line;
    }

    const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(line.content);
    const nextMarker = currentlyCompleted ? ' ' : 'x';
    const cleanedText = removeCompletionMarkers(itemMatch[3]);
    const nextText = nextMarker === 'x'
      ? appendCompletionMarker(cleanedText, completionDate)
      : cleanedText;
    return { ...line, content: `${itemMatch[1]}- [${nextMarker}] ${nextText}` };
  });

  return serializeLines(nextLines);
}

function validateReference(reference) {
  if (!reference || !Number.isInteger(reference.lineNumber) || typeof reference.expectedCompleted !== 'boolean') {
    throw new TypeError('A reminder reference must include a line number and expected completion state.');
  }
}

function removeCompletionMarkers(text) {
  return removeMarkers(text, /\[completion::[^\]]*\]/g);
}

function removeMetadataMarkers(text) {
  return removeMarkers(
    removeMarkers(removeCompletionMarkers(text), /\[start::[^\]]*\]/g),
    /\[repeat::[^\]]*\]/g
  );
}

function removeMarkers(text, markerPattern) {
  const parts = text.split(markerPattern);

  if (parts.length === 1) {
    return text;
  }

  let cleanedText = parts[0];
  for (let index = 1; index < parts.length; index += 1) {
    const beforeMarker = cleanedText.replace(/[ \t]+$/, '');
    const afterMarker = parts[index].replace(/^[ \t]+/, '');

    cleanedText = beforeMarker && afterMarker
      ? `${beforeMarker} ${afterMarker}`
      : `${beforeMarker}${afterMarker}`;
  }

  return cleanedText.replace(/[ \t]+$/, '');
}

function extractStartDate(text) {
  const match = /\[start::([^\]]*)\]/.exec(text);
  return match ? match[1] : null;
}

function shouldHideFromActiveView(item, today) {
  return typeof item.startDate === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(item.startDate)
    && item.startDate > today;
}

function appendCompletionMarker(text, completionDate) {
  if (typeof completionDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(completionDate)) {
    throw new TypeError('Completion date must use YYYY-MM-DD format.');
  }

  return text ? `${text} [completion::${completionDate}]` : `[completion::${completionDate}]`;
}

function splitLines(markdown) {
  if (typeof markdown !== 'string') {
    throw new TypeError('Reminder Markdown must be a string.');
  }

  const lines = [];
  const linePattern = /([^\r\n]*)(\r\n|\n|\r)/g;
  let lastIndex = 0;
  let match;

  while ((match = linePattern.exec(markdown)) !== null) {
    lines.push({ content: match[1], ending: match[2] });
    lastIndex = linePattern.lastIndex;
  }

  if (lastIndex < markdown.length || markdown.length === 0) {
    lines.push({ content: markdown.slice(lastIndex), ending: '' });
  }

  return lines;
}

function serializeLines(lines) {
  return lines.map((line) => `${line.content}${line.ending}`).join('');
}

module.exports = {
  countUnfinishedSubtasks,
  getRemindersForView,
  hasRepeatMarker,
  hasWorkdayRepeatMarker,
  parseReminders,
  toggleMainTask,
  toggleRecurringReminder,
  toggleReminder,
  validateChinaWorkdays
};
