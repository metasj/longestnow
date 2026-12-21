'use strict';
// Puzzles: each kind must be answerable by one click, and nothing but that click, in time, may pass.
const test = require('node:test');
const assert = require('node:assert');
const puzzles = require('../lib/puzzles');

const SECRET = 'a test secret';
const HOUR = 3600e3;

for (const kind of Object.keys(puzzles.KINDS)) {
  test(`${kind}: the answer lies inside the picture, and a click on it passes however it is dealt`, () => {
    for (let seed = 1; seed <= 150; seed++) {
      const answer = puzzles.sample(puzzles.seeded(seed), kind);
      assert.ok(answer.x >= answer.r / 2 && answer.x <= puzzles.WIDTH - answer.r / 2 && answer.y >= 0 && answer.y <= puzzles.HEIGHT, `seed ${seed}: answer off the picture`);
      assert.ok(answer.svg.startsWith('<svg') && answer.ask.length > 10);
      const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(seed), kind, now: 1000 });
      assert.ok(!('x' in dealt) && !('y' in dealt), 'a dealt puzzle does not carry its answer in the open');
      assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, x: answer.x, y: answer.y }, 2000).verdict, 'ok');
      assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, x: answer.x + answer.r - 1, y: answer.y }, 2000).verdict, 'ok', 'near enough counts');
      assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, x: answer.x + answer.r + 2, y: answer.y }, 2000).verdict, 'miss');
    }
  });
}

test('a click cannot be malformed into passing: bad tokens, bad numbers and stale puzzles are all refused plainly', () => {
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(7), kind: 'cube', now: 1000 });
  const answer = puzzles.sample(puzzles.seeded(7), 'cube');
  const click = { token: dealt.token, x: answer.x, y: answer.y };
  assert.strictEqual(puzzles.judge(SECRET, click, 1000 + 3 * HOUR).verdict, 'expired');
  assert.strictEqual(puzzles.judge('another secret', click, 2000).verdict, 'invalid');
  for (const junk of [undefined, {}, { token: 'nonsense', x: 1, y: 1 }, { ...click, x: 'left' }, { ...click, y: null }, { ...click, token: dealt.token.slice(2) }]) {
    assert.strictEqual(puzzles.judge(SECRET, junk, 2000).verdict, 'invalid');
  }
});

test('a pass is signed, short-lived, and not valid in the first moments after its puzzle was dealt', () => {
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(3), kind: 'peak', now: 1000 });
  const answer = puzzles.sample(puzzles.seeded(3), 'peak');
  const { pass } = puzzles.judge(SECRET, { token: dealt.token, x: answer.x, y: answer.y }, 1500);
  assert.strictEqual(puzzles.checkPass(SECRET, pass, 2000), 'too fast');
  assert.strictEqual(puzzles.checkPass(SECRET, pass, 6000), 'ok');
  assert.strictEqual(puzzles.checkPass(SECRET, pass, 1000 + 3 * HOUR), 'expired');
  assert.strictEqual(puzzles.checkPass('another secret', pass, 6000), 'invalid');
  for (const junk of [undefined, '', 'a.b', pass + '0', 'demo']) assert.strictEqual(puzzles.checkPass(SECRET, junk, 6000), 'invalid');
});

test('dealing at random reaches every kind', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(puzzles.deal(SECRET).kind);
  assert.deepStrictEqual([...seen].sort(), ['cube', 'mirror', 'odd', 'peak', 'saddle', 'spark']);
});

test('the picture is a short strip, and the question in words is dealt only when asked for', () => {
  assert.ok(puzzles.HEIGHT <= 60 && puzzles.WIDTH === 240);
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(3), kind: 'word', now: 1000 });
  assert.strictEqual(dealt.kind, 'word');
  assert.ok(!dealt.svg && !('text' in dealt), 'the answer is not sent along');
  const answer = puzzles.sample(puzzles.seeded(3), 'word').text;
  assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, text: 'nope' }, 2000).verdict, 'miss');
  assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, text: `  ${answer.toUpperCase()} ` }, 2000).verdict, 'ok');
  assert.strictEqual(puzzles.judge(SECRET, { token: dealt.token, x: 5, y: 5 }, 2000).verdict, 'invalid', 'a click does not answer a question in words');
});

test('every puzzle carries a difficulty from 1 to 6, and dealing covers a range of them', () => {
  const seen = new Set();
  for (const kind of [...Object.keys(puzzles.KINDS), 'word']) {
    const levels = new Set();
    for (let seed = 1; seed <= 200; seed++) {
      const { level } = puzzles.sample(puzzles.seeded(seed), kind);
      assert.ok(Number.isInteger(level) && level >= 1 && level <= puzzles.TOP, `${kind} seed ${seed}: level ${level}`);
      levels.add(level); seen.add(level);
    }
    assert.ok(levels.size >= 2, `${kind} should not always be the same difficulty`);
    assert.ok(puzzles.RUBRIC[kind], `${kind} has a line in the rubric`);
  }
  assert.deepStrictEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(9), kind: 'cube', now: 1000 });
  assert.ok(Number.isInteger(dealt.level), 'the level travels with the dealt puzzle');
});

test('the question in words is asked three ways, each with exactly one right answer', () => {
  const asked = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const q = puzzles.sample(puzzles.seeded(seed), 'word');
    const list = q.ask.match(/^Of the words (.+?): /)[1].split(', ');
    assert.ok(list.length === 3 || list.length === 4);
    assert.ok(list.includes(q.text));
    if (/starting “(.)”/.test(q.ask)) {
      asked.add('letter');
      const letter = q.ask.match(/starting “(.)”/)[1];
      assert.deepStrictEqual(list.filter(w => w[0] === letter), [q.text]);
    } else if (/alphabetically/.test(q.ask)) {
      asked.add('alphabet');
      const sorted = list.slice().sort();
      assert.strictEqual(q.text, /last/.test(q.ask) ? sorted.at(-1) : sorted[0]);
    } else {
      asked.add('position');
    }
  }
  assert.deepStrictEqual([...asked].sort(), ['alphabet', 'letter', 'position']);
  const dealt = new Set();
  for (let i = 0; i < 6; i++) dealt.add(puzzles.deal(SECRET, { kind: 'word' }).ask.replace(/^Of the words .+?: /, '').split(' ').slice(0, 5).join(' '));
  assert.ok(dealt.size >= 3, 'live dealing rotates among the ways of asking');
});

test('the question in words fits one line, so the puzzle stays two lines tall', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const q = puzzles.sample(puzzles.seeded(seed), 'word');
    assert.ok(q.short.length <= 44, q.short);   // about 250px at the size shown, in a 261px column
    assert.ok(q.short.endsWith(q.ask.match(/^Of the words (.+?): /)[1]));
  }
});

test('the mirror puzzle: exactly one shape is turned over, and the rest are only turned', () => {
  // Signed area tells a shape from its mirror image, whatever the turn.
  const area = d => { const p = d.slice(1, -1).split('L').map(q => q.split(' ').map(Number)); let a = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; }); return a; };
  for (let seed = 1; seed <= 150; seed++) {
    const q = puzzles.sample(puzzles.seeded(seed), 'mirror');
    const signs = [...q.svg.matchAll(/d="(M[^"]+Z)"/g)].map(m => Math.sign(area(m[1])));
    assert.strictEqual(signs.length, 5);
    assert.strictEqual(new Set(signs).size, 2);
    assert.ok([1, 4].includes(signs.filter(x => x === signs[0]).length), `seed ${seed}: one and only one is mirrored`);
  }
});

test('level 6 is reached by the hardest kinds, and only by them', () => {
  const sixes = new Set();
  for (const kind of Object.keys(puzzles.KINDS)) for (let seed = 1; seed <= 300; seed++) if (puzzles.sample(puzzles.seeded(seed), kind).level === 6) sixes.add(kind);
  assert.deepStrictEqual([...sixes].sort(), ['mirror', 'saddle']);
});
