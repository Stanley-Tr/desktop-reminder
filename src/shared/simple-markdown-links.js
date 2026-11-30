(function exposeSimpleMarkdownLinks(global) {
  function findSimpleMarkdownLinks(text) {
    if (typeof text !== 'string') {
      throw new TypeError('Task text must be a string.');
    }

    const links = [];
    const matchingClosers = findMatchingClosingBrackets(text);
    const openBrackets = [];
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '\\') {
        index += 1;
        continue;
      }

      if (text[index] === '[') {
        const match = text[index - 1] === '!'
          ? null
          : /^\[([^\[\]\\\r\n]+)\]\((https?:\/\/[^\s()\\]+)\)/i.exec(text.slice(index));
        if (match && match[1].trim() && isValidHttpUrl(match[2])
          && !isNestedInBalancedBrackets(openBrackets, matchingClosers, index + match[0].length)) {
          const start = index;
          const urlStart = index + match[1].length + 3;
          const urlEnd = urlStart + match[2].length;
          const end = index + match[0].length;
          links.push({ label: match[1], url: match[2], start, end, urlStart, urlEnd });
          index = end - 1;
          continue;
        }
        openBrackets.push(index);
      } else if (text[index] === ']' && openBrackets.length > 0) {
        openBrackets.pop();
      }
    }

    return links;
  }

  function findMatchingClosingBrackets(text) {
    const openBrackets = [];
    const matchingClosers = new Map();
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '\\') {
        index += 1;
        continue;
      }
      if (text[index] === '[') {
        openBrackets.push(index);
      } else if (text[index] === ']' && openBrackets.length > 0) {
        matchingClosers.set(openBrackets.pop(), index);
      }
    }
    return matchingClosers;
  }

  function isNestedInBalancedBrackets(openBrackets, matchingClosers, linkEnd) {
    return openBrackets.some((openBracket) => {
      const closingBracket = matchingClosers.get(openBracket);
      return closingBracket !== undefined && closingBracket >= linkEnd;
    });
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
