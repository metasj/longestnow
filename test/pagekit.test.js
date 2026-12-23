'use strict';
// Pagekit (theme/pagekit.js): the one set of rules for making a page, shared by the browser's Write and the engine.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const kit = require('../theme/pagekit');
const ops = require('../lib/ops');
const { slugify, loadVault, urlOf } = require('../lib/core');
const { site, make, read } = require('./helpers');

const TITLES = ['Identity testing', 'Perec’s Valène’s dreams: Life A User’s Manual', 'What is "done"? #1 [draft]', '  Spaces   inside  ', 'Ünïcode — “quotes” & more', 'a/b\\c|d*e'];

test('file names and addresses agree with the engine for every kind of title', () => {
  for (const title of TITLES) {
    assert.strictEqual(kit.fileName(title), ops.fileName(title), title);
    assert.strictEqual(kit.slugify(title), slugify(title), title);
  }
});

test('numbers count up from 9000, past whatever is highest, ignoring imported history', () => {
  assert.strictEqual(kit.nextId([]), '9000');
  assert.strictEqual(kit.nextId(['2001', '4001', '9033', '9900', '9901']), '9902');
  assert.strictEqual(kit.nextId(['2001', 9005, '9003']), '9006');
});

test('an essay and a wiki page are made the same way, and the engine reads each back as written', () => {
  const dir = site();
  const { posts } = loadVault(dir);
  const ids = posts.map(p => p.id);
  const essay = kit.newPage({ title: 'Ünïcode — “quotes” & more', type: 'post', body: 'An essay, with a [[Mulch]] link.\r\n', id: kit.nextId(ids), author: 'metasj', date: '2026-12-23' });
  const note = kit.newPage({ title: 'Identity testing', type: 'note', body: 'A wiki page.', id: String(Number(kit.nextId(ids)) + 1), author: 'metasj', status: 'draft', date: '2026-12-23' });
  assert.strictEqual(essay.path, 'content/blog/Ünïcode — “quotes” & more.md');
  assert.strictEqual(note.path, 'content/garden/Identity testing.md');
  for (const made of [essay, note]) fs.writeFileSync(path.join(dir, made.path), made.text);
  const vault = loadVault(dir);
  const e = vault.posts.find(p => p.title === 'Ünïcode — “quotes” & more'), n = vault.posts.find(p => p.title === 'Identity testing');
  assert.deepStrictEqual([e.type, e.status, e.author, urlOf(e)], ['post', 'published', 'metasj', essay.url]);
  assert.deepStrictEqual([n.type, n.status, urlOf(n)], ['note', 'draft', note.url]);
  assert.strictEqual(e.body.trim(), 'An essay, with a [[Mulch]] link.');
  make(dir);
  assert.match(read(dir, 'out', essay.url, 'index.html'), /An essay, with a/);
  assert.ok(!fs.existsSync(path.join(dir, 'out', note.url)), 'a draft is not on the public site');
  const drafts = JSON.parse(read(dir, 'out/drafts.json'));
  assert.ok(drafts.some(d => d.title === 'Identity testing' && d.source === note.path && d.type === 'note'));
});

test('titles YAML would misread are quoted', () => {
  for (const t of ['true', '2026', 'Colon: here', 'Hash #tag', '"Quoted"', 'Plain words']) {
    const made = kit.newPage({ title: t, type: 'note', id: 9001 });
    assert.strictEqual(require('gray-matter')(made.text).data.title, t, t);
  }
  assert.throws(() => kit.newPage({ title: '   ', type: 'note', id: 9001 }), /needs a title/);
  assert.throws(() => kit.newPage({ title: '###', type: 'note', id: 9001 }), /letters or digits/);
});

test('a section edit lands only where its old text stands exactly once, and never in the header', () => {
  const text = '---\ntitle: Once\n---\nAlpha.\n\nBeta.\n\nBeta.\n';
  assert.strictEqual(kit.replaceOnce(text, 'Alpha.', 'Alpha, changed.'), '---\ntitle: Once\n---\nAlpha, changed.\n\nBeta.\n\nBeta.\n');
  assert.strictEqual(kit.replaceOnce(text, 'Beta.', 'x'), null, 'twice: left for a hand');
  assert.strictEqual(kit.replaceOnce(text, 'Gamma.', 'x'), null, 'gone');
  assert.strictEqual(kit.replaceOnce(text, 'Once', 'x'), null, 'only in the header');
});
