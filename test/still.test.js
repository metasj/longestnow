'use strict';
// The Still, Survey and Tidy: what is kept, what is refused, and that nothing is written over.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const S = require('../lib/still');
const tidy = require('../bin/tidy.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'still-'));
const bin = (n) => path.join(__dirname, '..', 'bin', n);
const long = (s) => s + ' ' + 'The heron waits by the weir and nothing much is said of it. '.repeat(12);

test('sections cut markdown at headings, not inside code fences', () => {
  const p = S.sections('intro\n# One\na\n```\n# not a heading\n```\n## Two\nb', 'x.md');
  assert.deepStrictEqual(p.map((s) => [s.title, s.line, s.end]), [['x.md', 1, 1], ['One', 2, 6], ['Two', 7, 8]]);
});

test('a summary may not invent numbers, tasks or addresses', () => {
  const src = long('Task T-40 shows 40 results from /find/ and cites `lib/search.js`, 1 to 6.');
  assert.deepStrictEqual(S.invented('T-40: 40 results at /find/ (`lib/search.js`)', src), []);
  assert.deepStrictEqual(S.invented('T-41 shows 41-80', src), ['T-41', '41-80']);
  assert.ok(S.judge(src, { drop: 'x', dram: 'Shows 50 results' }).why);
});

test('misquotes are dropped, and what will not shrink passes whole', () => {
  const src = long('Never push without asking.');
  const { cell } = S.judge(src, { kind: 'rule', drop: 'A rule', dram: 'Ask first.', keep: ['Never push without asking.', 'Always push.'] });
  assert.deepStrictEqual(cell.keep, ['Never push without asking.']);
  assert.strictEqual(cell.misquoted, 1);
  assert.strictEqual(S.judge(src, { drop: 'x', dram: src }).cell.whole, 'no shorter');
});

test('only what changed waits again, files wait for their sections, and two failures pass a passage whole', () => {
  const root = tmp(), still = S.open(path.join(root, 'store'));
  const write = (b) => fs.writeFileSync(path.join(root, 'a.md'), `# One\n${long('Alpha rule.')}\n# Two\n${long(b)}`);
  const say = (cells) => Object.fromEntries(cells.map((c, k) => [k + 1, { kind: 'fact', drop: 'about ' + c.title, dram: 'In short.' }]));
  write('Beta.');
  let w = S.survey(still, root, ['a.md']).waiting; assert.strictEqual(w.length, 2);
  S.take(still, w, say(w));
  w = S.survey(still, root, ['a.md']).waiting; assert.strictEqual(w.length, 0, 'the roll-up is short enough to stand as it is');
  write('Gamma.');
  w = S.survey(still, root, ['a.md']).waiting; assert.deepStrictEqual(w.map((c) => c.title), ['a.md > Two']);
  const bad = { 1: { drop: 'x', dram: 'See 999.' } };
  assert.strictEqual(S.take(still, w, bad).kept, 0);
  assert.strictEqual(S.survey(still, root, ['a.md']).waiting.length, 1);
  S.take(still, w, bad);
  assert.strictEqual(S.survey(still, root, ['a.md']).waiting.length, 0);
  assert.strictEqual(S.said(still, w[0].id, w[0].text), w[0].text);
});

test('a brief finds the section, stays in budget, and says where to look', () => {
  const root = tmp(), still = S.open(path.join(root, 'store'));
  fs.writeFileSync(path.join(root, 'a.md'), `# Herons\n${long('Birds.')}\n# Paging\n${long('Search paging shows forty results.')}`);
  const b = S.brief(still, root, ['a.md'], 'search paging', 400);
  assert.match(b.text, /## Paging \(a\.md:3-4/); assert.ok(S.tokens(b.text) <= 420);
});

test('dates are only changed when they are certain', () => {
  assert.deepStrictEqual(['March 4, 2012', '4 Mar 2012', '25/12/2012', '03/04/2012', '2012-03-04T10:00', 'soon'].map(tidy.iso), ['2012-03-04', '2012-03-04', '2012-12-25', null, '2012-03-04', null]);
});

test('tidy keeps hard line breaks, writes elsewhere, and lists what it could not do', () => {
  const root = tmp(), a = path.join(root, 'in'), b = path.join(root, 'out'); fs.mkdirSync(a);
  fs.writeFileSync(path.join(a, '1.md'), '---\ndate: "03/04/2012"\n---\none  \r\ntwo&nbsp;&amp;\t\n'); fs.writeFileSync(path.join(a, '2.md'), 'one  \ntwo &\n');
  const run = (...x) => execFileSync('node', [bin('tidy.js'), ...x], { encoding: 'utf8', stdio: 'pipe' });
  assert.match(run('entities,text,dates,dedupe', a, b), /read 2, wrote 1/);
  assert.strictEqual(fs.readFileSync(path.join(b, '1.md'), 'utf8'), '---\ndate: "03/04/2012"\n---\none  \ntwo &\n');
  const odd = fs.readFileSync(b + '.exceptions.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepStrictEqual(odd.map((o) => o.name), ['1.md', '2.md']);
  assert.throws(() => run('text', a, a)); assert.throws(() => run('text', a, path.join(a, 'sub'))); assert.throws(() => run('text', a, b));
});

test('survey profiles a csv without a model', () => {
  const f = path.join(tmp(), 'x.csv'); fs.writeFileSync(f, 'id,when\n1,2012-01-02\n2,\n3,"a, b"\n4,5,6\n');
  const out = execFileSync('node', [bin('survey.js'), f], { encoding: 'utf8' });
  assert.match(out, /3 records, 2 fields/); assert.match(out, /id: 100% filled, number, 3 distinct \(could be a key\)/); assert.match(out, /1 lines do not parse, first at 5/);
});
