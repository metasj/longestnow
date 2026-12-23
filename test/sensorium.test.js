'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Palettes = require('../theme/palettes');
const { LANES } = require('../lib/sensorium');

const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('every palette reads at any moment, with a colour for every role on light and dark pages', () => {
  for (const name of Palettes.names) for (const when of ['2026-12-21T00:00Z', '2027-03-20T06:30Z', '2027-06-21T12:00Z', '2027-09-23T19:45Z']) {
    const r = Palettes.read(name, when);
    for (const mode of ['light', 'dark']) for (const role of [...Object.keys(Palettes.ROLES), '--ln-1', '--ln-2', '--ln-3']) assert.match(r[mode][role], /^#[0-9a-f]{6}$/, `${name} ${mode} ${role}`);
  }
});

test('ink-strength roles stay readable: at least 3:1 against the paper, light and dark', () => {
  for (const name of Palettes.names) for (const when of ['2027-01-01T03:00Z', '2027-07-01T15:00Z']) {
    const r = Palettes.read(name, when);
    for (const role of ['--sx-hover', '--sx-count', '--sx-note', '--sx-tag']) {
      assert.ok(contrast(r.light[role], '#fffffc') >= 3, `${name} light ${role} ${r.light[role]}`);
      assert.ok(contrast(r.dark[role], '#151515') >= 3, `${name} dark ${role} ${r.dark[role]}`);
    }
  }
});

test('Sundial takes the short way round, and is continuous through the day', () => {
  let last = null;
  for (let m = 0; m <= 24 * 60; m += 10) {
    const d = new Date(2027, 0, 1, 0, m);
    const h = Palettes.sundial(d.getTime());
    if (last !== null) { const step = Math.abs(((h - last + 540) % 360) - 180); assert.ok(step < 5, `jump of ${step} at ${m} min`); }
    last = h;
  }
});

test('the workboard has the eleven lanes, each with a question and experiments in a known state', () => {
  assert.deepStrictEqual(LANES.map(l => l.name), ['Colour', 'Sound', 'Light and shadow', 'Font', 'Line and flow', 'Serendipity', 'Sociality', 'Doors', 'Wayfinding', 'Context', 'Source']);
  for (const lane of LANES) { assert.match(lane.q, /[?.]$/); for (const [state] of lane.items) assert.ok(['live', 'trying', 'idea'].includes(state)); }
});

test('an unknown palette is refused by name', () => assert.throws(() => Palettes.read('Nope'), /no palette called Nope/));

const { context } = require('../lib/sensorium');
const { twinOf } = require('../lib/doors');

test('the context line names where a post sits, when it changed, and its twin', () => {
  const html = context('e/a-post/', { type: 'post', title: 'A post', date: '2011-05-02', updated: '2012-03-04' }, '../../');
  assert.doesNotMatch(html, /You are at/); assert.match(html, /Home<\/a> \u203a <a href="..\/..\/archive\/">Archive<\/a> \u203a <a href="..\/..\/archive\/2011\/">2011<\/a> \u203a <a href="..\/..\/archive\/2011\/05\/">May<\/a> \u203a A post/);
  assert.match(html, /last changed 2012-03-04/); assert.match(html, /href="index.md"[^>]*>\.md</); assert.doesNotMatch(html, /Written/);
});

test('a twin has a plain header, and its wikilinks become links to other twins', () => {
  const byTitle = new Map([['other page', { url: 'w/other-page/' }]]);
  const md = twinOf({ id: '9', title: 'A note', url: 'w/a-note/', type: 'note', date: '2026-01-01', updated: '2026-02-01', tags: ['meta'], toc: [{ text: 'One' }], approved: [], description: 'Short.' }, byTitle,
    '---\nid: 9\ntitle: A note\n---\nSee [[Other page|the other]] and [[Nowhere]].\n');
  assert.match(md, /^---\ntitle: A note\naddress: \/w\/a-note\/\nkind: wiki note/);
  assert.match(md, /\[the other\]\(\/w\/other-page\/index.md\)/); assert.match(md, /and Nowhere\./); assert.match(md, /contents: \["One"\]/);
});

const { riddle, seal, write: writeRiddle } = require('../lib/riddles');
test('a colophon riddle lives in a source comment, asks slantwise for a word used once, and keeps only its hash', () => {
  const html = '<p id="p1">The <a href="#">quixotic</a> heron waits.</p><p id="p2">Another heron, waiting quietly.</p>';
  const r = writeRiddle(html, { id: '42', date: '2011-05-02' });
  const words = { 1: ['quixotic'], 2: ['another', 'waiting', 'quietly'] }[r.p];
  const word = words.find(w => seal('42', w) === r.h);
  assert.ok(word, 'the hash matches a word of that paragraph');
  assert.ok(!r.q.toLowerCase().includes(word), 'the answer is not in the clue');
  const c = riddle(html, { id: '42', date: '2011-05-02' });
  assert.match(c, /^<!-- Colophon riddle[\s\S]*-->$/); assert.ok(!/--[^>]/.test(c.slice(4, -3)), 'nothing in it closes the comment early');
  assert.strictEqual(riddle('<p id="p1">tiny</p>', { id: '1' }), '');
});

test('the page script knows the palettes by name without loading them', () => {
  const names = require('fs').readFileSync(require('path').join(__dirname, '../theme/sensorium.js'), 'utf8').match(/PALETTE_NAMES = (\[[^\]]*\])/)[1];
  assert.deepStrictEqual(JSON.parse(names.replace(/'/g, '"')), Palettes.names);
});

test('a twin carries the page\u2019s paragraph numbers, its riddle and its LLM permission', () => {
  const html = `<article class="post"><p id="p1">First words of the page.</p><p id="p2">Then the <em>second</em> paragraph, quietly.</p>\n<!-- Colophon riddle, for readers of the source.\n     A riddle. Check a guess: abc. -->\n</article>`;
  const md = require('../lib/doors').twinOf({ id: '5', title: 'T', url: 'e/t/', type: 'post', date: '2020-01-01', updated: '2020-01-01', tags: [], toc: [], approved: [], llm: 'closed' }, new Map(),
    '---\nid: 5\n---\nFirst words of the page.\n\nThen the *second* paragraph, quietly.\n', html);
  assert.match(md, /First words of the page\. \[\u00b61\]\(\/e\/t\/#p1\)/);
  assert.match(md, /quietly\. \[\u00b62\]\(\/e\/t\/#p2\)/);
  assert.match(md, /^llm: closed  # kept by hand/m);
  assert.match(md, /<!-- Colophon riddle[\s\S]*abc\. -->\n$/); assert.doesNotMatch(md, /^riddle:/m);
});

const random = require('../lib/random');
test('the essay selector weighs a post by its comments and backlinks', () => {
  assert.deepStrictEqual([0, 1, 4, 5, 20, 150].map(random.weight), [1, 3, 6, 7, 8, 11]);
  const index = { posts: [{ id: '1', type: 'post', approved: [], backlinks: [] }, { id: '2', type: 'post', approved: [{}, {}], backlinks: [{}] }, { id: '3', type: 'note' }] };
  assert.deepStrictEqual(random.pass(index, 'x').essay_selector, [1, 2, 2, 2, 2, 2]);
});
