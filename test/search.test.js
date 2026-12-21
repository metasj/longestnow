'use strict';
// The finder: its catalogue, and the way in from every page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const search = require('../lib/search');
const { buildIndex } = require('../lib/core');
const { site, make, read, exists } = require('./helpers');

test('the catalogue lists every published post and note, with its address and text, and leaves drafts out', () => {
  const dir = site();
  const { index } = make(dir);
  const catalogue = JSON.parse(read(dir, 'out', 'search-index.json'));
  const text = JSON.parse(read(dir, 'out', 'search-text.json'));
  const live = index.posts.filter(p => !p.draft);
  for (const p of live) {
    const e = catalogue.entries.find(e => e.id === p.id);
    assert.ok(e, p.title);
    assert.strictEqual(e.u, p.url);
    assert.ok(exists(dir, 'out', e.u, 'index.html'), e.u);
    assert.strictEqual(typeof text[p.id], 'string');
    assert.ok(!/<[a-z]/i.test(text[p.id]), 'plain text, no markup');
  }
  const drafted = buildIndex(dir, { drafts: true }).index.posts.filter(p => p.draft);
  for (const p of drafted) assert.ok(!catalogue.entries.some(e => e.id === p.id), `draft ${p.title} is not listed`);
  for (const e of catalogue.entries.filter(e => e.k === 'section' || e.k === 'tag')) assert.ok(exists(dir, 'out', e.u, 'index.html'), e.u);
});

test('pages under /o/ are found as projects, by their own title and description', () => {
  const dir = site();
  const result = make(dir);
  const out = path.join(dir, 'out');
  fs.mkdirSync(path.join(out, 'o', 'bagel'), { recursive: true });
  fs.writeFileSync(path.join(out, 'o', 'bagel', 'index.html'), '<html><head><title>M\u00f6bius bagel \u00b7 The Longest Now</title><meta name="description" content="Designs for a slicer &amp; its jig"></head><body><main><h1>M\u00f6bius bagel</h1><p>Two linked halves.</p></main></body></html>');
  fs.mkdirSync(path.join(out, 'o', 'old'), { recursive: true });
  fs.writeFileSync(path.join(out, 'o', 'old', 'index.html'), '<meta http-equiv="refresh" content="0; url=../bagel/">');
  const { index, text } = search.build(result.index, result.fragments, out);
  const bagel = index.entries.find(e => e.k === 'project');
  assert.deepStrictEqual([bagel.t, bagel.u, bagel.x], ['M\u00f6bius bagel', 'o/bagel/', 'Designs for a slicer & its jig']);
  assert.match(text[bagel.id], /Two linked halves/);
  assert.strictEqual(index.entries.filter(e => e.k === 'project').length, 1, 'a redirect is not a project');
});

test('every page carries the finder, and the find page works without it', () => {
  const dir = site();
  make(dir);
  for (const rel of [['index.html'], ['w', 'mulch', 'index.html'], ['404.html']]) {
    const html = read(dir, 'out', ...rel);
    assert.match(html, /assets\/curator\.js/, rel.join('/'));
    assert.match(html, /assets\/curator\.css/, rel.join('/'));
    assert.match(html, /data-curator-open/, rel.join('/'));
  }
  assert.ok(exists(dir, 'out', 'assets', 'curator.js'));
  assert.match(read(dir, 'out', 'find', 'index.html'), /<form class="find-form" action="https:\/\/duckduckgo\.com\/"/);
  assert.match(read(dir, 'out', '404.html'), /id="curator-suggest"/);
});

test('a project list written by the build names projects in place of their pages\u2019 heads', () => {
  const dir = site();
  const result = make(dir);
  const out = path.join(dir, 'out');
  fs.mkdirSync(path.join(out, 'o', 'leopard'), { recursive: true });
  fs.writeFileSync(path.join(out, 'o', 'leopard', 'index.html'), '<title>x</title><main><h1>x</h1><p>Il Gattopardo, in one act.</p></main>');
  fs.writeFileSync(path.join(out, 'o', 'projects.json'), JSON.stringify([{ short: 'leopard', title: 'The Leopard', tagline: 'A one-act play', year: 2026, tags: ['theatre'], url: 'o/leopard/' }]));
  const { index, text } = search.build(result.index, result.fragments, out);
  const e = index.entries.find(e => e.k === 'project');
  assert.deepStrictEqual([e.t, e.x, e.g, e.y], ['The Leopard', 'A one-act play', ['theatre'], '2026']);
  assert.match(text[e.id], /Gattopardo/);
});

test('things a visitor can ask for are in the catalogue, each with a way to get it', () => {
  const dir = site();
  fs.mkdirSync(path.join(dir, 'content', 'curator'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'content', 'curator', 'errands.json'), JSON.stringify({ items: [
    { id: 'sticker', title: 'Citation needed sticker', description: 'For laptops', words: ['stickers'], routes: [{ how: 'store', store: 'the Wikimedia store', url: 'https://store.wikimedia.org/' }, { how: 'store', store: 'the Wikimedia store', url: 'https://store.wikimedia.org/' }] },
  ] }));
  const result = make(dir);
  const { index } = search.build(result.index, result.fragments, path.join(dir, 'out'), dir);
  const item = index.entries.find(e => e.k === 'item');
  assert.deepStrictEqual([item.t, item.w, item.r.length], ['Citation needed sticker', ['stickers'], 1], 'routes are listed once each');
  assert.ok(JSON.parse(read(dir, 'out', 'search-index.json')).entries.some(e => e.k === 'item'), 'the build passes the content folder along');
});
