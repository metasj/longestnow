// DSKDRV: where every disk, key and chip sits, on a model of a 1998 Civic sedan.
// The car is measured in millimetres: X from nose to tail, Y out to the car's left, Z up from the road.
// Each panel is a flat view of one face; its units are millimetres x 0.3. A piece is {t,x,y,w,h,c,m,r,poly}:
//   t = d5 | d35 | d8 (disks), key, chip, cuecat;  c = colour ('a|b' fades);  m = fallen off;  r = turn in radians;
//   poly = the outline left after the disk was cut to fit.
// The body is traced from the flat photograph of the left side (wheelbase 2620 fixes the scale); disks are read off photographs.
// The bumpers are unrolled: their panels run from one side of the car, round the end, to the other.
(function (g) {
  'use strict';
  const S = .3;
  const INK = {
    black: '#1d1c1f', white: '#e6e6e2', silver: '#c3c8cd', steel: '#8793a8', grey: '#8f9296', ice: '#cdd9ee',
    red: '#e2372f', pink: '#b26c7c', salmon: '#c67a62', orange: '#f0861f', rust: '#a5654a', tan: '#bd9276', taupe: '#8d8288', sand: '#b7a98a',
    mauve: '#8b4d58', maroon: '#7c3546', plum: '#652b45', purple: '#7a4a74', violet: '#32215a', bronze: '#94744f',
    yellow: '#f6c928', lime: '#68c23f', green: '#1d6842', blue: '#1746c4', navy: '#3e6cae', azure: '#14a7e4', sky: '#9bc0e3'
  };
  const K = { r: 'red', k: 'black', w: 'white', g: 'green', G: 'lime', b: 'navy', B: 'sky', s: 'silver' };
  const P = (t, x, y, w, h, c, more) => Object.assign({ t, x, y, w, h, c }, more);

  // ---- the shape of the car ----
  const lerp = (chain, x) => {
    if (x <= chain[0][0]) return chain[0][1];
    for (let i = 1; i < chain.length; i++) if (x <= chain[i][0]) { const a = chain[i - 1], b = chain[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return chain[chain.length - 1][1];
  };
  const M = g.DSK_MODEL || require('./model.js');
  const CAR = M.car, wheels = M.wheels, ARCH = M.arch;
  // a point of the levelled side photograph, in mm: the nose end is foreshortened there, so it is stretched back out
  const PX = px => px < 196 ? 790 + (px - 196) * 4.2 : px < 997 ? 790 + (px - 196) * 3.27 : 3410 + (px - 997) * 3.16;
  const PZ = py => (634 - py) * 3.15;
  const mm = pts => pts.map(([x, y]) => [PX(x), PZ(y)]);
  const chain = c => x => lerp(c, x);
  const topZ = chain(M.topZ), beltZ = chain(M.beltZ), roofEdge = chain(M.roofEdge), halfW = chain(M.halfW), edgeW = chain(M.edgeW);
  // the roof edge: meets the belt at either end of the cabin
  const edgeZ = x => x <= CAR.cabin[0] || x >= CAR.cabin[1] ? beltZ(x) : Math.max(beltZ(x), roofEdge(x));
  const sill = CAR.sill, E = M.ends;
  const lowZ = x => wheels.reduce((z, w) => { const d = x - w.x; return Math.abs(d) < ARCH ? Math.max(z, w.z + Math.sqrt(ARCH * ARCH - d * d)) : z; },
    x < E.noseTo ? E.noseLow : x > E.lampFrom ? E.lampLow : x > E.tailFrom ? E.tailLow : sill);
  const bumpers = M.bumpers;

  const inside2 = (pts, x, y) => pts.reduce((hit, a, i) => { const b = pts[(i + 1) % pts.length]; return (a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) ? !hit : hit; }, false);
  // ---- cutting a disk to the piece of body it sits on (Sutherland-Hodgman against the disk's square) ----
  function cut(poly, x0, y0, x1, y1) {
    let out = poly;
    [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].forEach(([k, v, s]) => {
      const inp = out; out = [];
      inp.forEach((a, i) => {
        const b = inp[(i + 1) % inp.length], ia = (a[k] - v) * s >= 0, ib = (b[k] - v) * s >= 0;
        if (ia) out.push(a);
        if (ia !== ib) { const t = (v - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      });
    });
    return out;
  }
  const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  // fit one disk (panel units) into the regions it overlaps: one piece for each, slivers thrown away
  function fit(t, x, y, w, h, c, regions, more) {
    const out = [];
    regions.forEach(reg => {
      const poly = cut(reg, x, y, x + w, y + h);
      if (poly.length < 3 || area(poly) < w * h * .09) return;
      out.push(P(t, x, y, w, h, c, Object.assign({}, more, area(poly) < w * h * .97 ? { poly } : null)));
    });
    return out;
  }

  // ---- 8″ disks: only ever four at once, edge to edge, in the place of 3 x 3 normal floppies ----
  // A block is {n: [the nine pieces under it], x, y, s: its side, c: [four colours], r}.
  const quarters = b => b.c.map((c, k) => P('d8', b.x + (k % 2) * b.s / 2, b.y + (k >> 1) * b.s / 2, b.s / 2, b.s / 2, c, b.r ? { r: b.r[k] } : null));
  // the whole 3 x 3 of uncut 5¼″ disks that holds piece n, the one with n nearest its middle; null where there is none
  function blockAt(pieces, n, taken) {
    const at = pieces[n];
    if (!at || at.t !== 'd5' || at.poly) return null;
    const step = at.w * 1.03, free = pieces.map((p, i) => i).filter(i => pieces[i].t === 'd5' && !pieces[i].poly && !(taken && taken.has(i)));
    const find = (x, y) => free.find(i => Math.abs(pieces[i].x - x) < at.w / 4 && Math.abs(pieces[i].y - y) < at.w / 4);
    for (const [dx, dy] of [[1, 1], [0, 1], [1, 0], [2, 1], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]]) {
      const ids = [0, 1, 2].flatMap(j => [0, 1, 2].map(i => find(at.x + (i - dx) * step, at.y + (j - dy) * step)));
      if (ids.some(i => i === undefined)) continue;
      const first = pieces[ids[0]], last = pieces[ids[8]];
      return { n: ids, x: first.x, y: first.y, s: last.x + last.w - first.x };
    }
    return null;
  }

  // ---- each flat view: how a point of the car lands on the panel ----
  const view = (w, h, to) => ({ w: Math.round(w * S), h: Math.round(h * S), to: (X, Y, Z) => to(X, Y, Z).map(v => v * S) });
  const VIEWS = {
    L: view(4400, 1520, (X, Y, Z) => [X, 1520 - Z]),
    R: view(4400, 1520, (X, Y, Z) => [4400 - X, 1520 - Z]),
    hood: view(1700, 1210, (X, Y) => [Y + 850, 1205 - X]),
    windscreen: view(1700, 850, (X, Y) => [Y + 850, 1950 - X]),
    roof: view(1100, 1300, (X, Y) => [Y + 550, 3240 - X]),
    rearwindow: view(1500, 700, (X, Y) => [750 - Y, X - 3160]),
    trunktop: view(1400, 520, (X, Y) => [700 - Y, X - 3760]),
    trunkback: view(1700, 420, (X, Y, Z) => [850 - Y, 1046 - Z]),
    rbumper: view(1850, 370, (X, Y, Z) => [925 - Y, 750 - Z]),
    fbumper: view(2140, 690, (X, Y, Z) => [Y + 1070, 810 - Z])
  };
  // points given in mm, as [across, up-or-along] in the car, to panel units
  const side = pts => pts.map(([x, z]) => VIEWS.L.to(x, 0, z));
  const plan = (id, pts) => pts.map(([y, x]) => VIEWS[id].to(x, y, 0));
  const face = (id, pts) => pts.map(([y, z]) => VIEWS[id].to(0, y, z));
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const archPts = (w, from, to) => range(from, to, 10).map(x => [x, lowZ(x)]);

  // ---- the side, in the pixels of the levelled photograph: windows, outline, and the panels of metal ----
  const windowsMM = M.windows;
  // one arch of a wheel, from x = a to x = b in the photograph's pixels
  const arch = (cx, r, a, b) => range(a, b, 12).map(x => [x, 542 - Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx)))]);
  // the lid of the fuel door, on the left only; disks are cut round it, so that it opens
  const GAS = [1021, 362, 1079, 418];   // M.fuelDoor, in the photograph's pixels
  const GASLID = [[0, 1, 1, 180], [1, 1, 0, 270], [1, 0, 1, 0], [0, 0, 1, 90]].flatMap(([i, , , from], k) => {
    const r = 13, cx = k === 0 || k === 3 ? GAS[0] + r : GAS[2] - r, cy = k < 2 ? GAS[1] + r : GAS[3] - r;
    return [0, 1, 2, 3].map(n => [cx + r * Math.cos((from + n * 30) * Math.PI / 180), cy + r * Math.sin((from + n * 30) * Math.PI / 180)]);
  }).concat([[GAS[0], GAS[1] + 13]]);
  // what is left of a rectangle after another one, covering a corner of it, is taken out
  function notch([x0, y0, x1, y1], [a, b, c, d]) {
    const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out = [];
    const inside = ([x, y]) => x > a && x < c && y > b && y < d;
    pts.forEach((p, i) => {
      if (!inside(p)) return out.push(p);
      const prev = pts[(i + 3) % 4], next = pts[(i + 1) % 4], ex = p[0] === x0 ? c : a, ey = p[1] === y0 ? d : b;
      // walk round the bite: in along the edge we came by, out along the one we leave by
      const on = q => q[0] === p[0] ? [p[0], ey] : [ex, p[1]];
      out.push(on(prev), [ex, ey], on(next));
    });
    return out;
  }

  // every disk of the left side as the photograph shows it: left, right and colour, row by row
  const SIDE = [
    // front fender: the door's own three rows carried forward, level, and one disk under the stripe's last length
    [344, 382, '43,84,r 84,125,w 125,166,s 166,207,r 207,248,k 248,289,s 289,330,r'],
    [382, 424, '43,84,k 84,125,s 125,166,r 166,207,k 207,248,w 248,289,r 289,330,k'],
    [424, 466, '43,84,w 84,125,r 166,207,s 207,248,r 248,289,k 289,330,w'],
    [466, 508, '248,289,s'], [484, 528, '289,331,r'],
    // front door, above and below the rub strip
    [344, 382, '330,374,k 369,410,w 410,453,r 453,492,k 492,534,w 534,576,g 576,616,G 616,658,w'],
    [382, 424, '327,367,w 367,410,r 410,449,k 449,491,w 491,531,g 531,573,G 573,615,w 615,658,g'],
    [424, 466, '329,369,r 369,409,k 409,450,w 450,491,g 491,532,G 532,574,w 574,616,g 616,658,G'],
    [484, 528, '331,372,k 372,414,w 414,454,g 454,495,G 495,536,w 536,577,g 577,619,G 619,658,w'],
    // rear door
    [344, 382, '660,704,g 704,747,G 747,790,w 790,832,g 832,875,G 875,919,w 919,962,b'],
    [382, 424, '661,704,G 704,746,w 746,789,g 789,831,G 831,875,w 875,918,b 918,962,B'],
    [424, 466, '661,704,w 704,747,g 747,790,G 790,832,w 832,875,b 875,917,B 917,961,w'],
    [484, 528, '664,707,g 707,750,G 750,792,w 792,835,b 835,877,B 877,919,w'],
    // the C pillar and the rear quarter, out to the corner of the bumper
    [176, 218, '924,964,w 964,1006,b'],
    [218, 260, '922,964,b 964,1008,B 1008,1050,w'],
    [260, 302, '967,1008,w 1008,1051,b 1051,1094,B 1094,1137,w 1137,1181,w 1181,1225,B'],
    [302, 344, '966,1009,b 1009,1052,B 1052,1095,w 1095,1140,b 1140,1184,B 1184,1227,w'],
    [344, 382, '966,1010,B 1010,1054,w 1054,1098,b 1098,1142,B 1142,1185,w 1185,1229,b'],
    [382, 424, '968,1012,w 1012,1056,b 1056,1100,B 1100,1145,w 1145,1190,k,m 1190,1234,w'],
    [424, 466, '968,1012,b 1012,1056,B 1058,1102,w 1102,1147,b 1147,1192,B 1192,1236,w'],
    [466, 508, '1105,1149,B 1149,1194,w 1194,1240,b'],
    [508, 550, '1105,1149,w 1149,1194,b 1194,1240,B'],
      ];
  // the right front wing, read off a photograph of that corner: row by row, keyed "left,top" like the spans above.
  // Behind the wheel, and everywhere further back, the right side still borrows the left's colours.
  const RIGHT_WING = {
    '289,344': 'p', '248,344': 'w', '207,344': 's', '166,344': 'p', '125,344': 'w', '84,344': 's', '43,344': 'k',
    '289,382': 'k', '248,382': 'p', '207,382': 'w', '166,382': 'k', '125,382': 'p', '84,382': 'w', '43,382': 'k',
    '84,424': 'p', '43,424': 'w'
  };
  function sidePieces(leftSide) {
    const M = 'r k w g G b B s'.split(' ').reduce((o, k) => Object.assign(o, { [k]: K[k] }), { p: 'pink' });
    const regions = [
      [[59, 361], [84, 355], [140, 349], [250, 343], [337, 340], [346, 346], [336, 380], [328, 420], [329, 535], [291, 535], [276, 488], [262, 464], [248, 450], [228, 439], [208, 438], [204, 429], [168, 430], [145, 438], [125, 449], [112, 470], [101, 494], [101, 535], [59, 535]],
      [[350, 346], [654, 346], [654, 466], [332, 466], [329, 420], [337, 380]],
      [[332, 484], [654, 484], [654, 530], [335, 530]],
      [[660, 346], [961, 346], [962, 395], [950, 415], [920, 431], [893, 456], [882, 466], [660, 466]],
      [[660, 484], [877, 484], [875, 530], [660, 530]],
      [[967, 345], [965, 290], [953, 255], [922, 214], [925, 199], [964, 197], [998, 220], [1076, 285], [1112, 299], [1226, 303], [1240, 347], [1215, 350], [1204, 372], [1200, 388], [1264, 389], [1264, 437], [1240, 437], [1240, 552], [1092, 552], [1106, 528]]
        .concat(arch(997, 95, 1092, 902), [[877, 527], [878, 490], [894, 458], [921, 434], [951, 418], [967, 398]])
    ].map(r => r.map(([x, y]) => VIEWS.L.to(PX(x), 0, PZ(y))));
    const at = ([x, y]) => VIEWS.L.to(PX(x), 0, PZ(y));
    const out = [];
    SIDE.forEach(([top, bottom, spans]) => spans.split(' ').forEach(s => {
      const [a, b, c, m] = s.split(','), bumper = +b <= 75;
      const [x, y] = at([+a, top]), [x1, y1] = at([+b, bottom]);
      const t = bumper ? 'd35' : 'd5', lost = m || (!leftSide && a + ',' + top === '43,344'), more = lost ? { m: true } : null, col = (!leftSide && RIGHT_WING[a + ',' + top]) || c;
      const pieces = fit(t, x, y, x1 - x - .9, y1 - y - .9, M[col], regions, more);
      const over = leftSide && +a < GAS[2] && +b > GAS[0] && top < GAS[3] && bottom > GAS[1];
      if (!over) return out.push(...pieces);
      // cut along the fuel door: the part on the lid, and the part that stays
      const gas = [...at([GAS[0], GAS[1]]), ...at([GAS[2], GAS[3]])];
      pieces.forEach(p => {
        const box = [p.x, p.y, p.x + p.w, p.y + p.h];
        const lid = cut([[gas[0], gas[1]], [gas[2], gas[1]], [gas[2], gas[3]], [gas[0], gas[3]]], ...box);
        const rest = notch(box, gas);
        [lid, rest].forEach(poly => { if (area(poly) > p.w * p.h * .03) out.push(Object.assign({}, p, { poly })); });
      });
    }));
    if (leftSide) {
      // no sliver high against the rear window; a corner of a sky disk under the next one down
      for (let i = out.length - 1; i >= 0; i--) if (out[i].t === 'd5' && out[i].poly && out[i].x > 930 && out[i].x < 960 && out[i].y < 45) out.splice(i, 1);
      out.push(P('d5', 951, 103, 39, 38, K.b, { poly: [[973, 103], [990, 103], [990, 121]] }));
    }
    const [cx, cy] = at([978, 273]);
    out.push(P('chip', cx, cy, 16, 16, 'gold'));
    return out;
  }

  // Keys strung round an outline. Mostly ordinary caps, with shifts, the odd enter key and a space bar among them.
  const WIDTH = { cap: 1, shift: 2.25, enter: 2, space: 5 };
  const kindOf = n => n % 37 === 3 ? 'space' : n % 13 === 6 ? 'shift' : n % 29 === 11 ? 'enter' : 'cap';
  function keys(poly, size, c, gaps) {
    const out = [];
    let n = 0;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      // keys never read upside down
      const turn = ang > Math.PI / 2 + .01 ? ang - Math.PI : ang < -Math.PI / 2 - .01 ? ang + Math.PI : ang;
      let d = 0;
      while (len - d > size * .6) {
        let kind = kindOf(n), w = size * WIDTH[kind];
        if (d + w > len + 1) { kind = 'cap'; w = Math.min(size, len - d); }
        const at = (d + w / 2) / len;
        out.push(P('key', a[0] + (b[0] - a[0]) * at - w / 2, a[1] + (b[1] - a[1]) * at - size / 2, w, size, c,
          Object.assign({ r: turn, kind }, gaps.includes(n) ? { m: true } : null)));
        d += w + 1; n++;
      }
    });
    return out;
  }
  const mirrorPoly = (p, w) => p.map(([x, y]) => [w - x, y]);
  const mirrorPiece = w => p => Object.assign({}, p, { x: w - p.x - p.w }, p.r === undefined ? null : { r: -p.r }, p.poly ? { poly: mirrorPoly(p.poly, w) } : null);
  const windows = windowsMM.map(side);
  // the two rear panes, with the fixed quarter light behind its upright, share one ring of keys
  const rings = [windows[0], side([[694, 340], [724, 211], [815, 209], [865, 215], [911, 235], [946, 265], [957, 281], [961, 340]].map(([x, y]) => [PX(x), PZ(y)]))];
  const leftKeys = rings.flatMap((w, i) => keys(w, 9, 'white', i ? [27, 28] : [44]));

  // ---- hood and fender tops, seen from the front: rows run from the windscreen down ----
  // the one size of a 5¼″ disk on the flat tops: the trunk's, and the step from one to the next
  const PITCH = 139.2, SIDE5 = PITCH * S - .9;
  const SLIDE = 45;   // how far the hood's disks sit down towards the nose
  function hoodPieces() {
    // whole disks only, inside the lid; the bare metal of its arcing edges shows round them
    const lid = plan('hood', M.hoodLid.map(([y, x]) => [y, x]));
    const cols = [
      'silver mauve mauve pink mauve pink salmon pink',
      'steel silver mauve mauve mauve pink mauve salmon',
      'ice bronze silver bronze plum pink mauve orange',
      'bronze steel plum ice mauve plum mauve plum',
      'white white white white white white white white',
      'white white white white white white white white',
      'bronze steel bronze ice bronze plum maroon plum',
      'steel bronze steel mauve purple pink maroon orange',
      'steel ice mauve purple salmon mauve rust mauve',
      'silver mauve mauve tan mauve pink tan pink'
    ].map(c => c.split(' '));
    const out = [];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
      // the two ends of the row at the nose are not there: the headlamps take those corners
      if (j === 7 && (i === 1 || i === 8)) continue;
      const [x, y] = VIEWS.hood.to(1166 - j * PITCH, -5 * PITCH + i * PITCH, 0);
      const whole = [[x, y], [x + SIDE5, y], [x + SIDE5, y + SIDE5], [x, y + SIDE5]].every(([px, py]) => inside2(lid, px, py));
      if (whole) out.push(P('d5', x, y + SLIDE * S, SIDE5, SIDE5, cols[i][j]));
    }
    return out;
  }

  // ---- roof, seen from the windscreen: the top row is nearest the tail ----
  const antenna = M.antenna;   // on the bare edge, outside the disks
  function roofPieces() {
    const regions = [plan('roof', [[-490, 3192], [490, 3192], [490, 1936], [-490, 1936]])];
    const rows = [
      'pink red azure silver azure red salmon',
      'red yellow|red azure silver azure yellow|red orange',
      'yellow|red red|azure blue|azure silver blue|azure red|azure red',
      'blue blue - - - blue blue',
      'silver silver - - - silver silver',
      'blue blue - - - blue blue',
      'red|azure red|orange azure|blue silver blue red red',
      'red orange|yellow azure silver azure yellow|orange red',
      'yellow|red blue azure silver azure blue yellow|red'
    ].map(r => r.split(' '));
    const out = [];
    // whole disks from end to end: nine rows, no sliver by the rear window
    rows.forEach((row, k) => row.forEach((c, i) => {
            if (c === '-') return;
      const [x, y] = VIEWS.roof.to(3189 - k * PITCH, -487 + i * PITCH, 0);
      out.push(...fit('d5', x, y, SIDE5, SIDE5, c, regions, { r: Math.PI }));
    }));
    const [bx, by] = VIEWS.roof.to(3189 - 3 * PITCH, -487 + 2 * PITCH, 0);
    out.push(...quarters({ x: bx, y: by, s: 2 * PITCH * S + SIDE5, c: ['sand', 'black', 'black', 'sand'], r: [0, Math.PI / 2, -Math.PI / 2, Math.PI] }));
    return out;
  }

  function trunktopPieces() {
    const T = M.trunk, out = [];
    [0, 1].forEach(j => COLUMNS.slice(1).forEach((b, i) => {
      const a = COLUMNS[i], wide = (b - a) * 1.6, rear = T.back - T.forward[i] - (1 - j) * (T.side + T.gap);
      const [x, y] = VIEWS.trunktop.to(rear - wide, (505 - a) * 1.6, 0);
      out.push(P('d5', x, y, wide * S - .9, wide * S - .9, 'silver'));
    }));
    return out;
  }

  // ---- the back, read off the photograph from behind (its own pixels): three rows of disks, a sill of chips ----
  const BX = x => 850 + (x - 505) * 1.6, BY = y => (y - 642) * 1.48;
  // the edges of the nine columns, shared with the lid above
  const COLUMNS = Array.from({ length: 10 }, (_, i) => 505 + (i - 4.5) * 87);
  function trunkbackPieces() {
    const rows = [
      [642, 736, 'ice taupe white tan violet tan white tan white'.split(' ').map((c, i) => `${COLUMNS[i]},${COLUMNS[i + 1]},${c}`).join(' ')],
      [736, 826, '214,300,white 698,776,white'],
      [738, 788, '314,398,yellow 602,690,blue'], [788, 846, '314,398,blue 602,690,yellow'],
      [827, 916, '25,65,white 65,142,rust 142,228,white 228,314,rust 684,772,rust 772,860,white 860,942,rust']
    ];
    const out = [];
    // a narrow or short piece is a whole square disk cut down: the halves beside the plate, the end against the corner
    rows.forEach(([top, bottom, spans]) => spans.split(' ').forEach(spec => {
      const [a, b, c] = spec.split(',');
      const x0 = BX(+a) * S, x1 = BX(+b) * S - .9, y0 = BY(top) * S, y1 = BY(bottom) * S - .9;
      const side = Math.max(x1 - x0, y1 - y0), x = +a < 40 ? x1 - side : x0;
      const [left, right] = +a < 40 ? [x, x + side] : [x0, x1];
      out.push(...fit('d5', x, y0, side, side, c, [[[left, y0], [right, y0], [right, y1], [left, y1]]]));
    }));
    // the right-hand end has its own black disk, cut as the lamp cut it: the mirror of the white one at the left
    { const x = 467, y = out.find(p => p.c === 'white' && p.x < 10).y, w = 39; out.push(P('d5', x, y, w, w, 'black', { poly: [[x, y], [x + w - 9, y], [x + w, y + 9], [x + w, y + w], [x, y + w]] })); }
    for (let i = 0; i < 11; i++) out.push(P('chip', BX(322 + i * 32.8) * S, BY(869) * S, 15, 14, i % 2 ? 'silver' : 'gold'));
    return out;
  }

  // ---- rear bumper, unrolled: chips and little disks on the ledge, rusty disks round the face ----
  const at3 = (t, u, v, w, h, c, more) => P(t, u * S, v * S, w * S, h * S, c, more);
  function rbumperPieces() {
    const u = x => 925 + (x - 505) * 1.6;
    return [].concat(
      // eleven across the back, and one more round each corner (the left one has fallen off): the common 5¼″ size, spread to wrap the edges
      'maroon rust maroon rust maroon rust maroon rust maroon rust maroon rust maroon'.split(' ').map((c, i) =>
        at3('d5', 925 - (12 * 138.6 + SIDE5 / S) / 2 + i * 138.6, 142, SIDE5 / S, SIDE5 / S, c, i === 0 ? { m: true } : null)),
      [[95, 3], [260, 3], [420, 6], [682, 3], [838, 3]].flatMap(([x, n], g) => [0, 1].flatMap(j =>
        Array.from({ length: n }, (_, i) => at3('chip', u(x + i * 32.6), 12 + j * 52, 49, 46, (i + j + g) % 2 ? 'silver' : 'green')))),
      [[196, 'red'], [353, 'purple'], [618, 'pink'], [781, 'grey']].map(([x, c]) => at3('d35', u(x), 14, 90, 94, c))
    );
  }

  // ---- front bumper, unrolled: one flat row of chips along the top, two rows of 3½″ disks below ----
  function fbumperPieces() {
    // v counts down from the top of the lamps; TOP is the room they need above the old grille line
    const mid = 1070, TOP = 90, chip = (i, c, more) => at3('chip', mid + i * 50 - 23, TOP + 152, 46, 44, c, more);
    const disk = (off, v, c) => at3('d35', mid + off - 45, TOP + v, 90, 94, c);
    const centre = 'gold gold gold grey gold grey gold gold gold'.split(' ');
    const out = centre.map((c, k) => chip(k - 4, c, k === 8 ? { m: true } : null));
    out.push(at3('chip', mid - 23, TOP + 57, 46, 44, 'grey', { label: 'AMD' }));   // on the grille
    [-1, 1].forEach(s => {
      for (let i = 5; i <= 19; i++) out.push(chip(s * i, 'silver'));
      // four black ones beside the plate, in the upper row
      [200, 291, 382, 473].forEach(o => out.push(disk(s * o, 214, 'black')));
      // two rows of three on the front, from the plate outwards, then two rows of three round the corner
      [['sky', 'black'], ['black', 'pink'], ['sky', 'black'], ['black', 'black'], ['black', 'pink'], ['black', 'black']]
        .forEach(([up, down], k) => out.push(disk(s * (564 + k * 91), 214, up), disk(s * (564 + k * 91), 308, down)));
    });
    return out;
  }

  // ---- glass: the windscreen and rear window, with keys round them ----
  const screenMM = M.screen, rearMM = M.rearGlass;
  const screen = plan('windscreen', screenMM), rearGlass = plan('rearwindow', rearMM);
  // a single line of processors lies inside the windscreen, gold and silver by turns
  const inside = Array.from({ length: 19 }, (_, i) => {
    const [x, y] = VIEWS.windscreen.to(1280, -600 + i * 66.7, 0);
    return P('chip', x - 9, y - 9, 18, 18, i % 2 ? 'silver' : 'gold', { in: true });
  });

  // ---- hubcaps: eight chips to a wheel ----
  const hubs = [['front left', [6]], ['rear left', [3, 5]], ['front right', [4]], ['rear right', [1, 6]]];
  const hubcaps = hubs.flatMap(([, gone], w) => Array.from({ length: 8 }, (_, i) => {
    const a = i * Math.PI / 4;
    return P('chip', 100 + w * 200 + Math.sin(a) * 52 - 11, 100 - Math.cos(a) * 52 - 11, 22, 22, i ? 'silver' : 'gold', Object.assign({ r: a }, gone.includes(i) ? { m: true } : null));
  }));

  const panel = (id, name, pieces, note, more) => Object.assign({ name, w: VIEWS[id] && VIEWS[id].w, h: VIEWS[id] && VIEWS[id].h, pieces, note }, more);
  const sideList = sidePieces(true).concat(leftKeys);
  const panels = {
    L: panel('L', 'Left side', sideList, 'Disk for disk from a photograph taken side on; cut at the doors, the bumpers and the fuel door, as the metal opens.'),
    R: panel('R', 'Right side', sidePieces(false).concat(leftKeys).map(mirrorPiece(VIEWS.L.w)), 'No fuel door on this side, so these disks are whole there. The front wing is read from a photograph; from the wheel back, the colours mirror the left, a guess.'),
    hood: panel('hood', 'Hood', hoodPieces(), 'Seen from the front, the lid alone, cut from the windscreen to the lamps; stripes of rose, bronze and white.'),
    roof: panel('roof', 'Roof', roofPieces(), 'Seen from the windscreen: four 8″ disks in a pinwheel, edge to edge in the room of nine smaller ones. The bare black edge carries nothing but the antenna, at the front left.'),
    trunktop: panel('trunktop', 'Trunk top', trunktopPieces(), 'Two silver rows.'),
    trunkback: panel('trunkback', 'Trunk back', trunkbackPieces(), 'Three rows of disks, the top one passing over the lamps, the plate, and a sill of eleven chips.'),
    fbumper: panel('fbumper', 'Front bumper', fbumperPieces(), 'Unrolled from one corner to the other: a row of chips along the top, nine gold and grey in the middle, and sixteen 3½″ disks a side, six of them round the corner.'),
    rbumper: panel('rbumper', 'Rear bumper', rbumperPieces(), 'Unrolled: chips checked green and silver on the ledge, and thirteen rusty disks round the face, one of them fallen.'),
    rearwindow: panel('rearwindow', 'Rear window', keys(rearGlass, 9, 'black', [39]), 'A necklace of black keys, shifts and space bars among them.', { glass: rearGlass }),
    Lwindows: { name: 'Left windows', w: VIEWS.L.w, h: VIEWS.L.h, pieces: leftKeys, note: 'White keys round both panes: caps, shifts, an enter or two and a space bar.' },
    Rwindows: { name: 'Right windows', w: VIEWS.L.w, h: VIEWS.L.h, pieces: leftKeys.map(mirrorPiece(VIEWS.L.w)), note: 'Mirrors the left, gaps and all: a guess.' },
    hubcaps: { name: 'Hubcaps', w: 800, h: 200, pieces: hubcaps, note: 'Front left, rear left, front right, rear right; blue caps, eight chips each. Which chips are missing is partly a guess.' },
    windscreen: panel('windscreen', 'Windscreen', keys(screen, 9, 'black', []).concat(inside), 'Black keys outside, and one line of processors lying inside the glass.', { glass: screen }),
    cuecat: { name: 'On the dashboard', w: 120, h: 220, pieces: [P('cuecat', 0, 0, 120, 220, 'white')], note: 'You found the :CueCat.', hidden: true }
  };

  // lines where the body opens, drawn dark over everything: no disk crosses them
  const lines = x => x.map(mm);
  const seams = {
    L: lines([
      [[346, 356], [336, 380], [328, 420], [329, 470], [333, 534]], [[655, 338], [655, 535]],
      [[962, 323], [962, 396], [950, 416], [920, 432], [893, 457], [878, 490], [875, 532]],
      [[333, 534], [875, 532]],
      GASLID,
      [[59, 362], [59, 535]], [[1240, 440], [1270, 436], [1297, 434]], [[1240, 440], [1240, 539]],
      [[337, 340], [378, 340]], [[1112, 299], [1245, 297]]
    ]).map(l => l.map(([x, z]) => VIEWS.L.to(x, 0, z))),
    hood: [plan('hood', M.hoodLid.concat([M.hoodLid[0]]))],
    trunktop: [[[-M.trunk.half, 3778]].concat(M.rearGlass.slice(2).map(([y, x]) => [Math.max(-M.trunk.half, Math.min(M.trunk.half, y)), x + 16]), [[M.trunk.half, 3778], [M.trunk.half, 4258], [-M.trunk.half, 4258], [-M.trunk.half, 3778]])].map(p => plan('trunktop', p))
  };
  const gasLine = seams.L[4];
  seams.R = seams.L.filter(l => l !== gasLine).map(l => mirrorPoly(l, VIEWS.L.w));

  // ---- the car laid flat, seen from above with the nose up, and every item numbered ----
  const middle = p => p.poly ? [p.poly.reduce((s, q) => s + q[0], 0) / p.poly.length, p.poly.reduce((s, q) => s + q[1], 0) / p.poly.length] : [p.x + p.w / 2, p.y + p.h / 2];
  const FB = VIEWS.fbumper, TOP = FB.h - 10 * S, CX = 2150 * S, GAP = 960 * S;
  // [a, b, c, d, e, f]: a point (x, y) of a flat view lands at (ax + cy + e, bx + dy + f)
  const turned = (v, at) => [-1, 0, 0, -1, CX + v.w / 2, at];             // half round: the nose end uppermost
  const upright = (v, at) => [1, 0, 0, 1, CX - v.w / 2, at];
  const tail = TOP + 4390 * S;
  const PLACE = {
    fbumper: turned(FB, FB.h), hood: turned(VIEWS.hood, TOP + 1205 * S), windscreen: turned(VIEWS.windscreen, TOP + 1950 * S),
    roof: turned(VIEWS.roof, TOP + 3240 * S), rearwindow: upright(VIEWS.rearwindow, TOP + 3160 * S), trunktop: upright(VIEWS.trunktop, TOP + 3860 * S),
    trunkback: upright(VIEWS.trunkback, tail), rbumper: upright(VIEWS.rbumper, tail + VIEWS.trunkback.h + 6),
    hubcaps: [1, 0, 0, 1, CX - 400, tail + VIEWS.trunkback.h + VIEWS.rbumper.h + 20],
    L: [0, 1, -1, 0, CX - GAP, TOP], R: [0, -1, 1, 0, CX + GAP, TOP + VIEWS.L.w]
  };
  PLACE.L[4] += 180 * S; PLACE.R[4] -= 180 * S;                            // the floor of each side tucks under the top
  const land = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const boxOf = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const flat = M.panels.map(d => {
    let parts;
    if (d.side) {
      const bounds = d.bounds || M.panels.find(o => o.n === d.like).bounds, left = side(bounds);
      parts = [{ src: d.side, clip: d.side === 'L' ? left : mirrorPoly(left, VIEWS.L.w) }];
    } else parts = d.src.map(src => {
      const v = VIEWS[src], w = v ? v.w : panels[src].w, h = v ? v.h : panels[src].h;
      let y0 = 0, y1 = h;
      if (d.x) {                                                        // keep the stretch of the car that is this panel's
        const share = { windscreen: [1200, 1920], roof: [1920, 3200], rearwindow: [3200, 3850] }[src] || d.x;
        const ys = share.map(X => (TOP + X * S - PLACE[src][5]) / PLACE[src][3]);
        y0 = Math.max(0, Math.min(...ys)); y1 = Math.min(h, Math.max(...ys));
      }
      return { src, clip: [[0, y0], [w, y0], [w, y1], [0, y1]] };
    });
    parts.forEach(q => q.to = PLACE[q.src]);
    // the items: disks first, then chips, then keys, each in rows from the top, left to right
    const all = parts.flatMap(q => panels[q.src].pieces.map((p, i) => ({ src: q.src, i, p, q }))
      .filter(o => o.p.t !== 'cuecat' && (!d.side || inside2(o.q.clip, ...middle(o.p))))
      .map(o => Object.assign(o, { at: land(o.q.to, middle(o.p)), rank: o.p.t[0] === 'd' ? 0 : o.p.t === 'chip' ? 2 : 3 })));
    // where a panel mixes two sizes of disk, the fewer (the little ones on the rear ledge) come after the many
    const often = t => all.filter(o => o.p.t === t).length, main = ['d5', 'd35'].sort((a, b) => often(b) - often(a))[0];
    all.forEach(o => { if (o.rank === 0 && o.p.t !== main && o.p.t !== 'd8') o.rank = 1; });
    const items = [0, 1, 2, 3].flatMap(rank => {
      const rows = [];
      all.filter(o => o.rank === rank).sort((a, b) => a.at[1] - b.at[1]).forEach(o => {
        const row = rows[rows.length - 1];
        if (row && o.at[1] - row[0].at[1] < Math.min(o.p.w, o.p.h) * .5) row.push(o); else rows.push([o]);
      });
      return rows.flatMap(r => r.sort((a, b) => a.at[0] - b.at[0]));
    });
    const box = boxOf(parts.flatMap(q => (d.side ? items.filter(o => o.src === q.src).flatMap(o => o.p.poly || [[o.p.x, o.p.y], [o.p.x + o.p.w, o.p.y + o.p.h]]) : q.clip).map(p => land(q.to, p))));
    return { n: d.n, name: d.name, parts, items: items.map(({ src, i }) => ({ src, i })), box };
  });
  const ids = {};
  flat.forEach(f => f.items.forEach((o, k) => ids[o.src + ':' + o.i] = f.n + '.' + (k + 1)));
  const panelOf = (src, i) => { const id = ids[src + ':' + i]; return id ? flat.find(f => f.n === +id.split('.')[0]) : null; };
  const NET = [Math.ceil(Math.max(...flat.map(f => f.box[2])) + 10), Math.ceil(Math.max(...flat.map(f => f.box[3])) + 10)];
  // what lies under a point of the flat car: the panel, and the place on its own view
  function netAt(x, y) {
    for (const f of flat) for (const q of f.parts) {
      const [a, b, c, d, e, g] = q.to, det = a * d - b * c, u = (d * (x - e) - c * (y - g)) / det, v = (a * (y - g) - b * (x - e)) / det;
      if (inside2(q.clip, u, v)) return { flat: f, panel: q.src, x: u, y: v };
    }
    return null;
  }

  const api = { within: inside2, flat, NET, netAt, land, idOf: (src, i) => ids[src + ':' + i] || null, panelOf, S, INK, quarters, blockAt, panels, VIEWS, CAR, wheels, bumpers, windows, seams, antenna, lerp, cut, area, fit, mm, PX, PZ,
    outline: side(M.outline), lights: { head: side(M.headLamp), tail: side(M.tailLamp), amber: side(M.tailAmber) },
    model: M,
    topZ, beltZ, edgeZ, halfW, edgeW, lowZ, mirrorPoly, isDisk: p => p.t[0] === 'd' };
  if (typeof module !== 'undefined') module.exports = api; else g.DSK = api;
})(this);
