// Drawing disks, keys, chips and the black car under them. Everything is drawn by hand on canvas: no pictures to load.
(function (g) {
  'use strict';
  const D = g.DSK, INK = D.INK;
  const paints = {};   // painted disks from the booth: id -> Image
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const oval = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); };
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };

  // The outline of a disk, and the holes through it (used by the spray booth, where paint passes through them).
  function diskShape(c, t, x, y, w, h) {
    if (t === 'd35') { const k = w * .1; poly(c, [[x, y], [x + w - k, y], [x + w, y + k], [x + w, y + h], [x, y + h]]); }
    else rr(c, x, y, w, h, Math.min(w, h) * .04);
  }
  function diskHoles(t, x, y, w, h) {
    if (t === 'd35') return [];
    const cx = x + w / 2;
    return t === 'd8'
      ? [[cx, y + h * .45, w * .13, h * .13], [cx, y + h * .77, w * .045, h * .14], [cx + w * .22, y + h * .45, w * .025, h * .025]]
      : [[cx, y + h * .42, w * .15, h * .15], [cx, y + h * .77, w * .05, h * .13], [cx + w * .24, y + h * .42, w * .028, h * .028]];
  }

  function inkFill(c, colour, x, y, w, h) {
    if (!colour.includes('|')) return INK[colour] || (colour[0] === '#' ? colour : '#222');
    const [a, b] = colour.split('|'), gr = c.createLinearGradient(x, y, x + w * .35, y + h);
    gr.addColorStop(.15, INK[a]); gr.addColorStop(.75, INK[b]);
    return gr;
  }
  function drawDisk(c, t, x, y, w, h, colour, seed, missing) {
    const image = !missing && colour && colour.startsWith('p:') && paints[colour.slice(2)];
    const fill = missing ? '#0c0c0e' : inkFill(c, colour || '#222', x, y, w, h);
    c.save();
    diskShape(c, t, x, y, w, h); c.fillStyle = fill; c.fill(); c.clip();
    if (image) c.drawImage(image, x, y, w, h);
    else if (!missing) {                     // spray paint is never quite even
      const r = rnd(seed * 97 + 11);
      for (let i = 0; i < 5; i++) {
        const px = x + r() * w, py = y + r() * h, rad = (.2 + r() * .4) * w;
        const gr = c.createRadialGradient(px, py, 0, px, py, rad), light = colour === 'silver' || r() > .5;
        gr.addColorStop(0, light ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr; c.fillRect(x, y, w, h);
      }
    }
    // a painted picture of the same kind of disk brings its own holes, slider and maker's name
    if (image && image.dskType === t) { /* nothing to add */ }
    else if (t === 'd35') {
      D.slider(c, x, y, w, h, null, missing);
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = w * .015; c.strokeRect(x + w * .14, y + h * .42, w * .72, h * .55);
    } else {
      diskHoles(t, x, y, w, h).forEach(([cx, cy, rx, ry], i) => {
        oval(c, cx, cy, rx, ry); c.fillStyle = '#141316'; c.fill();
        if (!i) { c.lineWidth = w * .035; c.strokeStyle = missing ? '#2b2b30' : '#a9a58f'; c.stroke(); oval(c, cx, cy, rx * .55, ry * .55); c.strokeStyle = 'rgba(255,255,255,.12)'; c.stroke(); }
      });
      c.fillStyle = 'rgba(0,0,0,.4)'; [-1, 1].forEach(s => c.fillRect(x + w / 2 + s * w * .14 - w * .02, y + h * .93, w * .04, h * .07));
    }
    c.restore();
    diskShape(c, t, x, y, w, h); c.strokeStyle = colour === 'black' || missing ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.45)'; c.lineWidth = Math.max(1, w * .02); c.stroke();
  }

  const CAPS = { black: ['#151517', '#2e2e33', '#9a9aa2'], white: ['#b4b2a8', '#f0eee4', '#54524a'] };
  const LEGEND = { shift: '⇧ shift', enter: '↵ enter', space: '' };
  function drawKey(c, p, n) {
    const [base, top, ink] = CAPS[p.c] || CAPS.black, { w, h } = p;
    c.save(); c.translate(p.x + w / 2, p.y + h / 2); c.rotate(p.r || 0);
    rr(c, -w / 2, -h / 2, w, h, h * .16); c.fillStyle = p.m ? '#0c0c0e' : base; c.fill();
    rr(c, -w / 2 + h * .13, -h * .42, w - h * .26, h * .72, h * .12); c.fillStyle = p.m ? '#17171a' : top; c.fill();
    c.fillStyle = p.m ? '#ffd84a' : ink; c.font = `bold ${h * (p.m ? .75 : .5)}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!p.m && p.kind && p.kind !== 'cap') c.font = `bold ${h * .34}px ui-monospace, monospace`;
    c.fillText(p.m ? '?' : p.kind in LEGEND ? LEGEND[p.kind] : 'QWERTYUIOPASDFGHJKLZXCVBNM1234567890'[n % 36], 0, -h * .04, w * .8);
    c.restore();
  }

  function drawChip(c, p) {
    const { w, h } = p;
    c.save(); c.translate(p.x + w / 2, p.y + h / 2); c.rotate(p.r || 0);
    if (p.m) {                               // the shiny gold Pentium that stands in for a lost one
      const gr = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      ['#8a6614', '#ffe98a', '#c99a2e', '#fff6c4', '#9a741c'].forEach((col, i) => gr.addColorStop(i / 4, col));
      c.fillStyle = gr; c.fillRect(-w / 2, -h / 2, w, h);
      c.strokeStyle = '#5c430a'; c.lineWidth = w * .05; c.strokeRect(-w * .36, -h * .36, w * .72, h * .72);
      c.fillStyle = '#4a3505'; c.font = `italic bold ${w * .19}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('pentium', 0, 0);
    } else {
      const look = { gold: ['#565660', '#d6ae3e'], silver: ['#70767c', '#d9dde0'], grey: ['#3b3d46', '#6b6f7c'], green: ['#23432f', '#b9c04a'] }[p.c] || ['#444', '#bbb'];
      c.fillStyle = look[0]; c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = look[1]; c.fillRect(-w * .31, -h * .31, w * .62, h * .62);
      if (p.label) {                         // a chip like the rest, its maker's name cleanly printed
        c.fillStyle = '#f4f4f0'; c.fillRect(-w * .42, -h * .2, w * .84, h * .4);
        c.fillStyle = '#111'; c.font = `bold ${h * .32}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.label, 0, h * .01, w * .8);
        c.restore(); return;
      }
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-w * .14, -h * .1, w * .28, h * .08); c.fillRect(-w * .1, h * .08, w * .2, h * .06);
    }
    c.restore();
  }

  function trace(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
  // the little grey cat that read barcodes, lying on the dash; drawn head downward
  function drawCueCat(c, p) {
    c.save(); c.translate(p.x, p.y); c.scale(p.w / 120, p.h / 220);
    c.strokeStyle = '#e9e6d6'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(60, 28); c.quadraticCurveTo(62, 8, 48, 4); c.stroke();
    c.beginPath(); c.moveTo(60, 22); c.bezierCurveTo(104, 24, 100, 70, 96, 112); c.bezierCurveTo(90, 140, 106, 160, 100, 200); c.quadraticCurveTo(60, 224, 20, 200);
    c.bezierCurveTo(14, 160, 30, 140, 24, 112); c.bezierCurveTo(20, 70, 16, 24, 60, 22); c.closePath();
    const gr = c.createLinearGradient(20, 0, 100, 0); gr.addColorStop(0, '#cfcbb8'); gr.addColorStop(.55, '#f4f1e2'); gr.addColorStop(1, '#d8d2b6'); c.fillStyle = gr; c.fill();
    c.fillStyle = '#d9d5c1'; [[34, 176, 30, 156, 50, 170], [86, 176, 90, 156, 70, 170]].forEach(([a, b, d, e, f, g]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, g); c.fill(); });
    c.fillStyle = '#1b1b1d'; c.fillRect(46, 202, 28, 12);
    c.translate(60, 46); c.rotate(Math.PI); c.fillStyle = '#c4414f'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(':C', 0, 0);
    c.restore();
  }
  function drawPiece(c, p, n, colour) {
    if (p.t === 'key') return drawKey(c, p, n);
    if (p.t === 'chip') return drawChip(c, p);
    if (p.t === 'cuecat') return drawCueCat(c, p);
    c.save();
    if (p.poly) { trace(c, p.poly); c.clip(); }
    if (p.r) { c.translate(p.x + p.w / 2, p.y + p.h / 2); c.rotate(p.r); c.translate(-p.x - p.w / 2, -p.y - p.h / 2); }
    drawDisk(c, p.t, p.x, p.y, p.w, p.h, colour || p.c, n + 1, p.m && !colour);
    c.restore();
    if (p.poly) { trace(c, p.poly); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .8; c.stroke(); }
  }

  // ---- the car itself ----
  const BODY = '#131316';
  function glass(c, pts) {
    poly(c, pts);
    const gr = c.createLinearGradient(0, pts[0][1], 80, pts[2][1]);
    gr.addColorStop(0, '#9fb6c4'); gr.addColorStop(.45, '#4a6070'); gr.addColorStop(1, '#2a3842');
    c.fillStyle = gr; c.fill();
  }
  function light(c, x, y, w, h) {
    rr(c, x, y, w, h, h * .3); c.fillStyle = '#b4151c'; c.fill();
    c.fillStyle = '#e2781a'; c.fillRect(x + w * .05, y + h * .58, w * .5, h * .2);
    c.fillStyle = '#d7d9da'; c.fillRect(x + w * .55, y + h * .6, w * .4, h * .3);
  }
  // a headlamp, 350 x 230 with its outer end at the left: tall and round there, drawn down to a low tip by the grille
  const LAMP = [[0, 178], [0, 122], [11, 74], [35, 30], [66, 4], [118, 0], [197, 13], [263, 48], [306, 100], [337, 156], [350, 195], [346, 221], [320, 230], [241, 228], [131, 213], [44, 191], [9, 178]];
  function lampPath(c) {                     // the corners rounded off
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = LAMP.length;
    c.beginPath(); c.moveTo(...mid(LAMP[n - 1], LAMP[0]));
    LAMP.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, LAMP[(i + 1) % n])));
    c.closePath();
  }
  function headlamp(c) {
    c.save();
    lampPath(c); const gr = c.createLinearGradient(0, 0, 60, 230); gr.addColorStop(0, '#eef2f1'); gr.addColorStop(1, '#aeb9bb'); c.fillStyle = gr; c.fill(); c.clip();
    // the deep bowl of the reflector, towards the grille
    const bowl = c.createRadialGradient(225, 135, 8, 225, 135, 100);
    bowl.addColorStop(0, '#fbfaf0'); bowl.addColorStop(.6, '#c4ced0'); bowl.addColorStop(1, 'rgba(170,184,188,0)');
    c.fillStyle = bowl; c.fillRect(100, 20, 250, 210);
    oval(c, 238, 138, 30, 30); c.fillStyle = '#8d999c'; c.fill(); oval(c, 232, 130, 12, 12); c.fillStyle = '#f4f6f2'; c.fill();
    // the indicator at the outer end: fluted glass over an amber band
    c.beginPath(); c.moveTo(8, 178); c.bezierCurveTo(4, 60, 40, 20, 78, 22); c.bezierCurveTo(108, 26, 124, 100, 128, 196); c.closePath();
    c.save(); c.clip(); c.fillStyle = '#e8b27a'; c.fillRect(0, 0, 140, 230);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (let x = 8; x < 130; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 200); c.stroke(); }
    c.fillStyle = '#e07c14'; c.beginPath(); c.moveTo(0, 138); c.quadraticCurveTo(60, 170, 140, 170); c.lineTo(140, 230); c.lineTo(0, 230); c.fill();
    c.restore();
    c.restore();
    lampPath(c); c.strokeStyle = '#1b1b1e'; c.lineWidth = 7; c.stroke();
  }
  function plate(c, x, y, w, h) {
    rr(c, x, y, w, h, 10); c.fillStyle = '#f1f1ec'; c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#1c4fa0'; c.font = `italic bold ${h * .17}px Georgia, serif`; c.fillText('Massachusetts', x + w / 2, y + h * .14);
    c.fillStyle = '#a5202a'; c.font = `bold ${h * .48}px "Arial Narrow", Arial, sans-serif`; c.fillText('DSKDRV', x + w / 2, y + h * .52, w * .9);
    c.fillStyle = '#1c4fa0'; c.font = `italic ${h * .12}px Georgia, serif`; c.fillText('The Spirit of America', x + w / 2, y + h * .87);
  }

  const flip = (pts, mirrored) => mirrored ? D.mirrorPoly(pts, D.VIEWS.L.w) : pts;
  function round(c, pts) {                     // an outline with its corners eased
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath(); c.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % pts.length])));
    c.closePath();
  }
  function side(c, mirrored, solid) {
    const at = (X, Z) => { const q = D.VIEWS[mirrored ? 'R' : 'L'].to(X, 0, Z); return q; };
    if (solid) { c.fillStyle = BODY; c.fillRect(0, 0, D.VIEWS.L.w, D.VIEWS.L.h); } else { poly(c, flip(D.outline, mirrored)); c.fillStyle = BODY; c.fill(); }
    D.windows.forEach(w => glass(c, flip(w, mirrored)));
    if (!solid) { poly(c, flip(D.lights.head, mirrored)); c.fillStyle = '#cfd6d4'; c.fill(); }
    if (solid) { D.wheels.forEach(w => { const [wx, wy] = at(w.x, w.z); oval(c, wx, wy, (D.model.arch - 4) * D.S, (D.model.arch - 4) * D.S); c.fillStyle = '#050506'; c.fill(); }); return; }
    round(c, flip(D.lights.tail, mirrored)); c.fillStyle = '#b4151c'; c.fill();
    c.save(); c.clip(); poly(c, flip(D.lights.amber, mirrored)); c.fillStyle = '#e2781a'; c.fill(); c.restore();
    D.wheels.forEach(w => { const [wx, wy] = at(w.x, w.z); oval(c, wx, wy, (D.model.arch - 4) * D.S, (D.model.arch - 4) * D.S); c.fillStyle = '#050506'; c.fill(); });
  }
  function lines(c, id) {                     // where the body opens
    (D.seams[id] || []).forEach(l => {
      c.beginPath(); l.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.lineJoin = 'round'; c.strokeStyle = '#3b3b42'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#000'; c.lineWidth = 3; c.stroke();
    });
  }
  function sideTrim(c, mirrored, round) {            // rub strip, handles and mirror sit on top
    const box = ([X0, Z0, X1, Z1], col, r) => {
      const v = D.VIEWS[mirrored ? 'R' : 'L'], a = v.to(X0, 0, Z1), b = v.to(X1, 0, Z0);
      rr(c, Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), b[1] - a[1], r); c.fillStyle = col; c.fill();
    };
    const M = D.model;
    box(M.rubStrip, '#0d0d0f', 4);
    M.handles.forEach(q => box(q, '#0b0b0d', 7));
    if (round) return;                          // in the round the mirror is a solid of its own
    const pts = M.mirror.map(([X, Z]) => D.VIEWS[mirrored ? 'R' : 'L'].to(X, 0, Z)), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath(); c.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % pts.length])));
    c.closePath(); c.fillStyle = '#1b1c20'; c.fill(); c.strokeStyle = '#4a4c55'; c.lineWidth = 1.2; c.stroke();
  }

  const UNDER = {
    hood(c, p) { c.fillStyle = BODY; trace(c, D.VIEWS.hood && D.model.hoodLid.map(([y, x]) => D.VIEWS.hood.to(x, y, 0))); c.fill(); c.strokeStyle = '#2a2a30'; c.lineWidth = 3; c.stroke(); },
    roof(c, p) { rr(c, 0, 0, p.w, p.h, 30); c.fillStyle = BODY; c.fill(); const a = D.antenna, q = D.VIEWS.roof.to(a.x, a.y, 0); oval(c, q[0], q[1], 7, 15); c.fillStyle = '#2b2b31'; c.fill(); c.strokeStyle = '#8a8a90'; c.lineWidth = 1; c.stroke(); },
    trunktop(c, p) { rr(c, 0, 0, p.w, p.h, 12); c.fillStyle = BODY; c.fill(); },
    trunkback(c, p, solid) {
      c.fillStyle = BODY; c.fillRect(0, 0, p.w, p.h);
      const at = (x0, y0, x1, y1) => [(850 + (x0 - 505) * 1.6) * D.S, (y0 - 642) * 1.48 * D.S, (x1 - x0) * 1.6 * D.S, (y1 - y0) * 1.48 * D.S];
      if (!solid) D.model.tail.lamps.forEach(q => light(c, ...at(...q))); plate(c, ...at(...D.model.tail.plate));
    },
    rbumper(c, p) { c.fillStyle = BODY; c.fillRect(0, 0, p.w, p.h); },
    fbumper(c, p, solid) {
      c.fillStyle = BODY; c.fillRect(0, 0, p.w, p.h);
      c.save(); c.scale(D.S, D.S);
      const m = 1070;
      c.translate(0, 90);
      rr(c, m - 370, 22, 740, 112, 45); c.fillStyle = '#08080a'; c.fill(); c.strokeStyle = '#c9ccd0'; c.lineWidth = 14; c.stroke();
      c.strokeStyle = '#33343a'; c.lineWidth = 10; [50, 78, 106].forEach(y => { c.beginPath(); c.moveTo(m - 340, y); c.lineTo(m + 340, y); c.stroke(); });
      if (!solid) [1, -1].forEach(s => { c.save(); c.translate(m - s * 730, -84); c.scale(s, 1); headlamp(c); c.restore(); });
      // either side of the plate, under the disks, the dark grey slats of the air intake
      const [from, width, top, foot] = D.model.nose.sideGrille;
      [m - from - width + 4, m + from - 4].forEach(x => {
        c.fillStyle = '#2c2d33'; c.fillRect(x, top - 206, width, foot - top + 90);
        c.fillStyle = '#494b53'; for (let y = top - 190; y < top - 130 + foot - top; y += 30) c.fillRect(x, y, width, 9);
      });
      plate(c, m - 152, 242, 304, 156);
      c.restore();
    },
    hubcaps(c) {
      for (let w = 0; w < 4; w++) {
        const x = 100 + w * 200;
        oval(c, x, 100, 98, 98); c.fillStyle = '#17171a'; c.fill();
        oval(c, x, 100, 68, 68); c.fillStyle = '#1d2c9a'; c.fill();
        c.strokeStyle = '#3346c4'; c.lineWidth = 16;
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(x, 100); c.lineTo(x + Math.sin(a) * 61, 100 - Math.cos(a) * 61); c.stroke(); }
        oval(c, x, 100, 26, 26); c.fillStyle = '#26379f'; c.fill();
        c.fillStyle = '#9aa0b8'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .6; oval(c, x + Math.sin(a) * 15, 100 - Math.cos(a) * 15, 4, 4); c.fill(); }
      }
    },
    cuecat() {}
  };
  function pane(c, pts) {                     // see-through glass, for the windscreen
    poly(c, pts);
    const gr = c.createLinearGradient(0, pts[0][1], 120, pts[2][1]);
    gr.addColorStop(0, 'rgba(190,215,230,.5)'); gr.addColorStop(.5, 'rgba(100,130,150,.4)'); gr.addColorStop(1, 'rgba(60,80,95,.45)');
    c.fillStyle = gr; c.fill();
  }

  // Draw one panel. design: {colours: {pieceIndex: colour}, bare: true to leave off everything not named in colours}
  function drawPanel(c, id, design) {
    const p = D.panels[id], colours = (design && design.colours) || {};
    const isSide = id === 'L' || id === 'R', isWin = id === 'Lwindows' || id === 'Rwindows';
    const mirrored = id === 'R' || id === 'Rwindows';
    if (isSide || isWin) side(c, mirrored, design && design.skin);
    else if (id === 'windscreen') { c.fillStyle = BODY; c.fillRect(0, 0, p.w, p.h); c.save(); c.globalCompositeOperation = 'destination-out'; poly(c, p.glass); c.fill(); c.restore(); pane(c, p.glass); }
    else if (p.glass) { c.fillStyle = BODY; c.fillRect(0, 0, p.w, p.h); glass(c, p.glass); }
    else UNDER[id](c, p, design && design.skin);
    const blocks = (design && design.blocks) || [], under = new Set(blocks.flatMap(b => b.n));
    p.pieces.forEach((pc, n) => {
      if (under.has(n)) return;
      if (pc.in && design && design.skin) return;
      if (design && design.bare && !(n in colours) && !pc.in && pc.t !== 'cuecat') return;
      drawPiece(c, pc, n, colours[n]);
    });
    blocks.forEach(b => D.quarters(b).forEach((q, k) => drawPiece(c, q, b.n[0] + k, q.c)));
    lines(c, id);
    if (id === 'windscreen' && !(design && design.skin)) D.model.wipers.forEach(w => {      // in the round they are solids
      const [a, b] = w.map(([y, x]) => D.VIEWS.windscreen.to(x, y, 0));
      c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineCap = 'round'; c.strokeStyle = '#08080a'; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#46474f'; c.lineWidth = 2; c.stroke();
      oval(c, ...a, 7, 7); c.fillStyle = '#141418'; c.fill();
    });
    if (isSide || isWin) {
      sideTrim(c, mirrored, design && design.skin);
      D.wheels.forEach(w => { const [x, y] = D.VIEWS[mirrored ? 'R' : 'L'].to(w.x, 0, w.z); oval(c, x, y, (D.model.arch - 8) * D.S, (D.model.arch - 8) * D.S); c.fillStyle = '#050506'; c.fill(); });
    }
  }

  function canvasFor(id, design, scale) {
    const p = D.panels[id], cv = document.createElement('canvas');
    cv.width = Math.round(p.w * (scale || 1)); cv.height = Math.round(p.h * (scale || 1));
    const c = cv.getContext('2d'); c.scale(scale || 1, scale || 1);
    drawPanel(c, id, design);
    return cv;
  }

  // the car laid flat: every numbered panel, or one alone, on a canvas in the flat car's own units
  function drawNet(scale, only) {
    const [x0, y0, x1, y1] = only ? only.box : [0, 0, ...D.NET], pad = only ? 6 : 0;
    const cv = document.createElement('canvas'); cv.width = Math.round((x1 - x0 + 2 * pad) * scale); cv.height = Math.round((y1 - y0 + 2 * pad) * scale);
    const c = cv.getContext('2d'), sources = {};
    c.scale(scale, scale); c.translate(pad - x0, pad - y0);
    (only ? [only] : D.flat).forEach(f => f.parts.forEach(q => {
      const src = sources[q.src] || (sources[q.src] = canvasFor(q.src, null, scale));
      c.save(); c.transform(...q.to); trace(c, q.clip); c.clip(); c.drawImage(src, 0, 0, D.panels[q.src].w, D.panels[q.src].h); c.restore();
    }));
    if (!only) D.flat.forEach(f => {
      const [a, b, d] = f.box, out = f.name.startsWith('Right') ? d - 12 : a + 12;
      const x = /side|door|Right|Left/.test(f.name) ? out : f.n === 15 ? a + 12 : a - 4, y = b + 12;
      oval(c, x, y, 11, 11); c.fillStyle = '#ffd84a'; c.fill(); c.fillStyle = '#111'; c.font = 'bold 13px ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.n, x, y + .5);
    });
    return cv;
  }

  const within = (pts, x, y) => pts.reduce((hit, a, i) => { const b = pts[(i + 1) % pts.length]; return (a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) ? !hit : hit; }, false);
  function pieceAt(id, x, y) {
    const ps = D.panels[id].pieces;
    for (let n = ps.length - 1; n >= 0; n--) {
      const p = ps[n], pad = p.t[0] === 'd' ? 0 : 1.5;
      if (p.t === 'key') {
        const dx = x - p.x - p.w / 2, dy = y - p.y - p.h / 2, co = Math.cos(p.r || 0), si = Math.sin(p.r || 0);
        if (Math.abs(dx * co + dy * si) <= p.w / 2 + pad && Math.abs(dy * co - dx * si) <= p.h / 2 + pad) return n;
        continue;
      }
      if (p.poly ? within(p.poly, x, y) : x >= p.x - pad && x <= p.x + p.w + pad && y >= p.y - pad && y <= p.y + p.h + pad) return n;
    }
    return -1;
  }
  const NAMES = { d5: '5¼″ disk', d35: '3½″ disk', d8: '8″ disk', key: 'keyboard key', chip: 'processor chip' };
  function describe(id, n, colour) {
    const p = D.panels[id].pieces[n];
    if (p.t === 'cuecat') return 'You found the :CueCat, a barcode reader from the year 2000, asleep';
    const col = colour ? (colour.startsWith('p:') ? 'your own paint' : colour.replace('|', ' to ')) : p.c.replace('|', ' to ');
    if (p.label) return `${p.label} processor chip`;
    if (p.t === 'key' && !p.m) return `${p.c[0].toUpperCase() + p.c.slice(1)} ${p.kind === 'cap' ? 'keyboard key' : p.kind === 'space' ? 'space bar' : p.kind + ' key'}`;
    const where = p.in ? ', inside the windscreen' : p.poly ? ', cut to fit' : '';
    if (p.m) return p.t === 'chip' ? 'A lost processor: a shiny gold Pentium holds its place' : p.t === 'key' ? 'A lost key, marked ?' : 'A lost disk, filled with plain black';
    return `${col[0].toUpperCase() + col.slice(1)} ${NAMES[p.t]}${where}`;
  }

  // Look closely at one piece, alone: a cut disk shows only what is left of it.
  function zoom(canvas, id, n, design) {
    const p = D.panels[id].pieces[n], c = canvas.getContext('2d');
    const pts = p.poly || [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]];
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    // one scale for every disk, by its full size, so that a sliver looks like a sliver
    const s = canvas.width / (Math.max(p.w, p.h) * 1.15);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(s, 0, 0, s, canvas.width / 2 - (x0 + w / 2) * s, canvas.height / 2 - (y0 + h / 2) * s);
    drawPiece(c, p, n, design && design.colours[n]);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  Object.assign(g.DSK, { within, drawPiece, paints, diskShape, diskHoles, drawDisk, drawPanel, drawNet, canvasFor, pieceAt, describe, zoom });
  g.DSK.lampArt = () => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const c = cv.getContext('2d'), glassy = c.createLinearGradient(0, 0, 0, 256);
    glassy.addColorStop(0, '#eef2f1'); glassy.addColorStop(1, '#aeb9bb'); c.fillStyle = glassy; c.fillRect(0, 0, 512, 256);
    const bowl = c.createRadialGradient(320, 132, 10, 320, 132, 150);
    bowl.addColorStop(0, '#fbfaf0'); bowl.addColorStop(.6, '#c4ced0'); bowl.addColorStop(1, 'rgba(170,184,188,0)'); c.fillStyle = bowl; c.fillRect(150, 0, 340, 256);
    oval(c, 325, 134, 52, 52); c.fillStyle = '#7f8c90'; c.fill(); oval(c, 325, 134, 30, 30); c.fillStyle = '#343c40'; c.fill(); oval(c, 310, 116, 15, 15); c.fillStyle = '#ffffff'; c.fill();
    c.fillStyle = '#e8b27a'; c.fillRect(0, 0, 120, 256); c.fillStyle = '#e07c14'; c.fillRect(0, 160, 130, 96);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; for (let x = 8; x < 120; x += 13) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 175); c.stroke(); }
    return cv;
  };
  // the line of processors alone, for the dashboard in the round
  g.DSK.dashArt = () => {
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 55;
    const c = cv.getContext('2d'), line = g.DSK.panels.windscreen.pieces.filter(p => p.in);
    line.forEach((p, i) => drawChip(c, Object.assign({}, p, { x: (i + .5) * 1280 / line.length - 25, y: 2, w: 50, h: 50 })));
    return cv;
  };
})(this);
