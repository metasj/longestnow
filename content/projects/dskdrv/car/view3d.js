// The car in the round: clean sheets over the lines of a real Civic (5spokehubcap's model, CC BY 4.0), wearing the flat panels as its skin.
// No libraries. Hovering draws the scene a second time, in code-colours, to learn which panel and where lies under the pointer.
(function (g) {
  'use strict';
  const D = g.DSK || require('./layout.js');
  const IDS = ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'rearwindow', 'hubcaps', 'tyre', 'mirror', 'metal', 'trim', 'red', 'orange', 'clear', 'headlamp', 'dash', 'cuecat', 'windscreen'];   // see-through ones last

  const FLAT = { metal: [196, 200, 206, 255], mirror: [58, 60, 68, 255], trim: [26, 26, 30, 255], red: [180, 21, 28, 255], clear: [207, 214, 212, 255], orange: [226, 124, 20, 255], cuecat: [238, 236, 230, 255] };
  const SKINS = ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'rearwindow'];

  // car millimetres to the drawing's space: centred, a third the size, +z to the car's left
  const to3 = (X, Y, Z) => [(X - 2180) * D.S, (Z - 650) * D.S, Y * D.S];
  // ---- the body: clean sheets over the lines of a real Civic (measured from 5spokehubcap's model, CC BY 4.0) ----
  // Each sheet is a grid laid out on a flat panel, so that what is whole and straight there is whole and straight here.
  const MESH = g.DSK_MESH || (typeof require === 'function' ? require('./mesh.js') : null);
  const bytes = s => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, 'base64'));
  const L = D.lerp;
  // [X, value] along the model
  const BELT = [[200, 690], [450, 775], [600, 800], [900, 845], [1270, 880], [2400, 890], [3300, 940], [3700, 985], [3900, 995], [4180, 975]];   // the sill of the windows
  const RIM = [[200, 690], [900, 845], [1150, 885], [1600, 1150], [1950, 1268], [2300, 1305], [2750, 1312], [3100, 1292], [3300, 1235], [3700, 1050], [3900, 1000], [4180, 975]];   // where the side turns over
  const RIM_HALF = [[1150, 815], [1600, 690], [2000, 578], [2900, 562], [3300, 590], [3700, 715], [3900, 800]];
  const CROWN = [[115, 694], [300, 722], [450, 766], [600, 818], [750, 856], [900, 878], [1100, 894], [1250, 935], [1500, 1065], [1950, 1308], [2100, 1330], [2550, 1354], [3000, 1348], [3150, 1336], [3850, 1018], [4050, 1002], [4200, 992], [4365, 985]];   // the middle line, seen from the side
  // the ends in plan, [half width, X]
  const NOSE = [[0, -55], [250, -40], [450, 0], [640, 80], [760, 200], [815, 340], [835, 455]];
  const TAIL = [[0, 4365], [420, 4355], [650, 4332], [776, 4290], [830, 4235], [845, 4180]];
  const wide = X => Math.min(L([[-55, 0], [-40, 250], [0, 450], [80, 640], [200, 760], [340, 815], [455, 835], [700, 842]], X), L([[3900, 848], [4180, 845], [4235, 830], [4290, 776], [4332, 650], [4365, 0]], X));
  const belt = X => L(BELT, X), rim = X => Math.max(L(RIM, X), belt(X));
  // half the width of the flank at a height
  function flank(X, Z) {
    const w = wide(X), b = belt(X), r = rim(X);
    // over the rear quarter the side does not meet the lid at a sharp edge: it rolls over, and the top row of disks with it
    const roll = Math.max(0, Math.min(1, (X - 3640) / 180)), up = Math.max(0, Math.min(1, (Z - (r - 120)) / 120));
    return flat(X, Z, w, b, r) - 85 * roll * (1 - Math.sqrt(1 - .96 * up * up));
  }
  function flat(X, Z, w, b, r) {
    const low = w - 22 * Math.pow(Math.min(1, Math.abs(Z - 600) / 370), 2);
    if (Z <= b || r - b < 1) return low;
    const top = Math.min(w - 25, L(RIM_HALF, X)), f = Math.min(1, (r - b) / 90), t = Math.min(1, (Z - b) / (r - b));
    return (w - 22) + (top - (w - 22)) * t * f;
  }
  // the same lines as the flat side draws them
  const beltF = X => D.beltZ(X);
  const rimF = X => X <= 1261 ? beltF(X) : X <= 2765 ? Math.max(beltF(X), L(D.model.roofEdge, X)) : Math.max(beltF(X), L([[2765, 1367], [3092, 1421], [3330, 1375], [3720, 1095], [3925, 1085], [4180, 1065]], X));
  const archM = X => [790, 3410].reduce((z, x) => Math.abs(X - x) < 318 ? Math.max(z, 292 + Math.sqrt(318 * 318 - (X - x) * (X - x))) : z, X > 3750 ? L([[3750, 232], [4180, 340]], X) : 232);

  // how far round an end a half width is, and where an arc of that length lands: the plan as a tape measure
  const tape = plan => plan.reduce((a, p, i) => a.concat(i ? a[i - 1] + Math.hypot(p[0] - plan[i - 1][0], p[1] - plan[i - 1][1]) : 0), []);
  const ends = plan => { const s = tape(plan); return { plan, arc: y => L(plan.map((p, i) => [p[0], s[i]]), y), half: a => L(plan.map((p, i) => [s[i], p[0]]), a), x: y => L(plan, y), all: s[s.length - 1] }; };
  const nose = ends(NOSE), tail = ends(TAIL);
  // the faces, row by row: [height on the flat panel, height on the model, how far in from the outline]
  const FRONT = [[120, 200, 40], [318, 250, 12], [412, 355, 2], [506, 462, 0], [524, 482, 8], [575, 506, 60], [600, 520, 90], [700, 610, 98], [760, 660, 108], [810, 692, 125]];
  // the bumper's disks, 472 to 608 on the flat, stand as tall on the car as they are wide
  const REAR = [[380, 255, 30], [472, 372, 0], [608, 508, 0], [645, 578, 14], [750, 600, 80]];
  const BACK = [[626, 600, 80], [770, 730, 90], [907, 860, 96], [1046, 990, 112]];
  const fade = y => Math.max(0, 1 - Math.pow(y / 838, 6));

  function build() {
    const tris = {}; IDS.forEach(i => tris[i] = []);
    const clamp = t => Math.max(0, Math.min(1, t));
    const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
    const cross = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    const lit = n => .64 + .36 * Math.abs(n[1] * .2 + n[2] * .85 + n[0] * .48) / (Math.hypot(...n) || 1);
    // a triangle, turned so that its front looks the way of `out`
    const tri = (id, p, t, out, shade) => {
      const n = cross(...p), o = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? [0, 2, 1] : [0, 1, 2];
      o.forEach((i, k) => tris[id].push(...to3(...p[i]), ...t[i].map(clamp), shade ? shade[i] : lit(n)));
    };
    const quad = (id, p, t, out, shade) => [[0, 1, 2], [0, 2, 3]].forEach(c => tri(id, c.map(i => p[i]), c.map(i => t[i]), out, shade && c.map(i => shade[i])));
    // a grid of {p: [X, Y, Z], t: [u, v]}, smoothly lit
    const sheet = (id, rows, out) => {
      const at = (i, j) => rows[Math.max(0, Math.min(rows.length - 1, i))][Math.max(0, Math.min(rows[0].length - 1, j))].p;
      const light = rows.map((r, i) => r.map((q, j) => {
        const a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
        const n = cross([0, 0, 0], [a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]);
        return q.full ? 1 : Math.hypot(...n) > 1 ? lit(n) : .85;
      }));
      for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[0].length; j++) {
        const k = [[i - 1, j - 1], [i - 1, j], [i, j], [i, j - 1]];
        quad(typeof id === 'function' ? id(i, j) : id, k.map(([a, b]) => rows[a][b].p), k.map(([a, b]) => rows[a][b].t), out, k.map(([a, b]) => light[a][b]));
      }
    };
    const on = (id, X, Y, Z) => { const V = D.VIEWS[id], q = V.to(X, Y, Z); return [q[0] / V.w, q[1] / V.h]; };

    // ---- the flanks: the side view itself, bent in at the sill, the belt and the roof ----
    // the flanks and the top share their stations along the car, every corner of their lines among them, so that no slit opens between
    const stations = [...new Set(range(200, 4180, 80).concat(range(445, 1135, 24), range(3065, 3755, 24), [445, 449.9, 450], [BELT, RIM, RIM_HALF, CROWN].flatMap(t => t.map(q => q[0])), [1261, 2060, 2765, 3092, 3180, 3330, 3720, 3900]))].sort((a, b) => a - b);
    const xs = stations.filter(X => X >= 200 && X <= 4180);
    [1, -1].forEach(s => {
      // one height map for the whole flank (sill, belt, rim), so that nothing bends at the arches: they only cut it short
      const column = X => {
        const low = X < 450 ? 516 : archM(X), b = Math.max(belt(X), low + 10), r = Math.max(rim(X), b);
        const bf = beltF(X), up = [[232, 214], [belt(X), bf], [Math.max(rim(X), belt(X) + 1), Math.max(rimF(X), bf)]];
        const near = Math.max(low, b - 140);   // close rows under the shoulder, where the side rolls over
        return range(low, near, 10).concat(range(near, b, 8).slice(1), range(b, r, 12).slice(1)).map(Z => ({ p: [X, s * flank(X, Z), Z], t: on(s > 0 ? 'L' : 'R', X, 0, L(up, Z)) }));
      };
      sheet(s > 0 ? 'L' : 'R', xs.map(column), [0, s, 0]);
    });

    // ---- the top: hood, windscreen, roof, rear window and trunk, one sheet cut along their edges ----
    const lidHalf = X => L([[0, 600], [40, 600], [170, 668], [360, 704], [600, 722], [900, 735], [1205, 735]], X);
    const TOPS = [
      // model X from, to; the flat view; its X from, to; half width on the flat
      { id: 'hood', x: [150, 1150], f: [0, 1205], half: X => lidHalf(X) + 40 },
      { id: 'windscreen', x: [1150, 2060], f: [1188, 1925], half: X => L([[1205, 780], [1900, 620]], X) },
      { id: 'roof', x: [2060, 3180], f: [1925, 3200], half: () => 515 },
      { id: 'rearwindow', x: [3180, 3850], f: [3205, 3850], half: X => L([[3225, 600], [3720, 735]], X) },
      { id: 'trunktop', x: [3850, 4260], f: [3850, 4260], half: X => half(X) }   // one to one: the lid's disks keep their size, inside the opening
    ];
    const ts = range(-1, 1, 36);
    const half = X => X < 200 ? 760 : flank(Math.min(X, 4180), rim(Math.min(X, 4180)));
    // the foot of the rear window bows: how far forward of its middle it is at t across
    const bow = t => 65 * Math.min(1, (t * 790 / 650) ** 2);
    TOPS.forEach((part, k) => {
      const [a, b] = part.x, along = [a].concat(stations.filter(X => X > a && X < b), b);
      const rows = along.map(at => ts.map(t => {
        let X = at;
        const s = (at - a) / (b - a);
        if (part.id === 'rearwindow') X = at - bow(t) * s;
        if (part.id === 'trunktop') X = at - bow(t) * Math.max(0, (4000 - at) / (4000 - a));
        const yn = t * 760, yt = t * 845;
        const x0 = nose.x(Math.abs(yn)) + 125 * fade(yn), x1 = tail.x(Math.abs(yt)) - 112 * fade(yt);
        if (k === 0) X = at + (x0 - a) * Math.max(0, (450 - at) / (450 - a));
        if (k === TOPS.length - 1) X += (x1 - b) * Math.max(0, (at - 4000) / (b - 4000));
        const E = half(X), e = X < 200 ? 690 : X > 4180 ? 975 : rim(X), c = Math.max(L(CROWN, X), e);
        const Z = e + (c - e) * (1 - Math.pow(Math.abs(t), 2.6));
        // the glass is stretched to its drawing; the lid lies on its drawing as it is
        const Xf = part.id === 'trunktop' ? X : part.id === 'rearwindow' ? part.f[0] + (part.f[1] - bow(t) - part.f[0]) * s : part.f[0] + (part.f[1] - part.f[0]) * s;
        return { p: [X, t * E, Z], t: on(part.id, Xf, t * part.half(Xf), 0) };
      }));
      sheet(part.id, rows, [0, 0, 1]);
    });

    // ---- the two ends: bumpers unrolled round their corners, and the face of the trunk ----
    const across = range(-1, 1, 72);
    const row = (end, Z, dx, arc) => { const y = end.half(Math.abs(arc)) * Math.sign(arc); return [end.x(Math.abs(y)), y, fade(y)]; };
    const V = D.VIEWS;
    sheet('fbumper', FRONT.map(([zf, Z, dx]) => across.map(t => {
      const full = Math.min(nose.all, 1070), a = t * (Z <= 521 ? full : nose.arc(760)), [x, y, k] = row(nose, Z, dx, a);
      return { p: [x + dx * k, y, Z], t: [(1070 + a) * D.S / V.fbumper.w, (810 - zf) * D.S / V.fbumper.h] };
    })), [-1, 0, .5]);
    // the whole back is as wide, at each height, as the flanks it meets
    const narrow = Z => flank(4180, Math.max(340, Math.min(840, Z))) / 845;
    // on the back face the rolled shoulder takes in only the corners, so the columns of disks stay in line with the lid's
    const backW = (y, Z) => { const a = Math.abs(y), k = narrow(Z), w = flank(4180, Math.min(975, Math.max(340, Z))); return Math.sign(y) * (a <= 650 || Z <= 840 ? a * (Z <= 840 ? k : 1) : 650 + (a - 650) * (w - 650) / 195); };
    sheet('rbumper', REAR.map(([zf, Z, dx]) => across.map(t => {
      const a = t * Math.min(tail.all, 925), [x, y, k] = row(tail, Z, dx, a);
      return { p: [x - dx * k, y * narrow(Z), Z], t: [(925 - a) * D.S / V.rbumper.w, (750 - zf) * D.S / V.rbumper.h] };
    })), [1, 0, .5]);
    // a point of the back face: y as on the plan, before narrowing
    const backAt = (y, Z, lift) => [tail.x(Math.abs(y)) - L(BACK.map(r => [r[1], r[2]]), Z) * fade(y) + lift, backW(y, Z), Z];
    sheet('trunkback', BACK.map(([zf, Z, dx], i) => across.map(t => {
      const top = i === BACK.length - 1, z = top ? 975 + (Z - 975) * (1 - Math.pow(Math.abs(t), 2.6)) : Z;
      const y = t * 845;
      return { p: [tail.x(Math.abs(y)) - dx * fade(y), backW(y, z), z], t: on('trunkback', 0, y, zf) };
    })), [1, 0, .4]);

    // ---- lamps, laid over the corners ----
    const faceX = (rows, Z) => L(rows.map(r => [r[1], r[2]]), Z);
    // the headlamps keep their eyes: round the nose from beside the grille, ending on the flank short of the first disks
    const HEAD = [[776, 218], [762, 200], [650, 95], [530, 30], [415, 5]];     // [half width, X]
    const run = tape(HEAD), HEAD_Z = { top: [[0, 668], [.08, 690], [.35, 704], [1, 668]], low: [[0, 622], [.08, 600], [.35, 540], [.8, 536], [1, 574]] };
    const lampAt = (s, a, v) => {
      const d = a * run[run.length - 1], y = L(HEAD.map((p, i) => [run[i], p[0]]), d), x = L(HEAD.map((p, i) => [run[i], p[1]]), d);
      const Z = L(HEAD_Z.top, a) + (L(HEAD_Z.low, a) - L(HEAD_Z.top, a)) * v;
      const p = y > 760 ? [x, s * (flank(Math.max(200, x), Z) + 2), Z] : [nose.x(y) + faceX(FRONT, Z) * fade(y) - 3, s * y, Z];
      return { p, t: [a, v], full: true };
    };
    [1, -1].forEach(s => sheet('headlamp', range(0, 1, 6).map(v => range(0, 1, 40).map(a => lampAt(s, a, v))), [-1, s * .7, .3]));
    // and they stand up onto the corners of the hood: [share along the lamp, half width, X] of their back edge
    const CROWNS = [[0, 815, 340], [.2, 740, 312], [.4, 645, 268], [.6, 565, 262], [.75, 522, 215], [.9, 495, 150], [1, 430, 122]];
    const hoodZ = (X, y) => { const E = half(X), e = X < 200 ? 690 : rim(X), c = Math.max(L(CROWN, X), e); return e + (c - e) * (1 - Math.pow(Math.min(1, Math.abs(y) / E), 2.6)); };
    const capAt = (s, a, w) => {
      const p = lampAt(s, a, 0).p, y = L(CROWNS.map(q => [q[0], q[1]]), a), X = L(CROWNS.map(q => [q[0], q[2]]), a);
      const end = [X, s * Math.min(y, half(X) + 2), hoodZ(X, y) + 3], swell = Math.sin(Math.PI * w) * 38 * Math.sin(Math.PI * (.08 + .84 * a));
      return { p: p.map((q, i) => q + (end[i] - q) * w + (i === 2 ? swell : 0)), t: [a, .22 * w] };
    };
    [1, -1].forEach(s => sheet('headlamp', range(0, 1, 8).map(w => range(0, 1, 40).map(a => capAt(s, a, w))), [-.2, s * .3, 1]));

    // the trunk's opening: down each side of the lid and on down the back face
    const OPENING = D.model.trunk.half;
    const OPEN = [[992, OPENING], [905, OPENING], [868, 600], [716, 590]];      // [height, half width]
    [1, -1].forEach(s => {
      const lid = range(3770, 4200, 14).map(X => { const e = half(X), c = Math.max(L(CROWN, X), rim(X)), t = OPENING / e; return [X, s * OPENING, rim(X) + (c - rim(X)) * (1 - Math.pow(t, 2.6)) + 3]; });
      const down = range(0, 1, 16).map(f => { const Z = 992 - 276 * f, y = L(OPEN.map(q => [q[0], q[1]]).reverse(), Z); return backAt(s * y, Z, 4); });
      const path = lid.concat(down);
      path.slice(1).forEach((q, i) => {
        const p = path[i], w = s * 5;
        quad('tyre', [[p[0], p[1] - w, p[2]], [p[0], p[1] + w, p[2]], [q[0], q[1] + w, q[2]], [q[0], q[1] - w, q[2]]], [[0, 0], [0, 0], [0, 0], [0, 0]], [1, 0, 1]);
      });
    });

    // the tail lamps, flush, rounded, and parted where the trunk opens: red above, clear on the wing and amber on the lid
    const RAD = 48, ZL = 716, ZH = 868;
    const lamp = (s, along, length, under) => {
      // columns along the lamp, closer together at the ends where the corners turn
      const ds = range(0, 1, 30).map(f => length * (1 - Math.cos(Math.PI * f)) / 2);
      const inset = d => { const e = Math.min(d, length - d); return e >= RAD ? 0 : RAD - Math.sqrt(Math.max(0, RAD * RAD - (RAD - e) * (RAD - e))); };
      [['red', d => Math.max(765, ZL + inset(d)), d => ZH - inset(d)], [under, d => ZL + inset(d), d => Math.min(765, ZH - inset(d))]].forEach(([id, z0, z1]) =>
        sheet(id, range(0, 1, 4).map(f => ds.map(d => ({ p: along(d, z0(d) + (z1(d) - z0(d)) * f, s), t: [0, 0] }))), [1, s * .7, .2]));
    };
    // the outer part runs from the flank round the corner to the opening: d is measured along it
    const side = 4180 - 4060, corner = tape(TAIL.slice().reverse()), back = TAIL.slice().reverse();
    const toOpen = L(back.map((p, i) => [p[0], corner[i]]).reverse(), 602);
    [1, -1].forEach(s => {
      lamp(s, (d, Z) => {
        if (d < side) { const x = 4060 + d; return [x, s * (flank(x, Z) + 2), Z]; }
        const y = L(back.map((p, i) => [corner[i], p[0]]), d - side);
        return backAt(s * y, Z, 3);
      }, side + toOpen, 'clear');
      lamp(s, (d, Z) => backAt(s * (578 - d), Z, 3), 578 - 405, 'orange');
    });

    // ---- what shows underneath and inside, all dark ----
    const dark = (p, out) => quad('tyre', p, [[0, 0], [0, 0], [0, 0], [0, 0]], out);
    dark([[455, -836, 234], [455, 836, 234], [3900, 836, 238], [3900, -836, 238]], [0, 0, 1]);
    dark([[60, -430, 205], [60, 430, 205], [455, 800, 236], [455, -800, 236]], [0, 0, 1]);
    [790, 3410].forEach(x => [1, -1].forEach(s => dark([[x - 350, s * 605, 230], [x + 350, s * 605, 230], [x + 350, s * 605, 660], [x - 350, s * 605, 660]], [0, s, 0])));
    [790, 3410].forEach(x => [1, -1].forEach(s => [-350, 350].forEach(dx => dark([[x + dx, s * 605, 230], [x + dx, s * 806, 230], [x + dx, s * 806, 660], [x + dx, s * 605, 660]], [1, 0, 0]))));
    // and a lid on each wheel well, out to the flank
    [790, 3410].forEach(x => [1, -1].forEach(s => dark([[x - 350, s * 605, 650], [x + 350, s * 605, 650], [x + 350, s * 832, 650], [x - 350, s * 832, 650]], [0, 0, 1])));
    dark([[1180, -700, 872], [1180, 700, 872], [1640, 740, 872], [1640, -740, 872]], [0, 0, 1]);
    dark([[1640, -740, 872], [1640, 740, 872], [1670, 740, 430], [1670, -740, 430]], [1, 0, 0]);
    // the back of the cabin: the seat and the shelf, so that nothing shows through from one end to the other
    dark([[3500, -832, 236], [3500, 832, 236], [3500, 800, 930], [3500, -800, 930]], [-1, 0, 0]);
    dark([[3500, -800, 930], [3500, 800, 930], [3900, 790, 960], [3900, -790, 960]], [0, 0, 1]);
    // and down the middle, a dark that no eye at the windscreen can see past
    [[[1700, 236], [1700, 960], [2150, 1270], [2150, 236]], [[2150, 236], [2150, 1270], [2900, 1300], [2900, 236]], [[2900, 236], [2900, 1300], [3500, 1160], [3500, 236]]]
      .forEach(q => dark(q.map(([X, Z]) => [X, 0, Z]), [0, 1, 0]));
    // a line of processors inside the foot of the windscreen
    const chip = (x, y) => [[1262 + y * 55, -640 + x * 1280, 897], [x, y]];
    const line = [chip(0, 0), chip(1, 0), chip(1, 1), chip(0, 1)];
    quad('dash', line.map(q => q[0]), line.map(q => q[1]), [0, 0, 1]);

    // ---- the cat: a :CueCat lying across the dash, nose to the car's left ----
    // along its back: [share of the length, half width, height]
    const CAT = [[0, 9, 9], [.07, 25, 27], [.22, 33, 40], [.4, 29, 36], [.55, 22, 27], [.68, 20, 23], [.78, 27, 31], [.88, 24, 27], [1, 17, 15]];
    const catAt = (l, w, z) => [1410 + w, 180 + l * 160, 880 + z];
    const flat = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]];
    const ring = ([l, w, h]) => range(0, Math.PI, 12).map(a => catAt(l, -Math.cos(a) * w, Math.sin(a) * h));
    CAT.slice(1).forEach((c, i) => {
      const a = ring(CAT[i]), b = ring(c), mid = catAt((c[0] + CAT[i][0]) / 2, 0, 0);
      for (let j = 0; j < 12; j++) {
        const m = [(a[j][0] + b[j + 1][0]) / 2, 0, (a[j][2] + b[j + 1][2]) / 2];
        quad('cuecat', [a[j], a[j + 1], b[j + 1], b[j]], flat, [m[0] - mid[0], 0, m[2] - mid[2]]);
      }
    });
    [[CAT[0], -1], [CAT[CAT.length - 1], 1]].forEach(([c, s]) => { const r = ring(c); for (let j = 1; j < 11; j++) tri('cuecat', [r[0], r[j], r[j + 1]], flat, [0, s, 0]); });
    // two ears
    [-13, 13].forEach(w => {
      const tip = catAt(.8, w * 1.15, 45), base = [catAt(.74, w - 7, 25), catAt(.74, w + 7, 25), catAt(.88, w + 6, 22), catAt(.88, w - 6, 22)];
      base.forEach((p, i) => tri('cuecat', [p, base[(i + 1) % 4], tip], flat, [p[0] + base[(i + 1) % 4][0] - 2 * (1410 + w), p[1] + base[(i + 1) % 4][1] - 2 * catAt(.8, 0, 0)[1], 20]));
    });
    // the window it reads through, in its nose; a red bass clef on its rump; a centimetre of tail
    quad('trim', [catAt(1.004, -7, 2), catAt(1.004, 7, 2), catAt(1.004, 7, 9), catAt(1.004, -7, 9)], flat, [0, 1, 0]);
    const clef = (l, w) => catAt(l, w, 40.8 - Math.pow(w / 33, 2) * 14 - Math.abs(l - .22) * 22);
    const arc = range(-.3, Math.PI * 1.35, 10).map(a => [.2 - Math.sin(a) * .07, -Math.cos(a) * 13]);
    arc.slice(1).forEach(([l, w], i) => { const [k, v] = arc[i]; quad('red', [clef(k, v), clef(l, w), clef(l + .025, w * .5), clef(k + .025, v * .5)], flat, [0, 0, 1]); });
    [.17, .24].forEach(l => quad('red', [clef(l, 16), clef(l + .03, 16), clef(l + .03, 21), clef(l, 21)], flat, [0, 0, 1]));
    quad('mirror', [catAt(-.065, -3, 8), catAt(.01, -3, 8), catAt(.01, 3, 8), catAt(-.065, 3, 8)], flat, [0, 0, 1]);

    // ---- the model's own mirrors and wipers ----
    Object.entries(MESH).forEach(([kind, m]) => {
      const v = new Int16Array(bytes(m.v).buffer), f = new Uint16Array(bytes(m.f).buffer);
      const P = i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], id = kind === 'wiper' ? 'mirror' : kind;
      for (let i = 0; i < f.length; i += 3) {
        const p = [f[i], f[i + 1], f[i + 2]].map(P).map(q => kind === 'wiper' ? [q[0], q[1], q[2] + 34] : q), n = cross(...p).map(x => -x);
        const uv = [[0, 0], [0, 0], [0, 0]];
        p.forEach((q, k) => tris[id].push(...to3(...q), ...uv[k], lit(n)));
      }
    });
    // wheels, a little larger here than on the flat panels, to fill the model's arches
    const q4 = (id, ...p) => [0, 1, 2, 0, 2, 3].forEach(i => tris[id].push(...p[i], .9));
    D.wheels.forEach((w, wi) => [1, -1].forEach(s => {
      const hub = (s > 0 ? 0 : 2) + wi, out = s * 812, inn = s * 610, N = 32, r = 300, zc = 298;
      for (let i = 0; i < N; i++) {
        const [a, b] = [i, i + 1].map(k => k / N * 2 * Math.PI);
        const rimP = (t, y) => [...to3(w.x + Math.cos(t) * r, y, zc + Math.sin(t) * r), 0, 0];
        const cap = t => [...to3(w.x + Math.cos(t) * r, out, zc + Math.sin(t) * r), (100 + hub * 200 + s * Math.cos(t) * 98) / 800, (100 - Math.sin(t) * 98) / 200];
        const mid = [...to3(w.x, out, zc), (100 + hub * 200) / 800, .5];
        q4('hubcaps', mid, cap(a), cap(b), mid);
        q4('tyre', rimP(a, out), rimP(b, out), rimP(b, inn), rimP(a, inn));
      }
    }));
    // the antenna, a whip from the front left of the roof
    const { x, y, z, tip } = D.antenna;
    [[9, 0], [0, 9]].forEach(([dy, dz]) => q4('metal', ...[[x, y - dy, z - dz - 50], [x, y + dy, z + dz - 50], [tip[0], tip[1] + dy / 2, tip[2] + dz / 2], [tip[0], tip[1] - dy / 2, tip[2] - dz / 2]].map(p => [...to3(...p), 0, 0])));
    return tris;
  }

  const VS = 'attribute vec3 p;attribute vec2 t;attribute float s;uniform mat4 m;varying vec2 v;varying float k;void main(){v=t;k=s;gl_Position=m*vec4(p,1.);}';
  const FS = 'precision highp float;uniform sampler2D tex;uniform float id;uniform float pick;uniform float thin;uniform float skin;varying vec2 v;varying float k;' +
    'void main(){if(skin>.5&&!gl_FrontFacing){gl_FragColor=pick>.5?vec4(0.):vec4(.03,.03,.035,1.);return;}vec4 c=texture2D(tex,v);if(thin>.5&&c.a<(pick>.5?.6:.02))discard;if(pick>.5){gl_FragColor=vec4(v,id/255.,1.);}else if(thin>.5){gl_FragColor=vec4(c.rgb*k,c.a);}else{vec3 b=vec3(.075,.075,.086);gl_FragColor=vec4(mix(b,c.rgb,c.a)*k,1.);}}';

  // canvas: where to draw. onHover({panel, x, y} or null).
  function view(canvas, onHover) {
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = n => gl.getAttribLocation(pr, n), uni = n => gl.getUniformLocation(pr, n);
    const A = [loc('p'), loc('t'), loc('s')]; A.forEach(a => gl.enableVertexAttribArray(a));
    const U = { m: uni('m'), id: uni('id'), pick: uni('pick'), thin: uni('thin'), skin: uni('skin') };
    const mesh = build(), buffers = {}, textures = {};
    IDS.forEach(id => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh[id]), gl.STATIC_DRAW);
      buffers[id] = [b, mesh[id].length / 6];
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(FLAT[id] || [22, 22, 25, 255]));
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      textures[id] = t;
    });
    if (D.lampArt) { gl.bindTexture(gl.TEXTURE_2D, textures.headlamp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, D.lampArt()); }
    if (D.dashArt) { gl.bindTexture(gl.TEXTURE_2D, textures.dash); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, D.dashArt()); }
    let yaw = .55, pitch = .3, dist = 3000, waiting = false;

    function matrix() {
      const a = canvas.width / canvas.height, f = 1 / Math.tan(.3), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const d = dist * .72 * Math.max(1, 1.5 / a), near = 100, far = 12000;
      // view = translate(0,0,-d) · rotateX(pitch) · rotateY(-yaw), then perspective; column major
      const V = [cy, sp * sy, -cp * sy, 0, 0, cp, sp, 0, sy, -sp * cy, cp * cy, 0, 0, -30, -d, 1];
      const P = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
      const M = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) M[c * 4 + r] += P[k * 4 + r] * V[c * 4 + k];
      return M;
    }
    function render(pick) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.m, false, matrix()); gl.uniform1f(U.pick, pick ? 1 : 0);
      IDS.forEach((id, i) => {
        const [b, n] = buffers[id];
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.vertexAttribPointer(A[0], 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(A[1], 2, gl.FLOAT, false, 24, 12); gl.vertexAttribPointer(A[2], 1, gl.FLOAT, false, 24, 20);
        gl.bindTexture(gl.TEXTURE_2D, textures[id]); gl.uniform1f(U.id, i + 1);
        const thin = id === 'windscreen' || id === 'dash';
        gl.uniform1f(U.thin, thin ? 1 : 0); gl.uniform1f(U.skin, SKINS.includes(id) ? 1 : 0);
        if (thin && !pick) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES, 0, n);
      });
    }
    function draw() {
      if (waiting) return; waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        const w = Math.round(canvas.clientWidth * (g.devicePixelRatio || 1)), h = Math.round(canvas.clientHeight * (g.devicePixelRatio || 1));
        if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
        render(false);
      });
    }
    function pickAt(e) {
      const r = canvas.getBoundingClientRect(), px = new Uint8Array(4);
      render(true);
      gl.readPixels(Math.round((e.clientX - r.left) / r.width * canvas.width), Math.round((r.bottom - e.clientY) / r.height * canvas.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      render(false);
      const id = px[3] === 255 && IDS[px[2] - 1];
      if (!id || !D.panels[id]) return null;
      const p = D.panels[id];
      return { panel: id, x: px[0] / 255 * p.w, y: px[1] / 255 * p.h };
    }

    const fingers = new Map(); let pinch = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); onHover(pickAt(e)); });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, e => { fingers.delete(e.pointerId); pinch = 0; }));
    canvas.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId);
      if (!was) return onHover(pickAt(e));
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomBy(pinch / d); pinch = d;
      } else turn((was[0] - e.clientX) * .008, (e.clientY - was[1]) * .006);
    });
    const turn = (dy, dp) => { yaw += dy; pitch = Math.max(-.05, Math.min(1.45, pitch + dp)); draw(); };
    const zoomBy = f => { dist = Math.max(1100, Math.min(5200, dist * f)); draw(); };
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .001)); }, { passive: false });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
      if (k) { turn(...k); e.preventDefault(); }
    });
    new ResizeObserver(draw).observe(canvas);

    return {
      wear(sources) {                      // {panel: canvas}
        Object.entries(sources).forEach(([id, src]) => {
          if (!textures[id] || id === 'cuecat') return;       // the cat in the round is its own white
          gl.bindTexture(gl.TEXTURE_2D, textures[id]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        });
        draw();
      },
      look(y, p) { yaw = y; pitch = p === undefined ? pitch : p; draw(); },
      draw
    };
  }
  D.view3d = view; D.buildMesh = build;
  if (typeof module !== 'undefined') module.exports = { build, IDS };
})(this);
