function parseReminders(markdown) {
  const lines = splitLines(markdown);
  let currentGroup = null;
  const items = [];

  lines.forEach((line, index) => {
    const groupMatch = /^## (.*)$/.exec(line.content);
    if (groupMatch) {
      currentGroup = groupMatch[1];
      return;
    }

    const itemMatch = /^- \[([ xX])\] (.*)$/.exec(line.content);
    if (!itemMatch) {
      return;
    }

    items.push({
      reference: {
        lineNumber: index + 1,
        expectedCompleted: itemMatch[1].toLowerCase() === 'x'
      },
      group: currentGroup,
      text: itemMatch[2],
      completed: itemMatch[1].toLowerCase() === 'x'
    });
  });

  return { lines, items };
}

function getRemindersForView(document, view) {
  if (view !== 'active' && view !== 'completed') {
    throw new RangeError(`Unsupported reminder view: ${view}`);
  }

  const completed = view === 'completed';
  const groups = [];
  const ungroupedItems = [];
  const groupsByName = new Map();

  for (const item of document.items) {
    if (item.completed !== completed) {
      continue;
    }

    if (item.group === null) {
      ungroupedItems.push(item);
      continue;
    }

    let group = groupsByName.get(item.group);
    if (!group) {
      group = { title: item.group, items: [] };
      groupsByName.set(item.group, group);
      groups.push(group);
    }

    group.items.push(item);
  }

  return { groups, ungroupedItems };
}

function toggleReminder(document, reference) {
  if (!reference || !Number.isInteger(reference.lineNumber) || typeof reference.expectedCompleted !== 'boolean') {
    throw new TypeError('A reminder reference must include a line number and expected completion state.');
  }

  const lineIndex = reference.lineNumber - 1;
  const line = document.lines[lineIndex];
  if (!line) {
    throw new RangeError('The reminder reference does not point to a document line.');
  }

  const itemMatch = /^- \[([ xX])\] (.*)$/.exec(line.content);
  if (!itemMatch || (itemMatch[1].toLowerCase() === 'x') !== reference.expectedCompleted) {
    throw new RangeError('The reminder reference no longer matches the document state.');
  }

  const nextMarker = reference.expectedCompleted ? ' ' : 'x';
  const nextLines = document.lines.map((currentLine, index) => (
    index === lineIndex
      ? { ...currentLine, content: `- [${nextMarker}] ${itemMatch[2]}` }
      : currentLine
  ));

  return serializeLines(nextLines);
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
  getRemindersForView,
  parseReminders,
  toggleReminder
};
