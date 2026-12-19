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

  var KINDS = { waves: waves, strata: strata, rings: rings };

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

  // The site's three papers: each a colour (in the stylesheet) and one of these patterns.
  var PAPERS = {
    tide: { kind: 'waves', seed: 7, density: 1, sway: 1, weight: 1.2 },
    loam: { kind: 'strata', seed: 11, density: 1, sway: 1, weight: 1.3 },
    moss: { kind: 'rings', seed: 5, density: 1, sway: 1, weight: 1.1 }
  };

  return { make: make, kinds: Object.keys(KINDS), PAPERS: PAPERS };
});
