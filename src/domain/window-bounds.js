function resolveWindowBounds(stateWindow, settingsWindow, workArea) {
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

  return isFullyOffScreen(bounds, workArea) ? defaultBounds : bounds;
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

function isFullyOffScreen(bounds, workArea) {
  return bounds.x + bounds.width <= workArea.x
    || bounds.x >= workArea.x + workArea.width
    || bounds.y + bounds.height <= workArea.y
    || bounds.y >= workArea.y + workArea.height;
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

function validateWorkArea(workArea) {
  if (!isObject(workArea)
    || !isFiniteNumber(workArea.x)
    || !isFiniteNumber(workArea.y)
    || !isFiniteNumber(workArea.width)
    || workArea.width <= 0
    || !isFiniteNumber(workArea.height)
    || workArea.height <= 0) {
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
  createDefaultBounds,
  resolveWindowBounds
};
