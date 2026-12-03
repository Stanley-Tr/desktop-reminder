const MIN_VISIBLE_WIDTH = 48;
const MIN_VISIBLE_HEIGHT = 18;

function resolveWindowBounds(stateWindow, settingsWindow, workArea, allWorkAreas = null) {
  validateSettings(settingsWindow);
  validateWorkArea(workArea);

  const defaultBounds = createDefaultBounds(settingsWindow, workArea);
  if (!isValidStateWindow(stateWindow)) {
    return defaultBounds;
  }

  const bounds = {
    x: stateWindow.x,
    y: stateWindow.y,
    width: Math.max(stateWindow.width, settingsWindow.minimumWidth),
    height: Math.max(stateWindow.height, settingsWindow.minimumHeight)
  };

  const validAreas = Array.isArray(allWorkAreas)
    ? allWorkAreas.filter(isValidWorkArea)
    : [];
  const candidateAreas = validAreas.length > 0 ? validAreas : [workArea];

  const isVisibleOnAnyDisplay = candidateAreas.some((area) => hasUsableIntersection(bounds, area));
  return isVisibleOnAnyDisplay ? bounds : defaultBounds;
}

function createDefaultBounds(settingsWindow, workArea) {
  validateSettings(settingsWindow);
  validateWorkArea(workArea);

  const width = Math.max(settingsWindow.defaultWidth, settingsWindow.minimumWidth);
  const height = Math.max(settingsWindow.defaultHeight, settingsWindow.minimumHeight);

  return {
    x: Math.max(workArea.x, workArea.x + workArea.width - width - settingsWindow.screenMargin),
    y: Math.max(workArea.y, workArea.y + workArea.height - height - settingsWindow.screenMargin),
    width,
    height
  };
}

function isValidStateWindow(value) {
  return isObject(value)
    && isFiniteNumber(value.x)
    && isFiniteNumber(value.y)
    && isFiniteNumber(value.width)
    && value.width > 0
    && isFiniteNumber(value.height)
    && value.height > 0;
}

function hasUsableIntersection(bounds, workArea) {
  const overlapWidth = Math.min(bounds.x + bounds.width, workArea.x + workArea.width)
    - Math.max(bounds.x, workArea.x);
  const overlapHeight = Math.min(bounds.y + bounds.height, workArea.y + workArea.height)
    - Math.max(bounds.y, workArea.y);
  const requiredWidth = Math.min(MIN_VISIBLE_WIDTH, bounds.width, workArea.width);
  const requiredHeight = Math.min(MIN_VISIBLE_HEIGHT, bounds.height, workArea.height);
  return overlapWidth >= requiredWidth && overlapHeight >= requiredHeight;
}

function validateSettings(settingsWindow) {
  if (!isObject(settingsWindow)
    || !isFiniteNumber(settingsWindow.defaultWidth)
    || !isFiniteNumber(settingsWindow.defaultHeight)
    || !isFiniteNumber(settingsWindow.minimumWidth)
    || !isFiniteNumber(settingsWindow.minimumHeight)
    || !isFiniteNumber(settingsWindow.screenMargin)) {
    throw new TypeError('Window settings must contain finite numeric dimensions and margin.');
  }
}

function isValidWorkArea(workArea) {
  return isObject(workArea)
    && isFiniteNumber(workArea.x)
    && isFiniteNumber(workArea.y)
    && isFiniteNumber(workArea.width)
    && workArea.width > 0
    && isFiniteNumber(workArea.height)
    && workArea.height > 0;
}

function validateWorkArea(workArea) {
  if (!isValidWorkArea(workArea)) {
    throw new TypeError('Work area must contain positive finite dimensions.');
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return Number.isFinite(value);
}

module.exports = {
  MIN_VISIBLE_WIDTH,
  MIN_VISIBLE_HEIGHT,
  createDefaultBounds,
  resolveWindowBounds
};
