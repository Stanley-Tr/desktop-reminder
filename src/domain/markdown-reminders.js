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

function getRemindersForView(document, view, today) {
  if (view !== 'active' && view !== 'all-open' && view !== 'completed') {
    throw new RangeError(`Unsupported reminder view: ${view}`);
  }

  if (view === 'active' && (typeof today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(today))) {
    throw new TypeError('Active reminder view requires a local date in YYYY-MM-DD format.');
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
      : getVisibleStandaloneItems(item, view, today);

    for (const visibleItem of visibleItems) {
      addItemToView(visibleItem, groups, ungroupedItems, groupsByName);
    }
  }

  return { groups, ungroupedItems };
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

function getVisibleStandaloneItems(item, view, today) {
  if (view === 'all-open') {
    return item.completed ? [] : [item];
  }

  if (item.completed !== (view === 'completed') || (view === 'active' && shouldHideFromActiveView(item, today))) {
    return [];
  }

  return [item];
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
  return removeMarkers(removeCompletionMarkers(text), /\[start::[^\]]*\]/g);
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
  parseReminders,
  toggleMainTask,
  toggleReminder
};
