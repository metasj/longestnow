'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { site, make, read, exists } = require('./helpers');
const table = require('../lib/puzzle-table');

test('the Puzzle table frames the Longest Meow on its big board', () => {
  const dir = site(); make(dir);
  const html = read(dir, 'out/puzzles/index.html');
  assert.ok(html.includes('<iframe src="https://meow.sidecat.site/?embed=1&amp;board=big" title="The Longest Meow" width="540" height="990" style="border:0; max-width:100%" allow="clipboard-write" loading="lazy"></iframe>'));
  assert.ok(html.includes('assets/puzzle-table.css') && exists(dir, 'out/assets/puzzle-table.css'));
});

test('the sidebar carries the Cat flap: the Meow\u2019s logo, leading to the table from any depth', () => {
  const dir = site(); make(dir);
  assert.ok(exists(dir, 'out/assets/meow.svg'));
  assert.match(read(dir, 'out/index.html'), /<a class="cat-flap" href="puzzles\/"[^>]*>Puzzles <img src="assets\/meow\.svg"/);
  assert.match(read(dir, 'out/wiki/index.html'), /<a class="cat-flap" href="\.\.\/puzzles\/"[^>]*>Puzzles <img src="\.\.\/assets\/meow\.svg"/);
});

test('essays this copy lacks are left as words; the list of puzzles appears once there are two', () => {
  const pages = {};
  const ctx = { shell: (url, p) => `<head></head>${p.body}${p.context}`, write: (rel, html) => { pages[rel] = html; }, box: title => `[${title}]`, list: () => '',
    index: { site: { title: 'T' }, posts: [{ url: 'e/here/' }] } };
  const puzzle = short => ({ short, title: short, text: '[a](/e/here/) and [b](/e/gone/)', embed: '<iframe></iframe>' });
  table.emit(ctx, [puzzle('x')]);
  assert.ok(pages['puzzles/'].includes('<a href="../e/here/">a</a> and b') && !pages['puzzles/'].includes('[On the table]'));
  table.emit(ctx, [puzzle('x'), puzzle('y')]);
  assert.ok(pages['puzzles/'].includes('[On the table]'));
});
