'use strict';
// The Ledger: every edit, from any door, is one line in content/ledger.jsonl.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ops = require('../lib/ops');
const ledger = require('../lib/ledger');
const { site, make } = require('./helpers');

test('line counts treat the text as a bag of lines', () => {
  assert.deepStrictEqual(ledger.lineCounts('a\nb\nc', 'a\nc\nd\ne'), { added: 2, removed: 1 });
  assert.deepStrictEqual(ledger.lineCounts('same', 'same'), { added: 0, removed: 0 });
});

test('edits and renames are written to the Ledger and kept out of the recent-changes log', () => {
  const dir = site();
  make(dir);
  const page = require('../lib/core').loadVault(dir).posts.find(p => p.status === 'published' && p.type === 'note' && p.body.trim());
  ops.saveBody(dir, page.id, page.body + '\nOne more line.\n', { by: 'sj', note: 'a small addition' });
  ops.rename(dir, page.id, { title: page.title + ' renewed', by: 'sj', via: 'cli' });
  const entries = ledger.read(dir);
  assert.deepStrictEqual(entries.map(e => [e.kind, e.by, e.via]), [['rename', 'sj', 'cli'], ['edit', 'sj', 'local']]);
  assert.strictEqual(entries[1].note, 'a small addition');
  assert.ok(entries[1].added >= 1 && entries[1].removed === 0);
  assert.match(entries[0].file, /renewed\.md$/);
  const log = path.join(dir, 'data', 'changes.jsonl');
  const kinds = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).kind) : [];
  assert.ok(!kinds.includes('edit') && !kinds.includes('rename'));
});

test('a broken line in the Ledger is skipped, not fatal', () => {
  const dir = site();
  make(dir);
  fs.appendFileSync(ledger.fileOf(dir), '{"t":"2026-12-19","id":"1","kind":"edit"}\nnot json\n');
  assert.strictEqual(ledger.read(dir).length, 1);
});
