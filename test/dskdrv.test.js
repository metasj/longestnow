'use strict';
const test = require('node:test');
const assert = require('node:assert');
const car = '../content/projects/dskdrv/car/';
const D = require(car + 'layout.js');
const { build } = require(car + 'view3d.js');

test('every piece has a known kind and colour, and what shows of it is on its panel', () => {
  for (const [id, p] of Object.entries(D.panels)) {
    assert.ok(p.pieces.length, id);
    for (const q of p.pieces) {
      assert.ok(['d5', 'd35', 'd8', 'key', 'chip', 'cuecat'].includes(q.t), `${id} ${q.t}`);
      assert.ok(q.c.split('|').every(c => D.INK[c] || ['cream', 'gold'].includes(c)), `${id} ${q.c}`);
      for (const [x, y] of q.poly || [[q.x + q.w / 2, q.y + q.h / 2]]) assert.ok(x > -10 && y > -10 && x < p.w + 10 && y < p.h + 10, `${id} ${x},${y}`);
    }
  }
});

test('a cut disk is no bigger than its square', () => {
  const cut = Object.values(D.panels).flatMap(p => p.pieces).filter(p => p.poly);
  assert.ok(cut.length > 100);
  for (const p of cut) {
    assert.ok(D.area(p.poly) <= p.w * p.h + .01);
    for (const [x, y] of p.poly) assert.ok(x >= p.x - .01 && x <= p.x + p.w + .01 && y >= p.y - .01 && y <= p.y + p.h + .01);
  }
});

test('the roof carries four 8 inch disks', () => assert.equal(D.panels.roof.pieces.filter(p => p.t === 'd8').length, 4));

test('the model is whole and its skin stays on the panels', () => {
  for (const [id, v] of Object.entries(build())) {
    assert.ok(v.length && v.length % 6 === 0, id);
    for (let i = 0; i < v.length; i += 6) {
      assert.ok(v.slice(i, i + 6).every(Number.isFinite), id);
      assert.ok(v[i + 3] >= -.001 && v[i + 3] <= 1.001 && v[i + 4] >= -.001 && v[i + 4] <= 1.001, `${id} ${v[i + 3]},${v[i + 4]}`);
    }
  }
});

test('window keys: white on the sides, black front and back, in several shapes', () => {
  for (const [id, colour] of [['Lwindows', 'white'], ['Rwindows', 'white'], ['windscreen', 'black'], ['rearwindow', 'black']]) {
    const keys = D.panels[id].pieces.filter(p => p.t === 'key');
    assert.ok(keys.every(k => k.c === colour), id);
    for (const kind of ['cap', 'shift', 'enter', 'space']) assert.ok(keys.some(k => k.kind === kind), `${id} ${kind}`);
  }
});

test('the roof disks leave a bare edge, and the antenna stands on it', () => {
  const V = D.VIEWS.roof, edge = V.to(2500, 492, 0)[0], antenna = V.to(D.antenna.x, D.antenna.y, 0)[0];
  for (const p of D.panels.roof.pieces) for (const [x] of p.poly || [[p.x], [p.x + p.w]]) assert.ok(x <= edge + 1 && x >= V.w - edge - 1);
  assert.ok(antenna > edge);
});

test('8 inch disks go four together, edge to edge, in the room of nine', () => {
  const roof = D.panels.roof.pieces, eights = roof.filter(p => p.t === 'd8');
  const small = roof.find(p => p.t === 'd5'), side = 3 * small.w + 2 * .9;
  const xs = eights.map(p => p.x), ys = eights.map(p => p.y);
  assert.ok(Math.abs(Math.max(...xs) + eights[0].w - Math.min(...xs) - side) < .1);
  assert.ok(Math.abs(eights[1].x - eights[0].x - eights[0].w) < 1e-9 && Math.abs(eights[2].y - eights[0].y - eights[0].h) < 1e-9);
  assert.ok(Math.min(...ys) > 0);
  const mid = roof.findIndex(p => p.t === 'd5' && !p.poly);
  const found = D.blockAt(roof, mid);
  assert.equal(new Set(found.n).size, 9);
  assert.ok(found.n.every(i => roof[i].t === 'd5' && !roof[i].poly));
  assert.equal(D.blockAt(roof, mid, new Set([mid])), null);
});

test('labels: about one disk in two is branded, one in eight carries software', () => {
  const { dealLabels, BRANDS, SOFTWARE } = require(car + 'stickers.js');
  let s = 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const deals = Array.from({ length: 16000 }, () => dealLabels('d5', r));
  assert.ok(Math.abs(deals.filter(d => d.brand).length / 16000 - .5) < .02);
  assert.ok(Math.abs(deals.filter(d => d.soft != null).length / 16000 - .125) < .01);
  assert.equal(Object.keys(BRANDS).length, 8);
  assert.equal(SOFTWARE.length, 6);
  assert.ok(deals.every(d => d.soft == null || !SOFTWARE[d.soft].mac));
});

const of = (id, f) => D.panels[id].pieces.filter(f);

test('front bumper: nine chips over the plate, fifteen more each side, and sixteen disks a side', () => {
  const chips = of('fbumper', p => p.t === 'chip');
  assert.equal(chips.length, 40);   // the AMD badge on the grille is one of them
  assert.equal(chips.filter(p => p.c !== 'silver' && !p.label).length, 9);
  assert.equal(chips.filter(p => p.m).length, 1);
  const disks = of('fbumper', p => p.t === 'd35'), left = disks.filter(p => p.x + p.w / 2 < D.panels.fbumper.w / 2);
  assert.equal(left.length, 16);
  assert.equal(disks.length, 32);
  // no gap from the plate to the corner, and six of them are round it
  const low = left.map(p => p.x).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 1);
  assert.equal(low.length, 10);
  assert.ok(low.every((x, i) => !i || x - low[i - 1] < disks[0].w + 1));
});

test('rear: nine disks over the lamps, eleven across the bumper and one round each corner', () => {
  const top = Math.min(...of('trunkback', p => p.t === 'd5').map(p => p.y));
  assert.equal(of('trunkback', p => p.t === 'd5' && p.y === top).length, 9);
  assert.equal(of('rbumper', p => p.t === 'd5').length, 13);
  assert.equal(of('rbumper', p => p.t === 'd5' && p.m).length, 1);
});

test('the fuel door cuts the disks of the left side only, and each rear window has its upright', () => {
  const near = id => of(id, p => p.t === 'd5' && p.poly).length;
  assert.ok(near('L') - near('R') >= 4);
  assert.equal(D.windows.length, 3);
});

test('the chips and the cat lie flat on the dash, under the windscreen', () => {
  const m = build(), heights = id => m[id].filter((v, i) => i % 6 === 1);
  assert.equal(new Set(heights('dash')).size, 1);
  // the cat is a little solid thing: a few centimetres tall, resting on the dashboard
  const tall = Math.max(...heights('cuecat')) - Math.min(...heights('cuecat'));
  assert.ok(tall > 8 && tall < 20, String(tall));
  assert.ok(Math.abs(Math.min(...heights('cuecat')) - (880 - 650) * D.S) < 1);
});

test('the side keeps its lines: the rows of the rear quarter are the rows of the doors', () => {
  const tops = (from, to) => new Set(of('L', p => p.t === 'd5' && p.y < D.VIEWS.L.to(0, 0, D.PZ(466))[1] && p.x >= D.VIEWS.L.to(D.PX(from), 0, 0)[0] - 1 && p.x < D.VIEWS.L.to(D.PX(to), 0, 0)[0]).map(p => Math.round(p.y)));
  const doors = tops(350, 940), quarter = tops(960, 1230);
  assert.ok([...doors].every(y => quarter.has(y)));
});

test('trunk: nine columns on the lid over nine on the face, square', () => {
  const lid = of('trunktop', p => p.t === 'd5');
  assert.equal(lid.length, 18);
  for (const p of lid) assert.ok(Math.abs(p.w - p.h) < .01);
  const face = of('trunkback', p => p.t === 'd5' && p.y === 0);
  const mid = (p, id) => Math.round(p.x + p.w / 2 - D.panels[id].w / 2);
  assert.deepEqual(face.map(p => mid(p, 'trunkback')).sort((a, b) => a - b), lid.slice(0, 9).map(p => mid(p, 'trunktop')).sort((a, b) => a - b));
});

test('fifteen numbered panels, each item with one ID', () => {
  assert.deepEqual(D.flat.map(f => f.n), Array.from({ length: 15 }, (_, i) => i + 1));
  const ids = D.flat.flatMap(f => f.items.map(o => D.idOf(o.src, o.i)));
  assert.equal(new Set(ids).size, ids.length);
  // nothing but the cat goes without a number, on any surface
  for (const src of ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'windscreen', 'rearwindow', 'hubcaps']) {
    assert.deepEqual(D.panels[src].pieces.map((p, i) => i).filter(i => !D.idOf(src, i)), [], src);
  }
});

test('the numbers run from the top left of the flat car', () => {
  assert.equal(D.flat[10].items.length, 18);
  const first = n => { const o = D.flat[n - 1].items[0]; return D.panels[o.src].pieces[o.i]; };
  assert.equal(first(1).t, 'd35');
  assert.equal(first(14).t, 'd5');
});

test('each trunk side has a second line of three disks behind the wheel', () => {
  for (const n of [10, 12]) {
    const low = D.flat[n - 1].items.map(o => D.panels[o.src].pieces[o.i]).filter(p => p.t === 'd5' && Math.abs(p.y - D.VIEWS.L.to(0, 0, D.PZ(508))[1]) < 1);
    assert.equal(low.length, 3, 'panel ' + n);
  }
});

test('the roof is a whole number of disks', () => assert.ok(D.panels.roof.pieces.every(p => !p.poly)));

test('the mirrors stand inside the front window keys, over no disk', () => {
  const [front] = D.model.windows, bottom = Math.min(...front.map(p => p[1])), half = D.model.keycap / 2;
  for (const [x, z] of D.model.mirror) {
    assert.ok(z > bottom + half, `${x},${z} is down among the keys`);
    assert.ok(D.within(D.model.windows[0].map(p => p), x, z), `${x},${z} is off the window`);
  }
});

test('one size of 5¼ disk on the hood, the roof and the trunk', () => {
  const w = id => of(id, p => p.t === 'd5')[0].w;
  for (const id of ['hood', 'roof']) assert.ok(Math.abs(w(id) - w('trunktop')) < .2, id);
});

test('both door handles and the middle of the fuel door are level', () => {
  const mid = q => (q[1] + q[3]) / 2, [a, b] = D.model.handles;
  assert.equal(mid(a), mid(b));
  assert.ok(Math.abs(mid(D.model.fuelDoor) - mid(a)) < 2);
});

test('the hood carries whole disks only, a row longer than before', () => {
  const hood = D.panels.hood.pieces;
  assert.ok(hood.every(p => !p.poly));
  assert.equal(new Set(hood.map(p => Math.round(p.y))).size, 8);
  // the row at the nose is two short: the headlamps stand on those corners
  const nose = Math.max(...hood.map(p => p.y));
  assert.equal(hood.filter(p => p.y === nose).length, 6);
});

test('the right wing has its front disks under the lamp line, one of them lost', () => {
  const R = D.flat[3].items.map(o => D.panels[o.src].pieces[o.i]);
  assert.ok(R.filter(p => p.t === 'd5' && p.m).length === 1);
  for (const p of R.filter(p => p.t === 'd5' && p.poly && p.y === R[0].y && p.x < 860)) assert.ok(D.area(p.poly) > p.w * p.h * .3);
});

test('the trunk opening clears all eighteen lid disks', () => {
  const lid = D.panels.trunktop.pieces, half = D.model.trunk.half;
  assert.equal(lid.length, 18);
  // across the flat view 700 - x / S is the distance from the car's middle line, in mm
  assert.ok(lid.every(p => Math.abs(700 - p.x / D.S) < half && Math.abs(700 - (p.x + p.w) / D.S) < half));
});

test('rear bumper disks are the common size', () => {
  const big = D.panels.rbumper.pieces.filter(p => p.t === 'd5'), lid = D.panels.trunktop.pieces[0];
  assert.ok(big.every(p => Math.abs(p.w - lid.w) < 1 && p.w === p.h && p.x >= 0 && p.x + p.w <= D.panels.rbumper.w));
});
