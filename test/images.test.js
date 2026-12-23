'use strict';
// Sized images: the {size=...} field of LN markdown (lib/images.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { widthOf } = require('../lib/images');
const { makeMarkdown, buildIndex } = require('../lib/core');
const { site, make, read } = require('./helpers');
const set = text => makeMarkdown().render(text, { docId: '1', toc: [] });

test('a size is a word, a share of the column, or pixels', () => {
  assert.deepStrictEqual(['small', 'Medium', 'large', 'full', '40%', '320', '320px'].map(widthOf), ['33%', '50%', '75%', '100%', '40%', '320px', '320px']);
  assert.deepStrictEqual(['huge', '0', '140%', '', 'constructor'].map(widthOf), ['', '', '', '', '']);
});

test('the field sizes the image it touches and leaves the page', () => {
  const html = set('![A](/media/a.png "T"){size=medium} beside ![B](/media/b.png){size="320"} and ![C](/media/c.png)');
  assert.match(html, /<img src="\/media\/a\.png" alt="A" title="T" style="width:max\(50%,9rem\);max-width:100%;height:auto"> beside/);
  assert.match(html, /<img src="\/media\/b\.png" alt="B" style="width:320px;max-width:100%;height:auto"> and/);
  assert.match(html, /<img src="\/media\/c\.png" alt="C">/);
  assert.doesNotMatch(html, /\{/);
});

test('width, as Pandoc and GitLab write it, does the same', () => {
  assert.match(set('![A](/a.png){width=50%}'), /width:max\(50%,9rem\);[^>]*>/);
  assert.match(set('![A](/a.png){ width=300px }'), /style="width:300px;/);
  assert.match(set('![A](/a.png){height=300}'), /\{height=300\}/);
});

test('it works inside a link and on raw img tags', () => {
  assert.match(set('[![A](/a.png){size=small}](/a-big.png)'), /<a href="\/a-big\.png"><img [^>]*width:max\(33%,9rem\)[^>]*><\/a>/);
  assert.match(set('See <img src="/a.png" style="border:0" />{size=40%}'), /style="border:0;width:max\(40%,9rem\);[^"]*"/);
  assert.match(set('See <img src="/a.png" />{size=40%}'), /<img src="\/a\.png" style="width:max\(40%,9rem\);[^"]*">/);
});

test('a slip stays visible, and code and plain braces are left alone', () => {
  for (const text of ['![A](/a.png){size=huge}', '![A](/a.png) {size=small}', '`![A](/a.png){size=small}`', 'word{size=small}']) {
    const html = set(text);
    assert.match(html, /\{size=/, text);
    assert.doesNotMatch(html, /style=/, text);
  }
});

test('an embedded picture takes a size through a whole build', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Sized.md'), '---\nid: 9100\ndate: 2026-12-22\n---\n![[pic.png|A pic]]{size=large}\n');
  const html = buildIndex(dir).fragments['9100'];
  assert.match(html, /<img src="\{\{ROOT\}\}media\/pic\.png" alt="A pic" style="width:max\(75%,9rem\);max-width:100%;height:auto">/);
  assert.doesNotMatch(html, /\{size/);
});

test('the markdown twin keeps the size, and keeps code as it was written', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Sized.md'), '---\nid: 9100\ndate: 2026-12-22\n---\n![[pic.png|A pic]]{size=large} [[Mulch]] and `[[Mulch]]`\n');
  make(dir);
  assert.match(read(dir, 'out/w/sized/index.md'), /!\[A pic\]\(\/media\/pic\.png\)\{size=large\} \[Mulch\]\(\/w\/mulch\/index\.md\) and `\[\[Mulch\]\]`/);
});
