// Almanac: the logo's three colours, read off the clock.
//
// Every moment has one Almanac reading, the same for every visitor on Earth (it runs on UTC), so the
// logo drifts together everywhere: a full turn of hue every 23 hours (about 16 degrees an hour,
// so the change shows over an afternoon), and a little more or less colour with the moon.
// Nothing is random and nothing is stored.
//
// The parts, each named so we can talk about it and tweak it:
//   Day wheel    hue: one smooth turn every 23 hours, back to where it started. Because 23 hours is
//                not a day, the colour at a given clock time slips an hour earlier each day.
//   Year wheel   (not used by the logo since 2026-12-20; kept for the season papers): one turn a
//                year, blue at the December solstice, green in March, gold in June, rose in September.
//   Moon breath  chroma (how much colour): 0.085 +/- 0.025, fullest at the full moon. Gentle on purpose.
//   Fork         the split complement: the two colours 150 and 210 degrees round from the first,
//                which sit either side of its true complement.
//   Gamut guard  the colours are worked out in OKLCH, a space where equal steps look equal; any that
//                fall outside what a screen can show lose chroma, never hue, until they fit.
// Colour 1 is the "LN", colour 2 the box around it, colour 3 "The Longest Now". There is one
// lightness for light pages and one for dark, so the logo reads on both.
//
// Works in the browser (window.Almanac, which also repaints the logo) and in Node (require), where
// the build uses it to write the colours of build time into each page, so nothing flashes.
// To preview another moment, add ?almanac=2027-06-21 (or any date and time) to a page's address,
// or call Almanac.paint('2027-06-21T12:00Z') in the console.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Almanac = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const TROPICAL_YEAR = 365.24219 * DAY;
  const SYNODIC_MONTH = 29.530589 * DAY;
  const SOLSTICE = Date.UTC(2000, 11, 21, 13, 37); // a December solstice: the Year wheel's zero
  const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);   // a new moon: Moon breath's zero

  const SETTINGS = {
    winterHue: 250,             // OKLCH hue at the reference solstice (blue); both wheels start here
    dayWheelHours: 23,          // the Day wheel's period: one full turn of hue
    daySway: 12,                // Year wheel only: degrees either side, over a UTC day
    chroma: 0.085, moonSwing: 0.025,
    fork: 150,                  // colours 2 and 3 sit at hue + fork and hue - fork
    lightness: { light: 0.52, dark: 0.78 },
  };

  const frac = x => x - Math.floor(x);
  const wrap = h => ((h % 360) + 360) % 360;

  // Day wheel: the first colour's hue for a moment, one turn every dayWheelHours.
  function dayWheel(t, s = SETTINGS) {
    return wrap(s.winterHue - 360 * frac((t - SOLSTICE) / (s.dayWheelHours * 3600000)));
  }

  // Year wheel (+ Day sway): a hue that turns once a year. Not the logo's any more.
  function yearWheel(t, s = SETTINGS) {
    const year = frac((t - SOLSTICE) / TROPICAL_YEAR);
    const day = frac(t / DAY);
    return wrap(s.winterHue - 360 * year + s.daySway * Math.sin(2 * Math.PI * (day - 0.25)));
  }

  // Moon breath: how much colour, from the moon's phase (0 new, 0.5 full).
  function moonBreath(t, s = SETTINGS) {
    const phase = frac((t - NEW_MOON) / SYNODIC_MONTH);
    return s.chroma - s.moonSwing * Math.cos(2 * Math.PI * phase);
  }

  // Fork: the first hue and its split complement.
  const fork = (hue, spread = SETTINGS.fork) => [wrap(hue), wrap(hue + spread), wrap(hue - spread)];

  // ---- OKLCH to sRGB (Björn Ottosson's matrices) ----
  function oklchToLinear(L, C, h) {
    const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
  }
  const inGamut = rgb => rgb.every(v => v >= -1e-4 && v <= 1 + 1e-4);
  const encode = v => { v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; };
  const hex = rgb => '#' + rgb.map(v => Math.round(encode(v) * 255).toString(16).padStart(2, '0')).join('');

  // Gamut guard: keep L and h, give up chroma until the colour can be shown.
  function gamutGuard(L, C, h) {
    if (inGamut(oklchToLinear(L, C, h))) return C;
    let lo = 0, hi = C;
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (inGamut(oklchToLinear(L, mid, h))) lo = mid; else hi = mid; }
    return lo;
  }

  function swatch(L, C, h) {
    const c = gamutGuard(L, C, h);
    return { css: hex(oklchToLinear(L, c, h)), L, C: +c.toFixed(4), h: +h.toFixed(1) };
  }

  // Almanac: the whole reading for a moment (a Date, a time in ms, or anything Date can parse).
  function almanac(when = Date.now(), s = SETTINGS) {
    const t = when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(when);
    if (!Number.isFinite(t)) throw new Error('Almanac: not a time: ' + when);
    const hues = fork(dayWheel(t, s), s.fork);
    const C = moonBreath(t, s);
    const at = L => hues.map(h => swatch(L, C, h));
    return { t, hue: hues[0], chroma: +C.toFixed(4), light: at(s.lightness.light), dark: at(s.lightness.dark) };
  }

  // The custom properties a page needs: --ln-1l .. --ln-3l for light pages, --ln-1d .. --ln-3d for dark.
  function cssVars(reading) {
    return ['light', 'dark'].map(mode => reading[mode].map((c, i) => `--ln-${i + 1}${mode[0]}:${c.css}`).join(';')).join(';');
  }

  function describe(reading) {
    const d = new Date(reading.t).toISOString().slice(0, 16).replace('T', ' ');
    return `Almanac colours for ${d} UTC: hue ${Math.round(reading.hue)}\u00b0, chroma ${reading.chroma}`;
  }

  // In the browser: repaint the logo now and every minute (or hold a previewed moment).
  function paint(when) {
    if (typeof document === 'undefined') return null;
    const reading = almanac(when);
    for (const decl of cssVars(reading).split(';')) {
      const [k, v] = decl.split(':');
      document.documentElement.style.setProperty(k, v);
    }
    document.querySelectorAll('.logo').forEach(a => { a.title = describe(reading); });
    return reading;
  }

  if (typeof document !== 'undefined' && typeof location !== 'undefined') {
    const held = new URLSearchParams(location.search).get('almanac');
    try { paint(held || undefined); } catch (e) { paint(); }
    if (!held) setInterval(() => paint(), 60 * 1000);
  }

  return { SETTINGS, almanac, dayWheel, yearWheel, moonBreath, fork, gamutGuard, cssVars, describe, paint, oklchToLinear, hex };
});
