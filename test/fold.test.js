'use strict';
// Folds (a page gathered into another as a section), site updates on Recent changes, and the Barn.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildIndex, splitAlias } = require('../lib/core');
const barn = require('../lib/barn');
const updates = require('../lib/updates');
const { site, make, read, exists } = require('./helpers');

const host = (dir, body = 'Intro.\n\n## Old page\n\nIts text.\n') => fs.writeFileSync(path.join(dir, 'content/blog/Host.md'),
  `---\nid: 9200\ntitle: Host\ndate: 2026-12-01\naliases: ["Old page#Old page", "9201#Old page", Former host]\n---\n${body}`);

test('a former name with a section opens at that section, by link, address and number', () => {
  const dir = site();
  host(dir);
  fs.writeFileSync(path.join(dir, 'content/garden/Probe.md'), '---\nid: 9202\ndate: 2026-12-01\n---\n[[Old page]] and [[Former host]]\n');
  make(dir);
  const probe = read(dir, 'out/w/probe/index.html');
  assert.match(probe, /href="\.\.\/\.\.\/e\/host\/#9200-old-page">Old page</);
  assert.match(probe, /href="\.\.\/\.\.\/e\/host\/">Former host</);
  assert.match(read(dir, 'out/e/old-page/index.html'), /url=\.\.\/\.\.\/e\/host\/#9200-old-page/);
  assert.match(read(dir, 'out/id/9201/index.html'), /url=\.\.\/\.\.\/e\/host\/#9200-old-page/);
  const hostPage = read(dir, 'out/e/host/index.html');
  assert.doesNotMatch(hostPage, /Once called|Gathers in/);
  assert.match(hostPage, /<a href="\.\.\/\.\.\/e\/host\/#9200-old-page">Old page<\/a> <span class="ctx">redirected 1 December 2026<\/span>/);
  assert.match(hostPage, /<a href="\.\.\/\.\.\/e\/host\/">Former host<\/a> <span class="ctx">redirected/);
  assert.deepStrictEqual(splitAlias('A#B'), { name: 'A', section: 'B' });
  assert.deepStrictEqual(splitAlias('Plain'), { name: 'Plain', section: '' });
});

test('site updates are read from content/updates and shown among the changes, drafts left out', () => {
  const dir = site();
  fs.mkdirSync(path.join(dir, 'content/updates'));
  fs.writeFileSync(path.join(dir, 'content/updates/2026-12-20.md'), '---\ndate: 2026-12-20\nsummary: "The [Barn](/barn/) opened."\n---\n- one\n');
  fs.writeFileSync(path.join(dir, 'content/updates/2026-12-21.md'), '---\ndate: 2026-12-21\nsummary: not yet\nstatus: draft\n---\n- two\n');
  const { index } = buildIndex(dir);
  assert.deepStrictEqual(index.updates.map(u => u.t), ['2026-12-20']);
  make(dir);
  const changes = read(dir, 'out/changes/index.html');
  assert.match(changes, /<li class="site-update" id="update-2026-12-20"><span class="kind"[^>]*>Site update<\/span>/);
  assert.match(changes, /The <a href="\.\.\/barn\/">Barn<\/a> opened\./);
  assert.doesNotMatch(changes, /not yet/);
  assert.match(read(dir, 'out/index.html'), /Site update/);
});

test('a draft site update names the places a commit touched, and skips commits no reader would notice', () => {
  const text = updates.draftDay('2026-12-20', [
    { hash: 'abc1234', subject: 'Finder keys', files: ['theme/curator.js', 'test/search.test.js'] },
    { hash: 'def5678', subject: 'Only tests', files: ['test/core.test.js', 'docs/glossary.md'] },
  ]);
  assert.match(text, /status: draft/);
  assert.match(text, /- Finder keys \(\[the Finder\]\(\/find\/\)\) `abc1234`/);
  assert.doesNotMatch(text, /Only tests/);
  assert.strictEqual(updates.draftDay('2026-12-20', [{ hash: 'x', subject: 'docs', files: ['docs/a.md'] }]), null);
  assert.deepStrictEqual(updates.placeOf('content/garden/Mulch.md'), ['Mulch', '/w/mulch/']);
});

test('the Barn carries a folder in as a mirror, leaves private and hidden files behind, and publishes it', () => {
  const dir = site();
  const from = fs.mkdtempSync(path.join(os.tmpdir(), 'barn-'));
  fs.mkdirSync(path.join(from, 'toys/old'), { recursive: true });
  fs.mkdirSync(path.join(from, '_private'));
  fs.writeFileSync(path.join(from, 'hello.html'), '<!DOCTYPE html><p>as written</p>');
  fs.writeFileSync(path.join(from, 'notes.md'), '---\ntitle: Barn notes\n---\nSome *notes*.\n');
  fs.writeFileSync(path.join(from, 'toys/a.txt'), 'a');
  fs.writeFileSync(path.join(from, 'toys/old/b.txt'), 'b');
  fs.writeFileSync(path.join(from, '_private/secret.txt'), 'no');
  fs.writeFileSync(path.join(from, '.DS_Store'), 'no');
  const r = barn.sync(dir, from);
  assert.strictEqual(r.files, 4);
  assert.deepStrictEqual(r.left.map(l => l.path).sort(), ['.DS_Store', '_private']);
  assert.strictEqual(barn.sync(dir, from).copied, 0, 'nothing changed, nothing copied');
  fs.rmSync(path.join(from, 'toys/old/b.txt'));
  assert.strictEqual(barn.sync(dir, from).removed, 1);

  make(dir);
  assert.strictEqual(read(dir, 'out/barn/hello.html'), '<!DOCTYPE html><p>as written</p>');
  assert.match(read(dir, 'out/barn/index.html'), /<h1>The Barn<\/h1>[\s\S]*href="toys\/"[\s\S]*href="hello\.html"/);
  assert.match(read(dir, 'out/barn/toys/index.html'), /href="a\.txt">a\.txt<\/a>/);
  assert.match(read(dir, 'out/barn/notes/index.html'), /<h1>Barn notes<\/h1>[\s\S]*<em>notes<\/em>/);
  assert.ok(!exists(dir, 'out/barn/_private'));
  assert.ok(!exists(dir, 'out/e/notes'), 'barn markdown is not a post');
});

test('the Dials sit on one line with their setting in data-value, and the Glossary is in the sidebar', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Glossary.md'), '---\nid: 9203\ndate: 2026-12-20\n---\nWords.\n');
  make(dir);
  const home = read(dir, 'out/index.html');
  assert.match(home, /<button id="theme-toggle" class="dial" type="button" data-value="auto"[^>]*>Theme<\/button><button id="layout-toggle"[^>]*>Columns<\/button><button id="size-toggle"[^>]*>Text<\/button>/);
  assert.match(home, /<li><a href="w\/glossary\/"[^>]*>Glossary<\/a><\/li>/);
});
