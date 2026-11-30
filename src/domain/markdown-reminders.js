function parseReminders(markdown) {
  const lines = splitLines(markdown);
  const noteCandidates = findTaskNoteCandidates(lines);
  const provisionalTaskTreeDescriptors = findTaskTreeDescriptors(lines, noteCandidates);
  const provisionalChildLineNumbers = new Set(provisionalTaskTreeDescriptors.flatMap((tree) => (
    tree.childLineIndexes.map((lineIndex) => lineIndex + 1)
  )));
  const { notesByHostLineIndex, suppressedLineIndexes } = selectValidTaskNotes(
    lines,
    noteCandidates,
    provisionalTaskTreeDescriptors,
    provisionalChildLineNumbers
  );
  const taskTreeDescriptors = provisionalTaskTreeDescriptors.filter((tree) => (
    !suppressedLineIndexes.has(tree.mainLineIndex)
    && tree.childLineIndexes.every((lineIndex) => !suppressedLineIndexes.has(lineIndex))
  ));
  const childLineNumbers = new Set(taskTreeDescriptors.flatMap((tree) => (
    tree.childLineIndexes.map((lineIndex) => lineIndex + 1)
  )));
  const items = [];
  const itemsByLineNumber = new Map();
  let currentGroup = null;

  lines.forEach((line, index) => {
    if (suppressedLineIndexes.has(index)) {
      return;
    }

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
    const note = notesByHostLineIndex.get(index);
    if (note) {
      item.note = note;
    }
    items.push(item);
    itemsByLineNumber.set(index + 1, item);
  });

  const taskTrees = taskTreeDescriptors.map((tree) => {
    const main = {
      group: currentGroupAt(lines, tree.mainLineIndex, suppressedLineIndexes),
      text: tree.text
    };
    const note = notesByHostLineIndex.get(tree.mainLineIndex);
    if (note) {
      main.note = note;
    }
    return {
      main,
      children: tree.childLineIndexes.map((lineIndex) => itemsByLineNumber.get(lineIndex + 1))
    };
  });

  return { lines, items, taskTrees, childLineNumbers };
}

function findTaskNoteCandidates(lines) {
  const candidates = new Map();

  lines.forEach((line, hostLineIndex) => {
    if (!isPotentialNoteHost(line.content) || lines[hostLineIndex + 1]?.content !== '[note]') {
      return;
    }

    let closingLineIndex = hostLineIndex + 2;
    while (closingLineIndex < lines.length && lines[closingLineIndex].content !== '[/note]') {
      if (lines[closingLineIndex].content === '[note]') {
        return;
      }
      closingLineIndex += 1;
    }
    if (closingLineIndex === lines.length) {
      return;
    }

    const paragraphs = parseNoteParagraphs(lines.slice(hostLineIndex + 2, closingLineIndex));
    if (paragraphs.length === 0) {
      return;
    }

    candidates.set(hostLineIndex, {
      closingLineIndex,
      note: { paragraphs }
    });
  });

  return candidates;
}

function findTaskTreeDescriptors(lines, noteCandidates) {
  const taskTrees = [];

  lines.forEach((line, mainLineIndex) => {
    const mainMatch = /^- (?!\[[ xX]\] )(.*)$/.exec(line.content);
    if (!mainMatch) {
      return;
    }

    const noteCandidate = noteCandidates.get(mainLineIndex);
    const childLineIndexes = [];
    let childLineIndex = noteCandidate ? noteCandidate.closingLineIndex + 1 : mainLineIndex + 1;
    while (childLineIndex < lines.length && isDirectSubTask(lines[childLineIndex].content)) {
      childLineIndexes.push(childLineIndex);
      childLineIndex += 1;
    }
    if (childLineIndexes.length > 0) {
      taskTrees.push({
        mainLineIndex,
        text: mainMatch[1],
        childLineIndexes
      });
    }
  });

  return taskTrees;
}

function selectValidTaskNotes(lines, noteCandidates, taskTreeDescriptors, childLineNumbers) {
  const mainLineIndexes = new Set(taskTreeDescriptors.map((tree) => tree.mainLineIndex));
  const notesByHostLineIndex = new Map();
  const suppressedLineIndexes = new Set();

  for (const [hostLineIndex, candidate] of noteCandidates) {
    if (mainLineIndexes.has(hostLineIndex)
      || (isCheckboxTask(lines[hostLineIndex].content) && !childLineNumbers.has(hostLineIndex + 1))) {
      notesByHostLineIndex.set(hostLineIndex, candidate.note);
      for (let lineIndex = hostLineIndex + 1; lineIndex <= candidate.closingLineIndex; lineIndex += 1) {
        suppressedLineIndexes.add(lineIndex);
      }
    }
  }

  return { notesByHostLineIndex, suppressedLineIndexes };
}

function isPotentialNoteHost(line) {
  return isCheckboxTask(line) || /^- (?!\[[ xX]\] )(.*)$/.test(line);
}

function isCheckboxTask(line) {
  return /^(\s*)- \[[ xX]\] /.test(line);
}

function isDirectSubTask(line) {
  return /^(?:\t| {4})- \[[ xX]\] /.test(line);
}

function parseNoteParagraphs(lines) {
  const paragraphs = [];
  let paragraphLines = [];

  for (const line of lines) {
    if (line.content.trim() === '') {
      if (paragraphLines.length > 0) {
        paragraphs.push(paragraphLines.join('\n'));
        paragraphLines = [];
      }
      continue;
    }
    paragraphLines.push(line.content);
  }
  if (paragraphLines.length > 0) {
    paragraphs.push(paragraphLines.join('\n'));
  }

  return paragraphs;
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
  const markers = getMetadataMatches(getItemSourceText(document, item.reference), /\[completion::([^\]]*)\]/g);
  return markers.length === 1 && isCalendarDate(markers[0][1]) ? markers[0][1] : null;
}

function getRecurringScheduleAnchor(document, item) {
  if (item.completed || isTaskTreeItem(document, item.reference.lineNumber)) {
    return null;
  }
  const sourceText = getItemSourceText(document, item.reference);
  const startMarkers = getMetadataMatches(sourceText, /\[start::([^\]]*)\]/g);
  const repeatMarkers = getMetadataMatches(sourceText, /\[repeat::([^\]]*)\]/g);
  if (startMarkers.length !== 1 || !isCalendarDate(startMarkers[0][1])
    || repeatMarkers.length !== 1 || !isSupportedRepeatMarker(repeatMarkers[0][1])) {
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
  const startMarkers = getMetadataMatches(sourceText, /\[start::([^\]]*)\]/g);
  const repeatMarkers = getMetadataMatches(sourceText, /\[repeat::([^\]]*)\]/g);
  if (startMarkers.length !== 1 || !isCalendarDate(startMarkers[0][1])) {
    throw new RecurrenceError('RECURRENCE_START_MARKER_INVALID');
  }
  if (repeatMarkers.length !== 1 || !isSupportedRepeatMarker(repeatMarkers[0][1])) {
    throw new RecurrenceError('RECURRENCE_REPEAT_MARKER_INVALID');
  }
  const nextStartDate = getNextRecurringDate(startMarkers[0][1], repeatMarkers[0][1], workdays);
  const lineIndex = reference.lineNumber - 1;
  return serializeLines(document.lines.map((line, index) => (
    index === lineIndex
      ? {
        ...line,
        content: line.content.slice(0, line.content.length - sourceText.length + startMarkers[0].index)
          + `[start::${nextStartDate}]`
          + sourceText.slice(startMarkers[0].index + startMarkers[0][0].length)
      }
      : line
  )));
}

function hasRepeatMarker(document, reference) {
  return getMetadataMatches(getItemSourceText(document, reference), /\[repeat::[^\]]*\]/g).length > 0;
}

function hasWorkdayRepeatMarker(document) {
  return document.items.some((item) => getMetadataMatches(
    document.lines[item.reference.lineNumber - 1].content, /\[repeat::workday(?::[^\]]*)?\]/g
  ).length > 0);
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
  const workdayCount = getWorkdayCount(repeat);
  if (workdayCount !== null) {
    const suppliedWorkdays = typeof workdays === 'function' ? workdays() : workdays;
    const laterWorkdays = validateChinaWorkdays(suppliedWorkdays).filter((workday) => workday > startDate);
    if (laterWorkdays.length < workdayCount) {
      throw new RecurrenceError('WORKDAY_SCHEDULE_EXHAUSTED');
    }
    return laterWorkdays[workdayCount - 1];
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

function isSupportedRepeatMarker(repeat) {
  return ['week', 'month'].includes(repeat) || getWorkdayCount(repeat) !== null;
}

function getWorkdayCount(repeat) {
  if (repeat === 'workday') {
    return 1;
  }
  const match = /^workday:([1-9]\d*)$/.exec(repeat);
  return match ? Number(match[1]) : null;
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
  const markers = getMetadataMatches(text, markerPattern);
  if (markers.length === 0) {
    return text;
  }
  let cleanedText = text.slice(0, markers[0].index);
  for (let index = 0; index < markers.length; index += 1) {
    const beforeMarker = cleanedText.replace(/[ \t]+$/, '');
    const end = markers[index].index + markers[index][0].length;
    const afterMarker = text.slice(end, markers[index + 1]?.index).replace(/^[ \t]+/, '');
    cleanedText = beforeMarker && afterMarker ? `${beforeMarker} ${afterMarker}` : `${beforeMarker}${afterMarker}`;
  }
  return cleanedText.replace(/[ \t]+$/, '');
}

function extractStartDate(text) {
  return getMetadataMatches(text, /\[start::([^\]]*)\]/g)[0]?.[1] ?? null;
}

function getMetadataMatches(text, pattern) {
  const urlRanges = findLinkUrlRanges(text);
  return Array.from(text.matchAll(pattern)).filter((match) => !urlRanges.some(
    ({ start, end }) => match.index >= start && match.index < end
  ));
}

function findLinkUrlRanges(text) {
  const ranges = [];
  let bracketDepth = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\\') {
      index += 1;
      continue;
    }
    if (text[index] === '[') {
      if (bracketDepth === 0 && text[index - 1] !== '!') {
        const match = /^\[([^\[\]\\\r\n]+)\]\((https?:\/\/[^\s()\\]+)\)/i.exec(text.slice(index));
        if (match && match[1].trim() && isHttpUrl(match[2])) {
          const start = index + match[1].length + 3;
          ranges.push({ start, end: start + match[2].length });
          index += match[0].length - 1;
          continue;
        }
      }
      bracketDepth += 1;
    } else if (text[index] === ']' && bracketDepth > 0) {
      bracketDepth -= 1;
    }
  }
  return ranges;
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch (error) {
    if (error instanceof TypeError) {
      return false;
    }
    throw error;
  }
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

function currentGroupAt(lines, index, suppressedLineIndexes) {
  for (let cursor = index; cursor >= 0; cursor -= 1) {
    if (suppressedLineIndexes?.has(cursor)) {
      continue;
    }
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
