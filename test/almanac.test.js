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

test('Year wheel: blue at the December solstice, a full turn a year, a gentle daily drift', () => {
  const noon = t => Date.parse(t + 'T06:00Z'); // the Day sway is zero at 06:00 UTC
  const h = A.yearWheel(noon('2026-12-21'));
  assert.ok(Math.abs(h - 250) < 3, `solstice hue ${h}`);
  const later = A.yearWheel(noon('2027-12-21'));
  assert.ok(Math.abs(later - h) < 2, 'back where it started a year on');
  const tomorrow = A.yearWheel(noon('2026-12-22'));
  assert.ok(Math.abs(((h - tomorrow + 540) % 360) - 180) < 1.5, 'about a degree a day');
  const summer = A.yearWheel(noon('2027-06-21'));
  assert.ok(Math.abs(summer - 70) < 5, `June is gold: ${summer}`);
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
