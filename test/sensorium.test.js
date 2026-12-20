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

test('the workboard has the seven lanes, each with a question and experiments in a known state', () => {
  assert.deepStrictEqual(LANES.map(l => l.name), ['Colour', 'Sound', 'Light and shadow', 'Font', 'Line and flow', 'Serendipity', 'Sociality']);
  for (const lane of LANES) { assert.ok(lane.q.endsWith('?')); for (const [state] of lane.items) assert.ok(['live', 'trying', 'idea'].includes(state)); }
});

test('an unknown palette is refused by name', () => assert.throws(() => Palettes.read('Nope'), /no palette called Nope/));
