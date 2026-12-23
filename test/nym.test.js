'use strict';
// Nyms: the names visitors are dealt, the tally that travels with them, and the words they come from.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const nym = require('../theme/nym.js');
const { PATTERNS, OMIT, wordsFrom } = require('../bin/nym-words.js');
const { site, make, read, exists } = require('./helpers');

const slot = () => { let r = null; return { get: () => r && { ...r }, set: v => { r = v; } }; };
const fresh = () => { const brief = slot(), kept = slot(); return { brief, kept, rules: nym.keeper(brief, kept) }; };

test('a nym is one pattern and one creature, from either list', () => {
  const words = { patterns: ['dappled'], animals: ['heron'], plants: ['peony'] };
  assert.strictEqual(nym.draw(words, () => 0), 'dappled heron');
  assert.strictEqual(nym.draw(words, () => 0.99), 'dappled peony');
});

test('one nym lasts the visit, and its tally stops at ten', () => {
  const { rules } = fresh();
  assert.strictEqual(rules.did(), null);
  rules.deal('dappled peony');
  assert.strictEqual(rules.deal('lacy heron').name, 'dappled peony');
  for (let i = 0; i < 14; i++) rules.did();
  assert.deepStrictEqual(rules.now(), { name: 'dappled peony', n: nym.CAP });
});

test('a chosen name takes the tally over, retires the nym, and counts past ten', () => {
  const { rules, brief } = fresh();
  rules.deal('dappled peony');
  for (let i = 0; i < 12; i++) rules.did();
  assert.deepStrictEqual(rules.choose('  Ada\n Moss '), { name: 'Ada Moss', n: 10, chosen: true });
  assert.strictEqual(brief.get(), null);
  assert.strictEqual(rules.did().n, 11);
  assert.strictEqual(rules.choose('Ada Fern').n, 11);        // renamed later, tally and all
  assert.strictEqual(rules.choose('   ').name, 'Ada Fern');  // an empty name changes nothing
  rules.release();
  assert.strictEqual(rules.now(), null);
});

test('the word lists: single words, no strays, nothing left out creeping back', () => {
  const words = JSON.parse(fs.readFileSync(path.join(__dirname, '../theme/nyms.json'), 'utf8'));
  assert.deepStrictEqual(words.patterns, PATTERNS);
  assert.ok(words.animals.length > 200 && words.plants.length > 2000);
  assert.ok(words.plants.includes('peony') && words.animals.includes('heron'));
  for (const w of [...words.animals, ...words.plants]) assert.ok(w && !/\s/.test(w) && !OMIT.has(w), w);
  const longest = list => Math.max(...list.map(w => w.length));
  assert.ok(longest(words.patterns) + 1 + Math.max(longest(words.animals), longest(words.plants)) <= 60);   // fits every name field
});

test('the lists are read from their two files as they come', () => {
  const words = wordsFrom('id,name\r\n1,Aardvark\n2,Polar Bear\n3,Human\n', '"Symbol","Synonym Symbol","Scientific Name with Author","Common Name","Family"\n"PAEON","","Paeonia L.","peony","P"\n"PABR","","Paeonia brownii Douglas, ex","Brown\'s peony","P"\n"X","Y","Z","",""\n');
  assert.deepStrictEqual([words.animals, words.plants], [['aardvark'], ['peony']]);
});

test('every page carries the script, before the page script that uses it', () => {
  const dir = site();
  make(dir);
  const home = read(dir, 'out/index.html');
  assert.ok(home.indexOf('assets/nym.js') > 0 && home.indexOf('assets/nym.js') < home.indexOf('assets/site.js'));
  assert.ok(exists(dir, 'out/assets/nym.js') && exists(dir, 'out/assets/nyms.json'));
});
