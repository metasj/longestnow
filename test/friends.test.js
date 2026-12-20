'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parseFeed, discover, codeFeeds } = require('../lib/friends');

test('reads RSS items, newest first, with entities and CDATA undone', () => {
  const f = parseFeed(`<rss><channel><title>Joho</title>
    <item><title>Older</title><link>https://a.example/1</link><pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate></item>
    <item><title><![CDATA[Fish &amp; chips]]></title><link>https://a.example/2</link><pubDate>Tue, 16 Dec 2026 10:00:00 GMT</pubDate></item>
  </channel></rss>`);
  assert.equal(f.title, 'Joho');
  assert.deepEqual(f.items.map(i => i.title), ['Fish & chips', 'Older']);
  assert.equal(f.items[0].date.slice(0, 10), '2026-12-16');
});

test('reads Atom entries and picks the alternate link', () => {
  const f = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><title>Commits</title>
    <entry><title>Fix the thing</title><link rel="alternate" type="text/html" href="https://github.com/o/r/commit/abc"/><updated>2026-12-18T09:00:00Z</updated></entry></feed>`);
  assert.equal(f.items[0].link, 'https://github.com/o/r/commit/abc');
  assert.equal(f.items[0].date, '2026-12-18T09:00:00.000Z');
});

test('finds feeds a page offers, absolute, skipping comment feeds', () => {
  const html = `<head><link rel="alternate" type="application/rss+xml" href="/feed/">
    <link rel="alternate" type="application/rss+xml" href="/comments/feed/"><link rel="stylesheet" href="s.css"></head>`;
  assert.deepEqual(discover(html, 'https://mako.cc/copyrighteous/'), ['https://mako.cc/feed/']);
});

test('a GitHub repository offers releases, then commits', () => {
  assert.deepEqual(codeFeeds('https://github.com/OpenRefine/OpenRefine'),
    ['https://github.com/OpenRefine/OpenRefine/releases.atom', 'https://github.com/OpenRefine/OpenRefine/commits.atom']);
  assert.deepEqual(codeFeeds(''), []);
});
