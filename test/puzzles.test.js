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
  assert.deepStrictEqual([...seen].sort(), ['cube', 'odd', 'peak', 'saddle', 'spark']);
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
