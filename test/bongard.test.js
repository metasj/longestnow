// Bongard Atlas core (content/projects/bongard/atlas/atlas-core.js): families, kinship, clusters, umbrellas,
// the tag well, placement and the leak check, against the encyclopedia data the Atlas ships with.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const dir = path.join(__dirname, '..', 'content', 'projects', 'bongard', 'atlas');
const C = require(path.join(dir, 'atlas-core.js'));
const data = require(path.join(dir, 'data', 'problems.json'));
const ix = C.buildIndex(data.problems);

test('the data holds the encyclopedia, both sides of each problem', () => {
  assert.ok(data.problems.length > 500);
  const bp6 = ix.byId.get(6);
  assert.strictEqual(bp6.left, 'Triangle');
  assert.strictEqual(bp6.right, 'quadrilateral');
  assert.deepStrictEqual(bp6.n, [6, 6]);
  assert.ok(data.problems.filter(p => p.sheet != null).every(p => p.n[0] > 0 && p.n[1] > 0));
  assert.strictEqual(data.problems.filter(p => p.sheet != null).length, data.meta.drawn);
});

test('families shelve nearly every concept', () => {
  const other = [...ix.conceptCount.keys()].filter(c => C.familyOf(c).id === 'other');
  assert.ok(other.length <= 5, 'unshelved: ' + other.join(', '));
  assert.strictEqual(C.familyOf('triangle').id, 'shape');
  assert.strictEqual(C.familyOf('nesting').id, 'topology');
  assert.strictEqual(C.familyOf('self-reference').id, 'meta');
});

test('kinship finds BP6 a triangle-and-quadrilateral neighbour', () => {
  const near = C.neighbours(ix, ix.vectors.get(6), { exclude: [6], limit: 3 }).map(x => x.p.id);
  assert.ok(near.includes(10), 'BP10 among ' + near);
});

test('clusters cover every problem once, and each has an umbrella', () => {
  const cl = C.clusters(ix, 30);
  assert.strictEqual(cl.length, 30);
  const ids = cl.flatMap(c => c.members.map(p => p.id));
  assert.strictEqual(ids.length, data.problems.filter(p => !C.isPage(p)).length);
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(cl.every(c => / vs\. /.test(c.statement)));
});

test('the tag well hears the encyclopedia\'s words and their synonyms', () => {
  const t = C.suggestTags(ix, 'three triangles inside a circle').map(x => x.concept);
  assert.ok(t.includes('triangle') && t.includes('inside') && t.includes('three'), t.join(', '));
  const m = C.suggestTags(ix, 'the melody rises').map(x => x.concept);
  assert.ok(m.includes('increasing'), m.join(', '));
});

test('concept pages are kept apart, with their members', () => {
  const pages = data.problems.filter(C.isPage);
  if (!pages.length) return; // the mirror alone has none
  assert.ok(pages.every(p => Array.isArray(p.members)));
  assert.ok(Object.values(data.concepts).some(c => c.see));
});

test('placement names the gap when a medium is new', () => {
  const P = C.place(ix, { left: 'Rising pitch', right: 'falling pitch', concepts: ['increasing', 'decreasing'], medium: 'audio' });
  const F = C.frontierCounts(data.problems);
  assert.strictEqual(F.find(f => f.id === 'audio').count, 0);
  assert.ok(P.near.length > 0);
  assert.ok(P.families.some(f => f.id === 'size'));
});

test('the leak check finds a side door, and no door where there is none', () => {
  const L = [1, 2, 3, 2, 1, 3].map(x => ({ ink: x, pieces: x % 2 })), R = [5, 6, 7, 5, 8, 6].map(x => ({ ink: x, pieces: x % 2 }));
  const rows = C.leakCheck(L, R);
  assert.ok(rows.find(r => r.name === 'ink').clean);
  assert.ok(!rows.find(r => r.name === 'pieces').clean);
});

test('pixel measures count pieces and holes', () => {
  const w = 20, h = 20, px = new Uint8Array(w * h).fill(255);
  for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) if (y === 4 || y === 11 || x === 4 || x === 11) px[y * w + x] = 0; // a ring
  for (let y = 14; y < 18; y++) for (let x = 14; x < 18; x++) px[y * w + x] = 0; // a block
  const f = C.pixelFeatures(px, w, h);
  assert.strictEqual(f.pieces, 2);
  assert.strictEqual(f.holes, 1);
});
