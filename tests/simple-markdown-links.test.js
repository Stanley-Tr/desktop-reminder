const assert = require('node:assert/strict');
const test = require('node:test');
const { findSimpleMarkdownLinks } = require('../src/shared/simple-markdown-links');

test('finds multiple supported simple Markdown links and preserves source ranges', () => {
  const text = 'Read [guide](https://example.com/guide) and [API](http://example.org/[start::2026-12-01])';

  assert.deepEqual(findSimpleMarkdownLinks(text), [
    {
      label: 'guide',
      url: 'https://example.com/guide',
      start: 5,
      end: 39,
      urlStart: 13,
      urlEnd: 38
    },
    {
      label: 'API',
      url: 'http://example.org/[start::2026-12-01]',
      start: 44,
      end: 89,
      urlStart: 50,
      urlEnd: 88
    }
  ]);
});

test('ignores unsupported, invalid, nested, escaped and image link syntax', () => {
  const text = [
    'https://example.com/plain',
    '[](https://example.com/empty)',
    '[ ](https://example.com/blank)',
    '[mail](mailto:user@example.com)',
    '[invalid](https:///missing-host)',
    '![image](https://example.com/image)',
    '[outer [nested](https://example.com/nested)]',
    '\\[escaped](https://example.com/escaped)',
    '[title](https://example.com/path "title")'
  ].join(' ');

  assert.deepEqual(findSimpleMarkdownLinks(text), []);
});
