// Patterns: faint line drawings that sit behind a page. The same code runs in the build and in the
// browser's pattern maker, so what one plays with on screen is exactly what gets published.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TLNPatterns = factory();
})(this, function () {
  'use strict';

  var WIDTH = 1600, HEIGHT = 360;

  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function n(value) { return value.toFixed(1); }

  // Long lines that rise and fall together, like contours or a slow tide.
  function waves(rnd, o) {
    var lines = Math.round(24 * o.density), out = '';
    for (var i = 0; i < lines; i++) {
      var y0 = 14 + i * (HEIGHT - 20) / lines, d = '';
      for (var x = 0; x <= WIDTH; x += 80) {
        var y = y0 + Math.sin(x / 170 + i / 3) * 18 * o.sway + Math.sin(x / 61 + i) * 5 * o.sway + rnd() * 3;
        d += (x ? 'L' : 'M') + x + ' ' + n(y);
      }
      out += '<path d="' + d + '"/>';
    }
    return out;
  }

  // Broken horizontal strokes with the odd pebble: layers of soil seen in a cutting.
  function strata(rnd, o) {
    var rows = Math.round(15 * o.density), out = '';
    for (var i = 0; i < rows; i++) {
      var y = 12 + i * (HEIGHT - 20) / rows, x = -rnd() * 120;
      while (x < WIDTH) {
        var length = 50 + rnd() * 240, bow = (rnd() * 22 - 11) * o.sway;
        out += '<path d="M' + n(x) + ' ' + n(y + rnd() * 6) + 'q' + n(length / 2) + ' ' + n(bow) + ' ' + n(length) + ' 0"/>';
        if (rnd() < 0.16) out += '<ellipse cx="' + n(x + length * rnd()) + '" cy="' + n(y + 9) + '" rx="' + n(6 + rnd() * 16) + '" ry="' + n(3 + rnd() * 4) + '"/>';
        x += length + 14 + rnd() * 70;
      }
    }
    return out;
  }

  // Clusters of uneven rings, like lichen on a wall or the ends of stacked logs.
  function rings(rnd, o) {
    var clusters = Math.round(13 * o.density), out = '';
    for (var c = 0; c < clusters; c++) {
      var cx = rnd() * WIDTH, cy = rnd() * HEIGHT, count = 3 + Math.floor(rnd() * 5), step = 9 + rnd() * 7;
      var p2 = rnd() * 6.28, p3 = rnd() * 6.28;
      for (var k = 1; k <= count; k++) {
        var d = '';
        for (var s = 0; s < 36; s++) {
          var a = s / 36 * 6.2832;
          var r = k * step * (1 + (0.12 * Math.sin(2 * a + p2) + 0.07 * Math.sin(3 * a + p3)) * o.sway);
          d += (s ? 'L' : 'M') + n(cx + r * Math.cos(a) * 1.25) + ' ' + n(cy + r * Math.sin(a));
        }
        out += '<path d="' + d + 'Z"/>';
      }
    }
    return out;
  }

  // Roots let down from the top edge, wandering and forking as they go: what the mulch is for.
  function roots(rnd, o) {
    var out = '';
    function grow(x, y, angle, steps, depth) {
      var d = 'M' + n(x) + ' ' + n(y);
      for (var i = 0; i < steps; i++) {
        angle += (rnd() - 0.5) * 0.9 * o.sway - angle * 0.12; // wander, and be drawn down again
        x += Math.sin(angle) * 17; y += Math.cos(angle) * 17;
        d += 'L' + n(x) + ' ' + n(y);
        if (depth < 3 && i > 0 && rnd() < 0.3) grow(x, y, angle + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), Math.ceil((steps - i) * 0.7), depth + 1);
      }
      out += '<path d="' + d + '"/>';
    }
    var stems = Math.round(20 * o.density);
    for (var s = 0; s < stems; s++) grow((s + 0.2 + rnd() * 0.6) * WIDTH / stems, -4, (rnd() - 0.5) * 0.6, 7 + Math.floor(rnd() * 9), 0);
    return out;
  }

  // Uneven cells sharing their walls, like dried mud or the glaze on an old cup.
  function cracks(rnd, o) {
    var size = 62 / Math.sqrt(o.density), cols = Math.ceil(WIDTH / size) + 2, rows = Math.ceil(HEIGHT / size) + 2, at = [], out = '';
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var nudge = (r + c) % 2 ? 0.17 : -0.17; // sway 0 is a honeycomb
      at.push([(c - 0.5 + (rnd() - 0.5) * 0.62 * o.sway) * size, (r - 0.5 + nudge + (rnd() - 0.5) * 0.5 * o.sway) * size]);
    }
    for (r = 0; r < rows; r++) {
      var row = '';
      for (c = 0; c < cols; c++) {
        var p = at[r * cols + c], q = at[(r + 1) * cols + c];
        row += (c ? 'L' : 'M') + n(p[0]) + ' ' + n(p[1]);
        if (q && (r + c) % 2) out += '<path d="M' + n(p[0]) + ' ' + n(p[1]) + 'L' + n(q[0]) + ' ' + n(q[1]) + '"/>';
      }
      out += '<path d="' + row + '"/>';
    }
    return out;
  }

  // A scatter of stars, some of them joined into constellations nobody has named.
  function stars(rnd, o) {
    var out = '', groups = Math.round(15 * o.density), dust = Math.round(130 * o.density), i;
    function star(x, y, r) {
      out += '<path d="M' + n(x - r) + ' ' + n(y) + 'h' + n(2 * r) + 'M' + n(x) + ' ' + n(y - r) + 'v' + n(2 * r) + '"/>';
    }
    for (i = 0; i < dust; i++) out += '<path d="M' + n(rnd() * WIDTH) + ' ' + n(rnd() * HEIGHT) + 'h0.1"/>';
    for (i = 0; i < groups; i++) {
      var x = (i + rnd()) * WIDTH / groups, y = 15 + rnd() * (HEIGHT - 60), heading = rnd() * 6.28, count = 3 + Math.floor(rnd() * 4);
      for (var k = 0; k < count; k++) {
        star(x, y, 2.5 + rnd() * 4.5);
        if (k === count - 1) break;
        heading += (rnd() - 0.5) * 2.4 * o.sway;
        var step = 38 + rnd() * 46, dx = Math.cos(heading), dy = Math.sin(heading) * 0.8;
        // the line stops short of each star, as on a chart
        out += '<path d="M' + n(x + dx * 10) + ' ' + n(y + dy * 10) + 'L' + n(x + dx * (step - 10)) + ' ' + n(y + dy * (step - 10)) + '"/>';
        x += dx * step; y += dy * step;
      }
    }
    return out;
  }

  var KINDS = { waves: waves, strata: strata, rings: rings, roots: roots, cracks: cracks, stars: stars };

  function clamp(value, low, high, fallback) {
    value = Number(value);
    return isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
  }

  // options: kind, seed, density (0.4 to 2), sway (0 to 2), weight (0.5 to 3). Anything odd is pulled back into range.
  function make(options) {
    options = options || {};
    var o = {
      kind: KINDS[options.kind] ? options.kind : 'waves',
      seed: Math.floor(clamp(options.seed, 0, 999999, 1)),
      density: clamp(options.density, 0.4, 2, 1),
      sway: clamp(options.sway, 0, 2, 1),
      weight: clamp(options.weight, 0.5, 3, 1.2)
    };
    var body = KINDS[o.kind](seeded(o.seed), o);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + WIDTH + ' ' + HEIGHT + '" preserveAspectRatio="none">' +
      '<g fill="none" stroke="#000" stroke-width="' + o.weight + '" stroke-linecap="round">' + body + '</g></svg>';
    return { svg: svg, options: o, name: o.kind + '-' + o.seed + '.svg' };
  }

  // The papers: each a colour (in the stylesheet) and the default settings of one kind of pattern.
  var PAPERS = {
    tide: { kind: 'waves', seed: 7, density: 1, sway: 1, weight: 1.2 },
    loam: { kind: 'strata', seed: 11, density: 1, sway: 1, weight: 1.3 },
    moss: { kind: 'rings', seed: 5, density: 1, sway: 1, weight: 1.1 },
    peat: { kind: 'roots', seed: 3, density: 1, sway: 1, weight: 1.2 },
    clay: { kind: 'cracks', seed: 13, density: 1, sway: 1, weight: 1.1 },
    dusk: { kind: 'stars', seed: 17, density: 1, sway: 1, weight: 1.4 }
  };
  // The site's defaults, dealt out to pages that name no paper. The others wait to be asked for by name.
  var DEFAULTS = ['tide', 'loam', 'moss'];

  return { make: make, kinds: Object.keys(KINDS), PAPERS: PAPERS, DEFAULTS: DEFAULTS };
});
