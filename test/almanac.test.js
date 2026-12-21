'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../theme/almanac.js');

const lum = css => {
  const v = [1, 3, 5].map(i => parseInt(css.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('the same moment always gives the same colours', () => {
  assert.deepStrictEqual(A.almanac('2026-12-19T19:00Z'), A.almanac(Date.parse('2026-12-19T19:00Z')));
});

test('Day wheel: back to the same colour every 23 hours, and visibly different within a few', () => {
  const t0 = Date.parse('2026-12-20T20:00Z');
  const hour = 3600000;
  const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const r0 = A.almanac(t0), r23 = A.almanac(t0 + 23 * hour);
  assert.ok(gap(r0.hue, r23.hue) < 1e-6, 'the same hue 23 hours on');
  assert.ok(Math.abs(gap(A.dayWheel(t0), A.dayWheel(t0 + hour)) - 360 / 23) < 1e-6, 'about 16 degrees an hour');
  assert.ok(gap(A.dayWheel(t0), A.dayWheel(t0 + 3 * hour)) > 45, 'a clear change over three hours');
  assert.ok(gap(A.dayWheel(t0), A.dayWheel(t0 + 60000)) < 0.3, 'smooth from minute to minute');
});

test('Year wheel still turns once a year (for the season papers)', () => {
  const at6 = t => Date.parse(t + 'T06:00Z');
  assert.ok(Math.abs(A.yearWheel(at6('2026-12-21')) - 250) < 3);
  assert.ok(Math.abs(A.yearWheel(at6('2027-06-21')) - 70) < 5);
});

test('Fork: colours 2 and 3 sit 150 degrees either side of colour 1', () => {
  const r = A.almanac('2027-03-01T00:00Z');
  const hs = r.light.map(c => c.h);
  const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  assert.ok(Math.abs(gap(hs[0], hs[1]) - 150) < 0.2);
  assert.ok(Math.abs(gap(hs[0], hs[2]) - 150) < 0.2);
});

test('Moon breath stays gentle, and every colour reads on its page', () => {
  for (let day = 0; day < 400; day += 3.7) {
    const r = A.almanac(Date.parse('2026-12-01T00:00Z') + day * 86400000);
    assert.ok(r.chroma >= 0.059 && r.chroma <= 0.111, `chroma ${r.chroma}`);
    for (const c of r.light) assert.ok(contrast(c.css, '#fffffc') >= 4.5, `light ${c.css} on day ${day}`);
    for (const c of r.dark) assert.ok(contrast(c.css, '#151515') >= 4.5, `dark ${c.css} on day ${day}`);
    for (const c of r.light.concat(r.dark)) assert.match(c.css, /^#[0-9a-f]{6}$/);
  }
});

test('cssVars names six properties', () => {
  const v = A.cssVars(A.almanac('2026-12-19T12:00Z'));
  assert.strictEqual(v.split(';').length, 6);
  assert.match(v, /^--ln-1l:#[0-9a-f]{6};--ln-2l:/);
});
