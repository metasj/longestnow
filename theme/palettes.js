// Palettes: named sets of three colours for the small, easily-tinted parts of the site.
//
// The logo has always carried three colours (the Almanac's Fork: a hue and its split complement).
// A palette widens that trio out across the page, into the places where colour is cheap to set and
// easy to vary: the underline of a link, the wash of selected text, the ring of focus, the counts in
// the Calendar, the rule beside a quotation, the small numbers of footnotes, the caret, a scrollbar.
// These are its Roles (see ROLES below). The body of the text stays ink on paper whatever is chosen.
//
// Two kinds:
//   static   fixed hues, the same at every hour: Inkwell, Rubric, Lichen, Tidepool, Ember, Plum.
//   dynamic  hues read from something that moves: Almanac (the logo's own clock, the default),
//            Sundial (your local hour), Tide (a twelve-hour-and-25-minute swell), Leaf (each page
//            its own colour, seeded by its permanent number, so places become recognisable).
//
// Colours are worked in OKLCH through the Almanac's own conversion and Gamut guard, at one lightness
// for light pages and one for dark, so every palette reads on both. Works in Node (tests) and the browser.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./almanac'));
  else root.Palettes = factory(root.Almanac);
})(typeof self !== 'undefined' ? self : this, function (Almanac) {
  'use strict';

  const wrap = h => ((h % 360) + 360) % 360;
  const DAY = 86400000;

  // The places a palette tints, each fed by one of its three colours at a given strength.
  // [css property name, colour 1|2|3, 'ink' | 'wash' | 'line']: ink is text-strength, line a rule, wash a faint field.
  const ROLES = {
    '--sx-link': [2, 'line'],      // a link's underline
    '--sx-hover': [1, 'ink'],      // the underline under the pointer
    '--sx-select': [1, 'wash'],    // selected text
    '--sx-focus': [1, 'line'],     // the ring round a focused control
    '--sx-count': [3, 'ink'],      // counts in the Calendar and the boxes
    '--sx-quote': [2, 'line'],     // the rule beside a quotation
    '--sx-note': [1, 'ink'],       // footnote numbers
    '--sx-tag': [3, 'ink'],        // tags under a title
    '--sx-mark': [2, 'line'],      // words a comment is tied to
    '--sx-thumb': [2, 'wash'],     // the scrollbar's thumb
  };

  // Lightness and how much of the palette's chroma each strength keeps, for light and dark pages.
  const STRENGTH = {
    light: { ink: [0.5, 1], line: [0.66, 0.9], wash: [0.93, 0.45] },
    dark: { ink: [0.78, 1], line: [0.6, 0.9], wash: [0.3, 0.5] },
  };

  // Sundial: the hue for a local hour, between four marks of the day, taking the short way round the wheel.
  const HOURS = [[0, 255], [6, 15], [12, 85], [18, 305], [24, 255]];
  function sundial(t) {
    const d = new Date(t), hour = d.getHours() + d.getMinutes() / 60;
    const i = Math.min(3, Math.floor(hour / 6)), [h0, a] = HOURS[i], [, b] = HOURS[i + 1];
    const turn = ((b - a + 540) % 360) - 180;
    return wrap(a + turn * (hour - h0) / 6);
  }

  const page = () => (typeof document !== 'undefined' && document.querySelector('[data-id]')) || null;
  // A small stable hash, for Leaf.
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  const PALETTES = [
    { name: 'Almanac', kind: 'dynamic', note: 'The logo\u2019s own clock: a degree of hue a day round the year, swaying with the hours, fuller at the full moon. The same for everyone on Earth at once.',
      at: t => { const r = Almanac.almanac(t); return { hues: Almanac.fork(r.hue), chroma: r.chroma * 1.4 }; } },
    { name: 'Sundial', kind: 'dynamic', note: 'Your own hour: rose at dawn, gold at noon, violet at dusk, deep blue through the night.',
      at: t => { const h = sundial(t); return { hues: [h, wrap(h + 40), wrap(h - 140)], chroma: 0.11 }; } },
    { name: 'Tide', kind: 'dynamic', note: 'A slow swell between sea-green and slate, once every twelve hours and twenty-five minutes, like the tide it is named for.',
      at: t => { const s = Math.sin(2 * Math.PI * t / (12.42 * 3600000)); return { hues: [wrap(205 + 25 * s), wrap(165 + 20 * s), wrap(40 + 15 * s)], chroma: 0.08 + 0.03 * s }; } },
    { name: 'Leaf', kind: 'dynamic', note: 'Every page its own colour, grown from its permanent number, so that places become familiar by their tint.',
      at: () => { const p = page(); const h = (hash(p ? p.dataset.id : (typeof location !== 'undefined' ? location.pathname : '')) % 360); return { hues: [h, wrap(h + 30), wrap(h + 180)], chroma: 0.1 }; } },
    { name: 'Inkwell', kind: 'static', note: 'Blue-black, nearly no colour at all: the palette of a fountain pen.', hues: [255, 245, 265], chroma: 0.05 },
    { name: 'Rubric', kind: 'static', note: 'The scriptorium\u2019s three: vermilion for initials, lapis for headings, a little gold.', hues: [32, 262, 85], chroma: 0.14 },
    { name: 'Lichen', kind: 'static', note: 'Grey-green and rust, the colours that grow slowly on old stone.', hues: [135, 105, 45], chroma: 0.07 },
    { name: 'Tidepool', kind: 'static', note: 'Teal, coral and sand, as at the edge of a rock pool.', hues: [195, 25, 80], chroma: 0.11 },
    { name: 'Ember', kind: 'static', note: 'The banked fire: amber, cinnabar, a coal\u2019s deep red.', hues: [65, 35, 15], chroma: 0.13 },
    { name: 'Plum', kind: 'static', note: 'Plum and pear, an orchard in late summer.', hues: [330, 120, 290], chroma: 0.1 },
  ];
  const byName = Object.fromEntries(PALETTES.map(p => [p.name.toLowerCase(), p]));

  function swatch(L, C, h) {
    const c = Almanac.gamutGuard(L, C, h);
    return Almanac.hex(Almanac.oklchToLinear(L, c, h));
  }

  // A palette's reading at a moment: its three hues, and every Role's colour on light and dark pages.
  function read(name, when = Date.now()) {
    const p = byName[String(name).toLowerCase()];
    if (!p) throw new Error('Palettes: no palette called ' + name);
    const t = when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(when);
    const { hues, chroma } = p.at ? p.at(t) : p;
    const out = { name: p.name, kind: p.kind, hues: hues.map(h => Math.round(wrap(h))), chroma: +chroma.toFixed(4), light: {}, dark: {} };
    for (const mode of ['light', 'dark']) {
      for (const [role, [n, strength]] of Object.entries(ROLES)) {
        const [L, k] = STRENGTH[mode][strength];
        out[mode][role] = swatch(L, chroma * k, hues[n - 1]);
      }
      // the logo's own three, at the Almanac's lightness, so the monogram joins the palette
      const L = mode === 'light' ? 0.52 : 0.78;
      hues.forEach((h, i) => { out[mode]['--ln-' + (i + 1)] = swatch(L, Math.min(chroma, 0.14), h); });
    }
    return out;
  }

  return { PALETTES, ROLES, read, sundial, names: PALETTES.map(p => p.name) };
});
