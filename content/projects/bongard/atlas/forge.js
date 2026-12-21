// Bongard Atlas, the Forge: describe a new property, gather its tags, see where it would stand, draw or bring
// its panels, and test it (the Leak check, a trial, a friend's link). Worlds (docs/glossary.md): the small
// generators that draw panels for one rule each, in line art, animation, notation and sound.
(function () {
  'use strict';
  const C = window.AtlasCore;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const PX = 196; // drawn at twice the shown size, so lines stay crisp

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
  const between = (r, a, b) => a + r() * (b - a);

  // ---- Line art: a small world of shapes ----
  function polyPts(n, rad, rot, cx, cy, jitter = 0, r) {
    return Array.from({ length: n }, (_, i) => {
      const a = rot + (i / n) * Math.PI * 2, rr = rad * (1 + (jitter && r ? (r() - 0.5) * jitter : 0));
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    });
  }
  function starPts(n, rad, inner, rot, cx, cy) {
    const out = [];
    for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? rad * inner : rad; out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return out;
  }
  function shape(g, pts, fill, close = true) {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
    if (fill) g.fill(); else g.stroke();
  }
  function circle(g, x, y, rad, fill) { g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); fill ? g.fill() : g.stroke(); }
  function anyShape(g, r, kind, x, y, rad, fill) {
    const rot = r() * Math.PI * 2;
    if (kind === 'circle') circle(g, x, y, rad, fill);
    else if (kind === 'tri') shape(g, polyPts(3, rad, rot, x, y, 0.3, r), fill);
    else if (kind === 'quad') shape(g, polyPts(4, rad, rot, x, y, 0.3, r), fill);
    else if (kind === 'pent') shape(g, polyPts(5, rad, rot, x, y, 0.2, r), fill);
    else shape(g, starPts(5, rad, 0.45, rot, x, y), fill);
  }
  const KINDS = ['circle', 'tri', 'quad', 'pent', 'star'];
  // Scatter n spots that do not overlap.
  function spots(r, n, rad) {
    const out = [];
    for (let tries = 0; out.length < n && tries < 4000; tries++) {
      const x = between(r, rad + 8, PX - rad - 8), y = between(r, rad + 8, PX - rad - 8);
      if (out.every(([a, b]) => Math.hypot(a - x, b - y) > rad * 2.3)) out.push([x, y]);
    }
    return out;
  }
  const LINE = [
    { id: 'tri-quad', left: 'Triangle', right: 'quadrilateral', concepts: ['triangle', 'number', 'three', 'four'],
      draw: (g, r, L) => shape(g, polyPts(L ? 3 : 4, between(r, 28, 70), r() * 7, between(r, 80, 116), between(r, 80, 116), 0.45, r), r() < 0.5) },
    { id: 'convex', left: 'Convex figure', right: 'concave figure', concepts: ['concave_convex_region', 'convex_hull'],
      draw: (g, r, L) => { const n = 4 + Math.floor(r() * 4), rad = between(r, 35, 72), x = between(r, 84, 112), y = between(r, 84, 112);
        shape(g, L ? polyPts(n, rad, r() * 7, x, y, 0.25, r) : starPts(n, rad, between(r, 0.4, 0.75), r() * 7, x, y), r() < 0.5); } },
    { id: 'filled', left: 'Outlined figures', right: 'filled figures', concepts: ['outlined_filled', 'filled'],
      draw: (g, r, L) => { const n = 1 + Math.floor(r() * 3), rad = between(r, 16, 30); spots(r, n, rad).forEach(([x, y]) => anyShape(g, r, pick(r, KINDS), x, y, rad, !L)); } },
    { id: 'count', left: 'Three figures', right: 'four figures', concepts: ['number', 'three', 'four', 'counting'],
      draw: (g, r, L) => { const rad = between(r, 10, 22); spots(r, L ? 3 : 4, rad).forEach(([x, y]) => anyShape(g, r, pick(r, KINDS), x, y, rad * between(r, 0.6, 1.2), r() < 0.5)); } },
    { id: 'even', left: 'Even number of dots', right: 'odd number of dots', concepts: ['even_odd', 'number', 'dot'],
      draw: (g, r, L) => { const n = L ? pick(r, [2, 4, 6, 8]) : pick(r, [3, 5, 7, 9]), rad = between(r, 5, 9); spots(r, n, rad).forEach(([x, y]) => circle(g, x, y, rad, true)); } },
    { id: 'inside', left: 'Small figure inside the large one', right: 'small figure outside the large one', concepts: ['inside', 'nesting', 'interior_exterior'],
      draw: (g, r, L) => { const R = between(r, 40, 60), cx = L ? between(r, 70, 126) : between(r, 55, 80), cy = between(r, 70, 126);
        anyShape(g, r, pick(r, ['circle', 'quad', 'pent']), cx, cy, R, false);
        const a = r() * 7, d = L ? between(r, 0, R * 0.35) : R + between(r, 22, 40);
        const x = Math.max(16, Math.min(PX - 16, cx + Math.cos(a) * d)), y = Math.max(16, Math.min(PX - 16, cy + Math.sin(a) * d));
        anyShape(g, r, pick(r, KINDS), x, y, between(r, 8, 13), r() < 0.5); } },
    { id: 'same', left: 'All figures the same shape', right: 'figures of different shapes', concepts: ['same_shape', 'same', 'similar_shape'],
      draw: (g, r, L) => { const n = 3 + Math.floor(r() * 2), k = pick(r, KINDS), rad = between(r, 12, 22);
        const ks = L ? Array(n).fill(k) : (() => { const a = Array(n).fill(k); a[Math.floor(r() * n)] = pick(r, KINDS.filter(x => x !== k)); return a; })();
        spots(r, n, rad).forEach(([x, y], i) => anyShape(g, r, ks[i], x, y, rad * between(r, 0.6, 1.1), r() < 0.5)); } },
    { id: 'symmetric', left: 'Mirror symmetric', right: 'no mirror symmetry', concepts: ['symmetry', 'symmetry_axis'],
      draw: (g, r, L) => { const n = 4 + Math.floor(r() * 3), pts = [], cx = 98, cy = 98;
        for (let i = 0; i < n; i++) pts.push([between(r, 8, 70), between(r, -70, 70)]);
        pts.sort((a, b) => a[1] - b[1]);
        const right = pts.map(([x, y]) => [cx + x, cy + y]);
        const left = (L ? pts.map(([x, y]) => [cx - x, cy + y]) : pts.map(([x, y]) => [cx - between(r, 8, 70), cy + y + between(r, -20, 20)])).reverse();
        const a = r() * 7, rot = ([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
        shape(g, right.concat(left).map(rot), r() < 0.5); } },
    { id: 'above', left: 'Circle above the triangle', right: 'circle below the triangle', concepts: ['above_below', 'circle', 'triangle'],
      draw: (g, r, L) => { const x1 = between(r, 40, 156), x2 = between(r, 40, 156), hi = between(r, 35, 80), lo = between(r, 120, 160), rad = between(r, 13, 24);
        circle(g, x1, L ? hi : lo, rad, r() < 0.5); shape(g, polyPts(3, between(r, 16, 28), -Math.PI / 2 + (r() - 0.5), x2, L ? lo : hi), r() < 0.5); } },
    { id: 'closed', left: 'Closed curve', right: 'open curve', concepts: ['closed_open', 'curved_straight'],
      draw: (g, r, L) => { const n = 7, cx = between(r, 85, 111), cy = between(r, 85, 111), pts = [];
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = between(r, 30, 70); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
        g.beginPath(); const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const stop = L ? n : n - 1 - Math.floor(r() * 2);
        let s = m(pts[0], pts[1]); g.moveTo(s[0], s[1]);
        for (let i = 1; i < stop + (L ? 1 : 0); i++) { const p = pts[i % n], q = m(pts[i % n], pts[(i + 1) % n]); g.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
        g.stroke(); } },
    { id: 'cross', left: 'The two lines cross', right: 'the two lines do not cross', concepts: ['intersection', 'x-crossing'],
      draw: (g, r, L) => { for (let tries = 0; tries < 200; tries++) {
          const p = Array.from({ length: 4 }, () => [between(r, 14, 182), between(r, 14, 182)]);
          const cr = segCross(p[0], p[1], p[2], p[3]);
          if (cr === L && Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) > 70 && Math.hypot(p[2][0] - p[3][0], p[2][1] - p[3][1]) > 70) { shape(g, [p[0], p[1]], false, false); shape(g, [p[2], p[3]], false, false); return; }
        } } },
    { id: 'big', left: 'Large figure', right: 'small figure', concepts: ['big', 'small', 'size'], lesson: 'A deliberately leaky world: size is the rule, and the Leak check will say so.',
      draw: (g, r, L) => anyShape(g, r, pick(r, KINDS), between(r, 70, 126), between(r, 70, 126), L ? between(r, 55, 75) : between(r, 12, 26), r() < 0.5) },
  ];
  function segCross(a, b, c, d) {
    const o = (p, q, s) => Math.sign((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]));
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  }

  // ---- Animation: panels that move ----
  const ANIM = [
    { id: 'spin', left: 'Turning clockwise', right: 'turning anticlockwise', concepts: ['rotational_direction', 'motion', 'turn_orientation'],
      setup: r => ({ k: pick(r, KINDS.slice(1)), rad: between(r, 30, 60), sp: between(r, 0.6, 2.2), x: between(r, 80, 116), y: between(r, 80, 116), fill: r() < 0.5, ph: r() * 7 }),
      frame: (g, s, t, L) => { g.save(); g.translate(s.x, s.y); g.rotate(s.ph + (L ? 1 : -1) * s.sp * t); const pts = s.k === 'star' ? starPts(5, s.rad, 0.45, 0, 0, 0) : polyPts({ tri: 3, quad: 4, pent: 5 }[s.k], s.rad, 0, 0, 0);
        pts[0] = [pts[0][0] * 1.5, pts[0][1] * 1.5]; shape(g, pts, s.fill); g.restore(); } },
    { id: 'ease', left: 'Speeding up', right: 'slowing down', concepts: ['acceleration', 'speed', 'motion'],
      setup: r => ({ y: between(r, 40, 156), rad: between(r, 7, 16), per: between(r, 1.6, 2.6), dir: r() < 0.5 ? 1 : -1, fill: r() < 0.6 }),
      frame: (g, s, t, L) => { const u = (t % s.per) / s.per, e = L ? u * u : 1 - (1 - u) * (1 - u), x = s.dir > 0 ? 20 + e * 156 : 176 - e * 156; circle(g, x, s.y, s.rad, s.fill); } },
    { id: 'grow', left: 'Growing', right: 'shrinking', concepts: ['size_increase_decrease', 'larger, becoming', 'smaller, becoming'],
      setup: r => ({ k: pick(r, KINDS), x: between(r, 80, 116), y: between(r, 80, 116), per: between(r, 1.5, 3), lo: between(r, 8, 20), hi: between(r, 50, 75), fill: r() < 0.5, off: r() }),
      frame: (g, s, t, L) => { const u = ((t / s.per) + s.off) % 1, f = L ? u : 1 - u; anyShape(g, rng(7), s.k, s.x, s.y, s.lo + (s.hi - s.lo) * f, s.fill); } },
    { id: 'orbit', left: 'Moving together', right: 'moving each its own way', concepts: ['motion', 'same', 'together'],
      setup: r => ({ n: 2 + Math.floor(r() * 3), sp: [0, 1, 2, 3].map(() => between(r, 0.5, 1.6) * (r() < 0.5 ? 1 : -1)), cx: [0, 1, 2, 3].map(() => between(r, 50, 146)), cy: [0, 1, 2, 3].map(() => between(r, 50, 146)), rad: between(r, 6, 11) }),
      frame: (g, s, t, L) => { for (let i = 0; i < s.n; i++) { const sp = L ? s.sp[0] : s.sp[i], a = t * sp; circle(g, s.cx[i] + Math.cos(a) * 30, s.cy[i] + Math.sin(a) * 30, s.rad, true); } } },
  ];

  // ---- Notation: a stave and a few notes ----
  function stave(g, notes) {
    g.lineWidth = 2;
    const top = 62, gap = 16;
    for (let i = 0; i < 5; i++) shape(g, [[12, top + i * gap], [184, top + i * gap]], false, false);
    g.font = '64px serif'; g.textBaseline = 'alphabetic'; g.fillText('\u{1D11E}', 6, top + 4 * gap + 14);
    const step = 136 / notes.length;
    notes.forEach((p, i) => {
      const x = 52 + i * step + step / 2, y = top + 4 * gap - p * (gap / 2);
      g.save(); g.translate(x, y); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 7.5, 5.3, 0, 0, Math.PI * 2); g.fill(); g.restore();
      const up = p < 4; shape(g, up ? [[x + 6.5, y - 2], [x + 6.5, y - 40]] : [[x - 6.5, y + 2], [x - 6.5, y + 40]], false, false);
      if (p < -1) for (let l = -2; l >= p; l -= 2) shape(g, [[x - 12, top + 4 * gap - l * (gap / 2)], [x + 12, top + 4 * gap - l * (gap / 2)]], false, false);
      if (p > 9) for (let l = 10; l <= p; l += 2) shape(g, [[x - 12, top + 4 * gap - l * (gap / 2)], [x + 12, top + 4 * gap - l * (gap / 2)]], false, false);
    });
  }
  const NOTE = [
    { id: 'contour', left: 'Melody ends higher than it began', right: 'melody ends lower than it began', concepts: ['increasing', 'decreasing', 'downward_upward', 'sequence'],
      notes: (r, L) => { const n = 4 + Math.floor(r() * 3), a = [Math.floor(between(r, 0, 9))]; while (a.length < n) a.push(Math.max(-2, Math.min(11, a[a.length - 1] + pick(r, [-2, -1, 1, 2, 3, -3])))); if ((a[n - 1] > a[0]) !== L || a[n - 1] === a[0]) a[n - 1] = L ? Math.min(11, a[0] + 1 + Math.floor(r() * 3)) : Math.max(-2, a[0] - 1 - Math.floor(r() * 3)); return a; } },
    { id: 'steps', left: 'Moves only by step', right: 'makes a leap', concepts: ['every_other', 'sequence', 'regular_irregular_change'],
      notes: (r, L) => { const n = 5 + Math.floor(r() * 2), a = [Math.floor(between(r, 2, 7))]; while (a.length < n) a.push(Math.max(-1, Math.min(10, a[a.length - 1] + pick(r, [-1, 1])))); if (!L) { const i = 1 + Math.floor(r() * (n - 1)); const up = a[i - 1] < 5; a[i] = a[i - 1] + (up ? 5 : -5); for (let j = i + 1; j < n; j++) a[j] = Math.max(-1, Math.min(10, a[j - 1] + pick(r, [-1, 1]))); } return a; } },
    { id: 'lines', left: 'Every note on a line', right: 'every note in a space', concepts: ['on_line_or_curve', 'between', 'same_feature'],
      notes: (r, L) => Array.from({ length: 4 + Math.floor(r() * 3) }, () => pick(r, L ? [0, 2, 4, 6, 8] : [1, 3, 5, 7])) },
    { id: 'home', left: 'Melody returns to its first note', right: 'melody ends elsewhere', concepts: ['cyclic_path', 'same', 'sequence'],
      notes: (r, L) => { const n = 4 + Math.floor(r() * 3), a = Array.from({ length: n }, () => Math.floor(between(r, -1, 10))); if (L) a[n - 1] = a[0]; else if (a[n - 1] === a[0]) a[n - 1] = a[0] + pick(r, [-2, -1, 1, 2]); return a; } },
  ];

  // ---- Sound: panels you hear ----
  let actx = null;
  const ctxA = () => (actx = actx || new (window.AudioContext || window.webkitAudioContext)());
  const SOUND = [
    { id: 'triad', left: 'Major chord, broken', right: 'minor chord, broken', concepts: ['element_grouping', 'specific_value', 'sequence'],
      make: (r, L) => { const root = 196 * Math.pow(2, Math.floor(between(r, 0, 12)) / 12), third = L ? 4 : 3, notes = [0, third, 7, 12].map(s => root * Math.pow(2, s / 12)); if (r() < 0.5) notes.reverse(); return { notes, dur: between(r, 0.18, 0.3), gain: between(r, 0.15, 0.3) }; } },
    { id: 'glide', left: 'Pitch rises', right: 'pitch falls', concepts: ['increasing', 'decreasing', 'downward_upward'],
      make: (r, L) => { const a = between(r, 220, 520), b = a * between(r, 1.3, 1.9); return { glide: L ? [a, b] : [b, a], dur: between(r, 0.6, 1.2), gain: between(r, 0.15, 0.3) }; } },
    { id: 'beat', left: 'Even beat', right: 'uneven beat', concepts: ['every_other', 'regular_irregular_change', 'pattern_or_random'],
      make: (r, L) => { const base = between(r, 0.18, 0.32), f = between(r, 300, 900), times = [0]; for (let i = 1; i < 5; i++) times.push(times[i - 1] + (L ? base : base * pick(r, [0.5, 1.5, 0.66, 1.33]))); return { clicks: times, f, gain: between(r, 0.2, 0.35) }; } },
    { id: 'dyad', left: 'Two notes that blend', right: 'two notes that grate', concepts: ['similar', 'contrast', 'ratio'],
      make: (r, L) => { const a = between(r, 200, 400), iv = L ? pick(r, [12, 7, 5]) : pick(r, [1, 6, 11]); return { chord: [a, a * Math.pow(2, iv / 12)], dur: between(r, 0.7, 1.1), gain: between(r, 0.12, 0.22) }; } },
  ];
  function play(s) {
    const a = ctxA(), t0 = a.currentTime + 0.02, out = a.createGain(); out.connect(a.destination); out.gain.value = s.gain;
    const tone = (f, at, d, type = 'triangle') => { const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f; o.connect(e); e.connect(out); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1, at + 0.01); e.gain.exponentialRampToValueAtTime(0.001, at + d); o.start(at); o.stop(at + d + 0.05); return o; };
    if (s.notes) s.notes.forEach((f, i) => tone(f, t0 + i * s.dur, s.dur * 1.4));
    if (s.glide) { const o = tone(s.glide[0], t0, s.dur, 'sine'); o.frequency.setValueAtTime(s.glide[0], t0); o.frequency.exponentialRampToValueAtTime(s.glide[1], t0 + s.dur); }
    if (s.clicks) s.clicks.forEach(t => tone(s.f, t0 + t, 0.06, 'square'));
    if (s.chord) s.chord.forEach(f => tone(f, t0, s.dur, 'sine'));
  }
  const soundFeatures = s => {
    const fs = s.notes || s.glide || s.chord || [s.f];
    const length = s.notes ? s.notes.length * s.dur : s.clicks ? s.clicks[s.clicks.length - 1] : s.dur;
    return { 'length': +length.toFixed(3), 'mean pitch': +(fs.reduce((x, y) => x + Math.log2(y), 0) / fs.length).toFixed(3), 'loudness': +s.gain.toFixed(3), 'events': (s.notes || s.clicks || [1]).length };
  };

  const WORLDS = { line: LINE, animation: ANIM, notation: NOTE, audio: SOUND };
  const MEDIA = [
    ['line', 'Line art (shapes, strokes, counting)'], ['animation', 'Animation (panels that move)'], ['notation', 'Music notation (a stave)'],
    ['audio', 'Sound (panels you hear)'], ['art', 'Detailed art or photographs (bring your own)'], ['other', 'Another medium (bring your own)'],
  ];

  // ---- The board: twelve slots, drawn from a world or filled by hand ----
  const running = new Set();
  let raf = 0;
  function tick(t) { running.forEach(f => f(t / 1000)); raf = running.size ? requestAnimationFrame(tick) : 0; }
  function animate(f) { running.add(f); if (!raf) raf = requestAnimationFrame(tick); }
  function stopAll() { running.clear(); if (raf) cancelAnimationFrame(raf); raf = 0; }

  function paint(slot, medium, rule, seed, i, L) {
    const r = rng(seed * 101 + i * 7919 + 1);
    slot.innerHTML = '';
    if (medium === 'audio') {
      const s = rule.make(r, L);
      slot.dataset.feat = JSON.stringify(soundFeatures(s));
      const b = document.createElement('button'); b.className = 'play'; b.textContent = '\u25B6'; b.title = 'Listen';
      b.onclick = () => play(s); slot.appendChild(b); return;
    }
    const cv = document.createElement('canvas'); cv.width = PX; cv.height = PX; slot.appendChild(cv);
    const g = cv.getContext('2d');
    const prep = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, PX, PX); g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.lineCap = 'round'; };
    if (medium === 'animation') {
      const s = rule.setup(r);
      const f = t => { if (!cv.isConnected) { running.delete(f); return; } prep(); rule.frame(g, s, t, L); };
      f(0); animate(f);
    } else if (medium === 'notation') { prep(); stave(g, rule.notes(r, L)); }
    else { prep(); rule.draw(g, r, L); }
  }
  function features(slot) {
    if (slot.dataset.feat) return JSON.parse(slot.dataset.feat);
    const src = slot.querySelector('canvas, img');
    if (!src) return null;
    const N = 98, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
    g.drawImage(src, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, px = new Uint8Array(N * N);
    for (let k = 0; k < N * N; k++) px[k] = (d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2]) / 3;
    return C.pixelFeatures(px, N, N);
  }

  // A friend's link carries the world, the rule and the seed, never the words of the rule.
  const encode = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));

  function render(view, X) {
    stopAll();
    if (X.medium && X.medium.startsWith('t.')) return friend(view, X, decode(X.medium.slice(2)));
    const D = Object.assign({ left: '', right: '', note: '', medium: 'line', concepts: [], rule: '', seed: 1, swap: false, mode: 'world' }, X.store.get('draft', {}));
    if (X.medium && MEDIA.some(m => m[0] === X.medium)) { D.medium = X.medium; D.rule = ''; D.mode = WORLDS[D.medium] ? 'world' : 'own'; }
    const save = () => X.store.set('draft', D);
    view.innerHTML = `<p class="lead">Name a property; the Forge will find the encyclopedia's words for it, show where the new problem would stand among the old, draw its panels from one of its small worlds (or take your own), and test it: does some plain measure already give the answer away? Will a stranger see it?</p>
<div class="forge"><div>
<div class="step"><h2>1 · Describe</h2>
<label>Medium <select id="fm">${MEDIA.map(([id, n]) => `<option value="${id}"${D.medium === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
<label>What is true on the left <input id="fl" style="width:100%" value="${esc(D.left)}" placeholder="e.g. The melody ends higher than it began"></label>
<label>What is true on the right <input id="fr" style="width:100%" value="${esc(D.right)}" placeholder="e.g. it ends lower"></label>
<label>Note <textarea id="fn" rows="2" placeholder="What the panels may vary freely; what would be cheating">${esc(D.note)}</textarea></label></div>
<div class="step"><h2>2 · Tags</h2><p class="quiet">Chosen (click to drop):</p><div class="chips" id="chosen"></div>
<p class="quiet">Suggested from your words and their usual company (click to add):</p><div class="chips" id="sugg"></div>
<div class="bar"><input id="newtag" placeholder="a tag of your own" list="vocab"><datalist id="vocab">${[...X.ix.conceptCount.keys()].sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist><button id="addtag">add</button></div></div>
<div class="step"><h2>3 · Where it would stand</h2><div id="place"></div></div>
</div><div>
<div class="step"><h2>4 · Panels</h2><div class="bar" id="panelbar"></div><div class="board" id="board"></div><p class="quiet" id="lesson"></p></div>
<div class="step"><h2>5 · Test</h2><div class="bar"><button id="leak" title="Does a plain measure, not the rule, already sort the panels?">leak check</button><button id="stranger" title="Draw two fresh panels and sort them yourself">sort two strangers</button><button id="friend" title="A link that shows the panels without the rule">link for a friend</button></div><div id="test"></div></div>
<div class="step"><h2>6 · Keep</h2><div class="bar"><button id="keep">keep this draft</button><button id="export">export as JSON</button><button id="fresh">start afresh</button></div><div id="kept"></div>
<p class="quiet">Drafts stay in this browser. When reader accounts and review arrive, a kept draft will be the thing you submit.</p></div>
</div></div>`;
    const world = () => WORLDS[D.medium] || null;
    if (world() && !world().some(w => w.id === D.rule)) { D.rule = world()[0].id; if (D.mode !== 'own') D.mode = 'world'; }
    const ruleOf = () => (world() || []).find(w => w.id === D.rule) || null;

    function chosen() {
      $('#chosen').innerHTML = D.concepts.map(c => `<span class="chip on" data-drop="${esc(c)}" style="--fc:var(--f-${C.familyOf(c).id})" title="${esc(C.familyOf(c).name)}">${esc(C.human(c))}</span>`).join('') || '<span class="quiet">none yet</span>';
      const s = C.suggestTags(X.ix, D.left + ' ' + D.right + ' ' + D.note, D.concepts, 14);
      $('#sugg').innerHTML = s.map(t => `<span class="chip" data-add="${esc(t.concept)}" style="--fc:var(--f-${t.family})" title="${t.why === 'named' ? 'named in your words' : t.why === 'meant' ? 'meant by your words' : 'keeps company with your tags'}; ${X.ix.conceptCount.get(t.concept) || 0} problems">${esc(C.human(t.concept))}<small>${t.why === 'company' ? '+' : ''}</small></span>`).join('') || '<span class="quiet">Write a few words above.</span>';
      placement();
    }
    function placement() {
      const P = C.place(X.ix, D);
      const fr = C.frontierCounts(X.data.problems).find(f => f.id === D.medium || (D.medium === 'art' && f.id === 'art'));
      $('#place').innerHTML = `<p class="verdict">${esc(P.verdict)}${fr && fr.count === 0 ? '; and in a medium the encyclopedia has never used' : fr && fr.count < 30 ? `; in a medium with only ${fr.count} problems so far` : ''}.</p>
${P.families.length ? `<p>In the ${P.families.map(f => `<b style="color:var(--f-${f.id})">${esc(f.name)}</b>`).join(', ')} ${P.families.length > 1 ? 'families' : 'family'}.</p>` : ''}
${P.unknown.length ? `<p class="quiet">New concepts, not yet in the encyclopedia: ${P.unknown.map(esc).join(', ')}.</p>` : ''}
<div class="near">${P.near.map(({ p, s }) => `<a href="#bp/${p.id}" title="kinship ${s.toFixed(2)}">BP${p.id}: ${esc(p.left)}${p.right ? ' vs. ' + esc(p.right) : ''}</a>`).join('') || '<span class="quiet">No neighbours yet.</span>'}</div>
<div id="minisky">${X.skySvg(new Set(D.concepts))}</div>`;
    }

    function panelBar() {
      const w = world();
      $('#panelbar').innerHTML = (w ? `<select id="frule"><option value="">a world for this medium…</option>${w.map(x => `<option value="${x.id}"${D.rule === x.id ? ' selected' : ''}>${esc(x.left)} vs. ${esc(x.right)}</option>`).join('')}</select>
<button id="redraw" title="Draw again with fresh chance">redraw</button><button id="swap" title="Trade the sides">swap</button><button id="words" title="Take this world's rule and tags as the description">use its words</button>` : '') +
        `<button id="own" class="${D.mode === 'own' ? 'on' : ''}" title="Fill the twelve slots with your own pictures">bring your own</button>`;
      if (w) {
        $('#frule').onchange = e => { D.rule = e.target.value; D.mode = 'world'; save(); board(); panelBar(); };
        $('#redraw').onclick = () => { D.seed = (D.seed * 48271 + 11) % 2147483647; D.mode = 'world'; save(); board(); };
        $('#swap').onclick = () => { D.swap = !D.swap; save(); board(); };
        $('#words').onclick = () => { const r = ruleOf(); if (!r) return; D.left = D.swap ? r.right : r.left; D.right = D.swap ? r.left : r.right; D.left = D.left[0].toUpperCase() + D.left.slice(1); D.concepts = [...new Set(D.concepts.filter(c => !(D.fromWorld || []).includes(c)).concat(r.concepts))]; D.fromWorld = r.concepts; save(); $('#fl').value = D.left; $('#fr').value = D.right; chosen(); };
      }
      $('#own').onclick = () => { D.mode = D.mode === 'own' ? 'world' : 'own'; save(); board(); panelBar(); };
    }
    const own = [];
    function board() {
      stopAll();
      const b = $('#board'), r = ruleOf();
      b.innerHTML = `<div class="side" id="bl"></div><div class="divide"></div><div class="side" id="br"></div>`;
      $('#lesson').textContent = r && r.lesson ? r.lesson : '';
      for (let i = 0; i < 12; i++) {
        const slot = document.createElement('div'); slot.className = 'slot'; slot.dataset.i = i;
        (i < 6 ? $('#bl') : $('#br')).appendChild(slot);
        const L = (i < 6) !== D.swap;
        if (D.mode === 'world' && r) paint(slot, D.medium, r, D.seed, i, L);
        else if (D.mode === 'own') ownSlot(slot, i);
        else slot.innerHTML = `<span class="hint">${world() ? 'choose a world above' : 'bring your own'}</span>`;
      }
    }
    function ownSlot(slot, i) {
      slot.innerHTML = own[i] ? `<img alt="">` : `<span class="hint">${i < 6 ? 'left' : 'right'} ${i % 6 + 1}<br>drop or choose</span>`;
      if (own[i]) slot.querySelector('img').src = own[i];
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.title = 'Choose a picture';
      inp.onchange = () => { const f = inp.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { own[i] = fr.result; ownSlot(slot, i); }; fr.readAsDataURL(f); };
      slot.appendChild(inp);
    }

    $('#fm').onchange = e => { D.medium = e.target.value; D.rule = world() ? world()[0].id : ''; D.mode = world() ? 'world' : 'own'; save(); panelBar(); board(); placement(); };
    let t;
    const typed = () => { D.left = $('#fl').value; D.right = $('#fr').value; D.note = $('#fn').value; save(); clearTimeout(t); t = setTimeout(chosen, 250); };
    ['#fl', '#fr', '#fn'].forEach(s => { $(s).oninput = typed; });
    view.querySelector('.forge').addEventListener('click', e => {
      const a = e.target.closest('[data-add]'), d = e.target.closest('[data-drop]'), c = e.target.closest('#minisky [data-concept]');
      if (a) { D.concepts.push(a.dataset.add); save(); chosen(); }
      else if (d) { D.concepts = D.concepts.filter(x => x !== d.dataset.drop); save(); chosen(); }
      else if (c && !D.concepts.includes(c.dataset.concept)) { D.concepts.push(c.dataset.concept); save(); chosen(); }
    });
    $('#addtag').onclick = () => { const v = $('#newtag').value.trim().replace(/\s+/g, '_').toLowerCase(); if (v && !D.concepts.includes(v)) { D.concepts.push(v); save(); chosen(); } $('#newtag').value = ''; };
    $('#leak').onclick = () => {
      const slots = [...view.querySelectorAll('#board .slot')], f = slots.map(features);
      if (f.some(x => !x)) { $('#test').innerHTML = '<p class="quiet">Fill all twelve panels first.</p>'; return; }
      $('#test').innerHTML = X.leakTable(C.leakCheck(f.slice(0, 6), f.slice(6)), D.medium === 'audio' ? 'sound' : 'pixel') + (D.medium === 'animation' ? '<p class="quiet">For animation the check reads the first frame; motion itself is not yet measured.</p>' : '');
    };
    $('#stranger').onclick = () => {
      const r = ruleOf();
      if (!r || D.mode !== 'world') { $('#test').innerHTML = '<p class="quiet">Strangers come from a world; choose one in step 4.</p>'; return; }
      const sides = Math.random() < 0.5 ? [true, false] : [false, true];
      $('#test').innerHTML = `<p>Two new panels, drawn by the same rule. Where does each belong?</p><div class="trial board" id="tr"></div><p class="verdict" id="trv"></p>`;
      sides.forEach((L, k) => {
        const wrap = document.createElement('div'), slot = document.createElement('div'); slot.className = 'slot guess';
        paint(slot, D.medium, r, D.seed + 999 + Math.floor(Math.random() * 1e6), 12 + k, L !== D.swap);
        wrap.appendChild(slot);
        wrap.insertAdjacentHTML('beforeend', `<div class="bar"><button data-g="1">left</button><button data-g="0">right</button></div>`);
        wrap.querySelectorAll('[data-g]').forEach(btn => { btn.onclick = () => { wrap.querySelectorAll('button').forEach(x => { x.disabled = true; }); const ok = (btn.dataset.g === '1') === L; btn.classList.add(ok ? 'on' : 'no'); btn.textContent += ok ? ' ✓' : ' ✗'; }; });
        $('#tr').appendChild(wrap);
      });
    };
    $('#friend').onclick = () => {
      const r = ruleOf();
      if (!r || D.mode !== 'world') { $('#test').innerHTML = '<p class="quiet">A friend\u2019s link carries a world and a seed; choose a world in step 4. (Your own pictures would need an upload, which waits for accounts.)</p>'; return; }
      const url = location.href.split('#')[0] + '#forge/t.' + encode({ m: D.medium, r: r.id, s: D.seed, w: D.swap ? 1 : 0, l: D.left, rt: D.right });
      $('#test').innerHTML = `<p>Send this; it shows the twelve panels and two strangers, and keeps the rule veiled until asked:</p><p><input style="width:100%" readonly value="${esc(url)}" onclick="this.select()"></p>`;
    };
    const keptList = () => { const k = X.store.get('drafts', []); $('#kept').innerHTML = k.length ? k.map((d, i) => `<p><b>${esc(d.left)}</b> vs. <b>${esc(d.right)}</b> <span class="quiet">· ${esc(d.medium)} · ${esc(d.when)}</span> <a href="#" data-load="${i}">open</a></p>`).join('') : ''; };
    const snapshot = () => ({ ...D, near: C.place(X.ix, D).near.map(x => x.p.id), when: new Date().toISOString().slice(0, 10) });
    $('#keep').onclick = () => { const k = X.store.get('drafts', []); k.unshift(snapshot()); X.store.set('drafts', k.slice(0, 40)); keptList(); };
    $('#export').onclick = () => X.download('bongard-draft.json', { ...snapshot(), format: 'Bongard Atlas draft 1', source: 'https://longestnow.org/o/bongard/atlas/' });
    $('#fresh').onclick = () => { X.store.set('draft', {}); render(view, { ...X, medium: '' }); };
    $('#kept').onclick = e => { const l = e.target.closest('[data-load]'); if (!l) return; e.preventDefault(); X.store.set('draft', X.store.get('drafts', [])[+l.dataset.load]); render(view, { ...X, medium: '' }); };
    keptList(); chosen(); panelBar(); board();
  }

  // The friend's view: panels and strangers, the rule behind a veil.
  function friend(view, X, o) {
    const rule = (WORLDS[o.m] || []).find(w => w.id === o.r);
    if (!rule) { view.innerHTML = '<p>This link names a world the Forge no longer has.</p>'; return; }
    view.innerHTML = `<p class="lead">A friend has made a Bongard problem. Six panels on the left share something the six on the right do not. Find it, then sort the two strangers.</p>
<div class="board" id="board"><div class="side" id="bl"></div><div class="divide"></div><div class="side" id="br"></div></div>
<div class="trial board" id="tr"></div><p class="bar" style="justify-content:center"><button id="veil">show the rule</button> <a href="#forge">make one of your own</a></p><p class="verdict" id="rule" hidden style="text-align:center"></p>`;
    for (let i = 0; i < 12; i++) { const s = document.createElement('div'); s.className = 'slot'; (i < 6 ? $('#bl') : $('#br')).appendChild(s); paint(s, o.m, rule, o.s, i, (i < 6) !== !!o.w); }
    [true, false].sort(() => Math.random() - 0.5).forEach((L, k) => {
      const wrap = document.createElement('div'), slot = document.createElement('div'); slot.className = 'slot guess';
      paint(slot, o.m, rule, o.s + 4242, 12 + k, L !== !!o.w); wrap.appendChild(slot);
      wrap.insertAdjacentHTML('beforeend', `<div class="bar"><button data-g="1">left</button><button data-g="0">right</button></div>`);
      wrap.querySelectorAll('[data-g]').forEach(btn => { btn.onclick = () => { wrap.querySelectorAll('button').forEach(x => { x.disabled = true; }); const ok = (btn.dataset.g === '1') === L; btn.textContent += ok ? ' ✓' : ' ✗'; }; });
      $('#tr').appendChild(wrap);
    });
    $('#veil').onclick = () => { const r = $('#rule'); r.hidden = false; r.innerHTML = `<span class="l">${esc(o.l || rule.left)}</span> vs. <span class="r">${esc(o.rt || rule.right)}</span>`; };
  }

  window.AtlasForge = { render, WORLDS, MEDIA, rng };
})();
