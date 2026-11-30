(function exposeSimpleMarkdownLinks(global) {
  function findSimpleMarkdownLinks(text) {
    if (typeof text !== 'string') {
      throw new TypeError('Task text must be a string.');
    }

    const links = [];
    let bracketDepth = 0;
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '\\') {
        index += 1;
        continue;
      }

      if (text[index] === '[') {
        if (bracketDepth === 0 && text[index - 1] !== '!') {
          const match = /^\[([^\[\]\\\r\n]+)\]\((https?:\/\/[^\s()\\]+)\)/i.exec(text.slice(index));
          if (match && match[1].trim() && isValidHttpUrl(match[2])) {
            const start = index;
            const urlStart = index + match[1].length + 3;
            const urlEnd = urlStart + match[2].length;
            const end = index + match[0].length;
            links.push({ label: match[1], url: match[2], start, end, urlStart, urlEnd });
            index = end - 1;
            continue;
          }
        }
        bracketDepth += 1;
      } else if (text[index] === ']' && bracketDepth > 0) {
        bracketDepth -= 1;
      }
    }

    return links;
  }

  function isValidHttpUrl(value) {
    if (typeof value !== 'string' || !/^https?:\/\/[^/?#]+/i.test(value) || /[\s()\\]/.test(value)) {
      return false;
    }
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

  const api = Object.freeze({ findSimpleMarkdownLinks, isValidHttpUrl });
  global.desktopReminderLinks = api;
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
}(globalThis));
