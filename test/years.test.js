'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { buildIndex } = require('../lib/core');
const years = require('../lib/years');
const { site, make, read, exists, ROOT } = require('./helpers');

const post = (title, comments = 0) => ({ title, date: '2011-01-01', approved: Array(comments), backlinks: [] });
const pager = (dir, year) => read(dir, 'out/archive', year, 'index.html').match(/<p class="pager">.*?<\/p>/)[0];
const QUIET = {
  2024: { line: 'the year of Hermes-2', picture: 'years/d.gif', still: 'years/d.png', alt: 'A dolphin' },
  2025: { line: 'the year of Gas Town', picture: 'years/t.gif' },
};

test('every kept line is under fifty characters, and the pictures it names exist', () => {
  for (const [year, entry] of Object.entries(years.load(ROOT))) {
    assert.ok(entry.line && entry.line.length < 50, `${year}: ${entry.line}`);
    for (const file of [entry.picture, entry.still].filter(Boolean)) assert.ok(fs.existsSync(path.join(ROOT, 'content/media', file)), file);
  }
});

test('a drawn line names the most talked-about post, and is always short enough', () => {
  assert.strictEqual(years.draw([post('Quiet one'), post('Loud one: with a subtitle', 3)]), 'the year of \u201cLoud one\u201d');
  for (const title of ['A very long title that goes on and on well past the end of any line', 'x'.repeat(200)]) assert.ok(years.draw([post(title)]).length < 50);
});

test('a year page carries its line in place of a count; tln years keeps a drawn line and leaves others alone', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/years.json'), JSON.stringify({ 2026: { line: 'mine' } }));
  make(dir);
  const html = read(dir, 'out/archive/2026/index.html');
  assert.match(html, /<h1>2026<\/h1><p class="lead">mine<\/p>/);
  assert.doesNotMatch(html, /newest first, each in full/);
  const { index } = buildIndex(dir);
  assert.deepStrictEqual(years.keep(dir, index).map(a => a.year), ['2023']);
  assert.strictEqual(years.load(dir)[2026].line, 'mine');
  assert.match(years.load(dir)[2023].line, /^the year of /);
  assert.deepStrictEqual(years.keep(dir, index), []);
});

test('Quiet years: the nav goes 2026, 2025, 2024, 2023 and back; each shows its picture; the Calendar does not tell', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/years.json'), JSON.stringify(QUIET));
  make(dir);
  const steps = { 2026: ['2025'], 2025: ['2024', '2026'], 2024: ['2023', '2025'], 2023: ['2024'] };
  for (const [year, to] of Object.entries(steps)) assert.deepStrictEqual([...pager(dir, year).matchAll(/href="\.\.\/(\d+)\/"/g)].map(m => m[1]), to, year);
  const html = read(dir, 'out/archive/2024/index.html');
  assert.match(html, /<p class="lead">the year of Hermes-2<\/p>/);
  assert.match(html, /prefers-reduced-motion: reduce\)" srcset="\.\.\/\.\.\/media\/years\/d\.png"/);
  assert.match(html, /<img src="\.\.\/\.\.\/media\/years\/d\.gif"[^>]* alt="A dolphin"/);
  assert.doesNotMatch(html, /class="post stream/);
  assert.doesNotMatch(read(dir, 'out/archive/index.html'), /archive\/202[45]\//);
});

test('without Quiet years the nav steps from one written year to the next', () => {
  const dir = site();
  make(dir);
  assert.match(pager(dir, '2026'), /href="\.\.\/2023\/"/);
  assert.ok(!exists(dir, 'out/archive/2025'));
});
