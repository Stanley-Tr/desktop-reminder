(function exposeTaskDocumentNameValidation(global) {
  function isValidTaskDocumentName(name) {
    if (typeof name !== 'string' || name.length <= 3) {
      return false;
    }
    if (name === '.' || name === '..') {
      return false;
    }
    if (/[\\/:]/.test(name) || /[\u0000-\u001f]/.test(name)) {
      return false;
    }
    return name.toLowerCase().endsWith('.md');
  }

  function assertValidTaskDocumentName(name, message = 'Task Document name must be a direct Markdown file name.') {
    if (!isValidTaskDocumentName(name)) {
      throw new TypeError(message);
    }
    return name;
  }

  const api = Object.freeze({ isValidTaskDocumentName, assertValidTaskDocumentName });
  global.desktopReminderTaskDocumentName = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
}(globalThis));
