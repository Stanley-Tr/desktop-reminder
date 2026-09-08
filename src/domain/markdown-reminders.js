function parseReminders(markdown) {
  const lines = splitLines(markdown);
  const items = [];
  const itemsByLineNumber = new Map();
  let currentGroup = null;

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
    const mainMatch = /^- (?!\[[ xX]\] )(.*)$/.exec(line.content);
    if (!mainMatch) {
      return;
    }

    const children = [];
    let childIndex = index + 1;
    while (childIndex < lines.length && /^(?:\t| {4})- \[[ xX]\] /.test(lines[childIndex].content)) {
      const child = itemsByLineNumber.get(childIndex + 1);
      children.push(child);
      childLineNumbers.add(childIndex + 1);
      childIndex += 1;
    }
    if (children.length > 0) {
      taskTrees.push({
        main: { group: currentGroupAt(lines, index), text: mainMatch[1] },
        children
      });
    }
  });

  return { lines, items, taskTrees, childLineNumbers };
}

function getRemindersForView(document, view, today, completedGrouping = 'date') {
  validateView(view);
  if (view !== 'completed' && !isCalendarDate(today)) {
    throw new TypeError('Open reminder views require a local date in YYYY-MM-DD format.');
  }
  if (view === 'completed' && completedGrouping !== 'type' && completedGrouping !== 'date') {
    throw new RangeError(`Unsupported completed reminder grouping: ${completedGrouping}`);
  }

  return view === 'completed' && completedGrouping === 'date'
    ? getCompletedRemindersByDate(document)
    : getRemindersByType(document, view, today);
}

function getRemindersByType(document, view, today) {
  const groups = [];
  const ungroupedItems = [];
  const groupsByName = new Map();
  for (const unit of getViewUnits(document, view, today)) {
    for (const item of unit.items) {
      addItemToView(item, groups, ungroupedItems, groupsByName);
    }
  }
  return { groups, ungroupedItems };
}

function getCompletedRemindersByDate(document) {
  const groupsByDate = new Map();
  for (const unit of getViewUnits(document, 'completed')) {
    const title = getUnitCompletionDate(document, unit) || 'No recorded date';
    const items = groupsByDate.get(title) || [];
    items.push(...unit.items);
    groupsByDate.set(title, items);
  }
  const groups = [...groupsByDate.entries()]
    .filter(([title]) => title !== 'No recorded date')
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([title, items]) => ({ title, items }));
  if (groupsByDate.has('No recorded date')) {
    groups.push({ title: 'No recorded date', items: groupsByDate.get('No recorded date') });
  }
  return { groups, ungroupedItems: [] };
}

function getViewUnits(document, view, today) {
  const treesByFirstChildLine = new Map(document.taskTrees.map((tree) => [
    tree.children[0].reference.lineNumber, tree
  ]));
  const units = [];

  for (const item of document.items) {
    if (document.childLineNumbers.has(item.reference.lineNumber)) {
      const tree = treesByFirstChildLine.get(item.reference.lineNumber);
      if (tree) {
        const children = tree.children
          .filter((child) => classifyItem(child, today) === view)
          .map((child) => toViewItem(document, child, view, 'sub-task'));
        if (children.length > 0) {
          units.push({
            tree,
            items: [{ ...tree.main, taskType: 'main-task' }, ...children]
          });
        }
      }
      continue;
    }
    if (classifyItem(item, today) === view) {
      units.push({ item, items: [toViewItem(document, item, view)] });
    }
  }
  return units;
}

function classifyItem(item, today) {
  if (item.completed) {
    return 'completed';
  }
  if (!isCalendarDate(item.startDate)) {
    return 'inbox';
  }
  return item.startDate <= today ? 'active' : 'upcoming';
}

function toViewItem(document, item, view, taskType) {
  const result = taskType ? { ...item, taskType } : { ...item };
  if (view === 'upcoming') {
    return { ...result, displayDate: item.startDate };
  }
  if (view === 'active') {
    const scheduleAnchor = getRecurringScheduleAnchor(document, item);
    return scheduleAnchor ? { ...result, scheduleAnchor } : result;
  }
  return result;
}

function getUnitCompletionDate(document, unit) {
  if (unit.tree) {
    const dates = unit.tree.children
      .filter((child) => child.completed)
      .map((child) => getCompletionDate(document, child))
      .filter(Boolean);
    return dates.sort().at(-1) || null;
  }
  return getCompletionDate(document, unit.item);
}

function getCompletionDate(document, item) {
  const markers = Array.from(getItemSourceText(document, item.reference).matchAll(/\[completion::([^\]]*)\]/g));
  return markers.length === 1 && isCalendarDate(markers[0][1]) ? markers[0][1] : null;
}

function getRecurringScheduleAnchor(document, item) {
  if (item.completed || isTaskTreeItem(document, item.reference.lineNumber)) {
    return null;
  }
  const sourceText = getItemSourceText(document, item.reference);
  const startMarkers = Array.from(sourceText.matchAll(/\[start::([^\]]*)\]/g));
  const repeatMarkers = Array.from(sourceText.matchAll(/\[repeat::([^\]]*)\]/g));
  if (startMarkers.length !== 1 || !isCalendarDate(startMarkers[0][1])
    || repeatMarkers.length !== 1 || !['workday', 'week', 'month'].includes(repeatMarkers[0][1])) {
    return null;
  }
  return startMarkers[0][1];
}

function addItemToView(item, groups, ungroupedItems, groupsByName) {
  if (item.group === null || item.group === undefined) {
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

function toggleReminder(document, reference, completionDate) {
  validateReference(reference);
  const item = findReferencedItem(document, reference);
  return updateItems(document, [item.reference.lineNumber], item.completed, completionDate);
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
  const nextStartDate = getNextRecurringDate(startMarkers[0][1], repeatMarkers[0][1], workdays);
  const lineIndex = reference.lineNumber - 1;
  return serializeLines(document.lines.map((line, index) => (
    index === lineIndex
      ? { ...line, content: line.content.replace(startMarkers[0][0], `[start::${nextStartDate}]`) }
      : line
  )));
}

function hasRepeatMarker(document, reference) {
  return /\[repeat::[^\]]*\]/.test(getItemSourceText(document, reference));
}

function hasWorkdayRepeatMarker(document) {
  return document.items.some((item) => /\[repeat::workday\]/.test(
    document.lines[item.reference.lineNumber - 1].content
  ));
}

function validateChinaWorkdays(workdays) {
  if (!Array.isArray(workdays) || workdays.length === 0) {
    throw new RecurrenceError('WORKDAY_SCHEDULE_INVALID');
  }
  for (let index = 0; index < workdays.length; index += 1) {
    if (!isCalendarDate(workdays[index]) || (index > 0 && workdays[index - 1] >= workdays[index])) {
      throw new RecurrenceError('WORKDAY_SCHEDULE_INVALID');
    }
  }
  return workdays;
}

function getNextRecurringDate(startDate, repeat, workdays) {
  if (repeat === 'workday') {
    const nextWorkday = validateChinaWorkdays(workdays).find((workday) => workday > startDate);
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
  const item = document.items.find((candidate) => candidate.reference.lineNumber === reference.lineNumber);
  if (!item || item.completed !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }
  return item;
}

function getItemSourceText(document, reference) {
  const item = findReferencedItem(document, reference);
  const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(document.lines[item.reference.lineNumber - 1]?.content);
  if (!itemMatch || (itemMatch[2].toLowerCase() === 'x') !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }
  return itemMatch[3];
}

function isTaskTreeItem(document, lineNumber) {
  return document.childLineNumbers.has(lineNumber);
}

function updateItems(document, lineNumbers, currentlyCompleted, completionDate) {
  const lineNumberSet = new Set(lineNumbers);
  return serializeLines(document.lines.map((line, index) => {
    if (!lineNumberSet.has(index + 1)) {
      return line;
    }
    const itemMatch = /^(\s*)- \[([ xX])\] (.*)$/.exec(line.content);
    const nextMarker = currentlyCompleted ? ' ' : 'x';
    const cleanedText = removeCompletionMarkers(itemMatch[3]);
    const nextText = nextMarker === 'x' ? appendCompletionMarker(cleanedText, completionDate) : cleanedText;
    return { ...line, content: `${itemMatch[1]}- [${nextMarker}] ${nextText}` };
  }));
}

function validateView(view) {
  if (!['active', 'completed', 'upcoming', 'inbox'].includes(view)) {
    throw new RangeError(`Unsupported reminder view: ${view}`);
  }
}

function validateReference(reference) {
  if (!reference || !Number.isInteger(reference.lineNumber) || typeof reference.expectedCompleted !== 'boolean') {
    throw new TypeError('A reminder reference must include a line number and expected completion state.');
  }
}

function isCalendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && formatCalendarDate(parseCalendarDate(value)) === value;
}

function parseCalendarDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatCalendarDate(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function removeCompletionMarkers(text) {
  return removeMarkers(text, /\[completion::[^\]]*\]/g);
}

function removeMetadataMarkers(text) {
  return removeMarkers(removeMarkers(removeCompletionMarkers(text), /\[start::[^\]]*\]/g), /\[repeat::[^\]]*\]/g);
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
    cleanedText = beforeMarker && afterMarker ? `${beforeMarker} ${afterMarker}` : `${beforeMarker}${afterMarker}`;
  }
  return cleanedText.replace(/[ \t]+$/, '');
}

function extractStartDate(text) {
  return /\[start::([^\]]*)\]/.exec(text)?.[1] ?? null;
}

function appendCompletionMarker(text, completionDate) {
  if (!isCalendarDate(completionDate)) {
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

function currentGroupAt(lines, index) {
  for (let cursor = index; cursor >= 0; cursor -= 1) {
    const match = /^## (.*)$/.exec(lines[cursor].content);
    if (match) {
      return match[1];
    }
  }
  return null;
}

class RecurrenceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

module.exports = {
  getRemindersForView,
  hasRepeatMarker,
  hasWorkdayRepeatMarker,
  parseReminders,
  toggleRecurringReminder,
  toggleReminder,
  validateChinaWorkdays
};
