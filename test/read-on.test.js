'use strict';
// Read on: a post is folded at its <!--more-->, and a page folded into another keeps its old addresses, ¶ and all.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { plain } = require('../lib/search');
const { site, make, read } = require('./helpers');

const post = (dir, body, head = '') => fs.writeFileSync(path.join(dir, 'content/blog/Cut.md'), `---\nid: 9300\ntitle: Cut\ndate: 2026-12-01\n${head}---\n${body}`);
const article = html => html.match(/<article class="post[^>]*>([\s\S]*?)<\/article>/)[1];

test('what follows the cut is folded, with its paragraph numbers, and footnotes stay outside', () => {
  const dir = site();
  post(dir, 'One.[^a]\n\n<!--more-->\n\nTwo.\n\n## Three\n\nFour.\n\n[^a]: Aside.\n');
  make(dir);
  const html = article(read(dir, 'out/e/cut/index.html'));
  assert.match(html, /<p id="p1">One\.[\s\S]*<details class="read-on"><summary>Read on…<\/summary>\s*<p id="p2">Two\.<\/p>[\s\S]*id="9300-three"[\s\S]*<p id="p3">Four\.<\/p>\s*<\/details>\s*<hr class="footnotes-sep">/);
  assert.match(read(dir, 'out/archive/2026/12/index.html'), /<details class="read-on">/);
  assert.doesNotMatch(plain(html), /Read on/);
});

test('no fold without a cut, for a cut with nothing after it, or for one inside a quotation or code', () => {
  for (const body of ['One.\n\nTwo.\n', 'One.\n\n<!--more-->\n', '> One.\n>\n> <!--more-->\n>\n> Two.\n', '```\n<!--more-->\n```\n\nTwo.\n']) {
    const dir = site();
    post(dir, body);
    make(dir);
    assert.doesNotMatch(read(dir, 'out/e/cut/index.html'), /class="read-on"/, body);
  }
});

test('the old address of a page gathered into a post leads there, and carries the ¶ along', () => {
  const dir = site();
  post(dir, 'One.\n\n<!--more-->\n\nTwo.\n', 'aliases: ["The rest", "9301"]\nwp_path: ["/w/the-rest/"]\n');
  make(dir);
  for (const from of ['w/the-rest', 'e/the-rest', 'id/9301']) {
    const html = read(dir, 'out', from, 'index.html');
    assert.match(html, /location\.replace\("\.\.\/\.\.\/e\/cut\/" \+ location\.hash\)/);
    assert.match(html, /<noscript><meta http-equiv="refresh" content="0; url=\.\.\/\.\.\/e\/cut\/"/);
  }
});
