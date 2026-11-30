const DEFAULT_BROWSER_COMMAND = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const DEFAULT_SETTINGS = Object.freeze({
  window: Object.freeze({
    defaultWidth: 360,
    defaultHeight: 480,
    minimumWidth: 260,
    minimumHeight: 180,
    initialPosition: 'bottom-right',
    screenMargin: 24,
    backgroundColor: '#DCE6F2',
    backgroundOpacity: 0.88,
    cornerRadius: 24,
    outerPadding: 18
  }),
  text: Object.freeze({
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", sans-serif',
    itemFontSize: 15,
    itemColor: '#40516B',
    groupFontSize: 17,
    groupColor: '#29405F',
    groupFontWeight: 650
  }),
  layout: Object.freeze({
    groupSpacing: 18,
    itemSpacing: 8,
    checkboxTextSpacing: 10
  }),
  checkbox: Object.freeze({
    size: 18,
    accentColor: '#4A79B8',
    hoverColor: '#315F9E'
  }),
  emptyState: Object.freeze({
    activeTitle: '✓ All done',
    activeMessage: '今天的提醒都完成了',
    completedTitle: 'No completed items',
    completedMessage: '还没有已完成的提醒',
    upcomingTitle: 'No upcoming items',
    upcomingMessage: '没有即将开始的提醒',
    inboxTitle: 'Inbox is clear',
    inboxMessage: '没有未安排的提醒'
  }),
  editor: Object.freeze({
    command: 'C:\\Program Files\\Notepad++\\notepad++.exe'
  }),
  browser: Object.freeze({
    command: DEFAULT_BROWSER_COMMAND
  }),
  shortcut: Object.freeze({
    show: 'CommandOrControl+Alt+R'
  })
});

function parseSettings(json) {
  let candidate;

  try {
    candidate = JSON.parse(json);
  } catch {
    return createDefaultSettings();
  }

  return mergeSettings(candidate);
}

function mergeSettings(candidate) {
  if (!isObject(candidate)) {
    return createDefaultSettings();
  }

  return {
    window: mergeSection(candidate.window, DEFAULT_SETTINGS.window, {
      defaultWidth: isPositiveNumber,
      defaultHeight: isPositiveNumber,
      minimumWidth: isPositiveNumber,
      minimumHeight: isPositiveNumber,
      initialPosition: (value) => value === 'bottom-right',
      screenMargin: isNonNegativeNumber,
      backgroundColor: isColor,
      backgroundOpacity: (value) => isNumberInRange(value, 0, 1),
      cornerRadius: isNonNegativeNumber,
      outerPadding: isNonNegativeNumber
    }),
    text: mergeSection(candidate.text, DEFAULT_SETTINGS.text, {
      fontFamily: isNonEmptyString,
      itemFontSize: isPositiveNumber,
      itemColor: isColor,
      groupFontSize: isPositiveNumber,
      groupColor: isColor,
      groupFontWeight: isPositiveNumber
    }),
    layout: mergeSection(candidate.layout, DEFAULT_SETTINGS.layout, {
      groupSpacing: isNonNegativeNumber,
      itemSpacing: isNonNegativeNumber,
      checkboxTextSpacing: isNonNegativeNumber
    }),
    checkbox: mergeSection(candidate.checkbox, DEFAULT_SETTINGS.checkbox, {
      size: isPositiveNumber,
      accentColor: isColor,
      hoverColor: isColor
    }),
    emptyState: mergeSection(candidate.emptyState, DEFAULT_SETTINGS.emptyState, {
      activeTitle: isString,
      activeMessage: isString,
      completedTitle: isString,
      completedMessage: isString,
      upcomingTitle: isString,
      upcomingMessage: isString,
      inboxTitle: isString,
      inboxMessage: isString
    }),
    editor: mergeSection(candidate.editor, DEFAULT_SETTINGS.editor, {
      command: isNonEmptyString
    }),
    browser: mergeBrowserSettings(candidate.browser),
    shortcut: mergeSection(candidate.shortcut, DEFAULT_SETTINGS.shortcut, {
      show: isNonEmptyString
    })
  };
}

function mergeBrowserSettings(candidate) {
  if (candidate === undefined || (isObject(candidate) && !Object.hasOwn(candidate, 'command'))) {
    return { ...DEFAULT_SETTINGS.browser };
  }

  const command = isObject(candidate) ? candidate.command : undefined;
  return { command: isNonEmptyString(command) ? command : '' };
}

function createDefaultSettings() {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

function mergeSection(candidate, defaults, validators) {
  const source = isObject(candidate) ? candidate : {};
  const result = {};

  for (const [key, defaultValue] of Object.entries(defaults)) {
    result[key] = validators[key](source[key]) ? source[key] : defaultValue;
  }

  return result;
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isString(value) {
  return typeof value === 'string';
}

function isNonEmptyString(value) {
  return isString(value) && value.length > 0;
}

function isPositiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

function isNonNegativeNumber(value) {
  return Number.isFinite(value) && value >= 0;
}

function isNumberInRange(value, minimum, maximum) {
  return Number.isFinite(value) && value >= minimum && value <= maximum;
}

function isColor(value) {
  return typeof value === 'string' && /^#[\dA-Fa-f]{6}$/.test(value);
}

module.exports = {
  DEFAULT_BROWSER_COMMAND,
  DEFAULT_SETTINGS,
  createDefaultSettings,
  mergeSettings,
  parseSettings
};
