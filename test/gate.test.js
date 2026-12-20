'use strict';
// The Gatehouse: comments on the static site, held by the Worker until a reviewer approves them in the Trowel.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const puzzles = require('../lib/puzzles');
const gate = require('../lib/gate');
const { site, make, page, read } = require('./helpers');

const SECRET = 'test-secret-for-the-gatehouse';
const SITE = 'https://longestnow.org';
const env = { GATE_SECRET: SECRET, REPO: 'metasj/longestnow', PASS_MIN_MS: '0' };
const load = () => import('../worker/tally/gate.mjs');

// An in-memory store with the same shape as the Worker's D1 store.
function memory() {
  const pending = [], spent = {}, feedback = [{ id: 1, t: '2026-12-20T10:00:00Z', page: '/', name: 'Ann', text: 'Lovely.' }];
  return {
    pending, spent, feedback,
    counts: post => ({ all: pending.length, post: pending.filter(c => c.post === post).length }),
    add: c => { pending.push({ ...c }); },
    list: () => pending.map(c => ({ ...c })),
    remove: id => { const i = pending.findIndex(c => c.id === id); if (i >= 0) pending.splice(i, 1); },
    once: k => (k in spent ? false : (spent[k] = 1, true)),
    misses: k => spent[k] || 0,
    miss: k => { spent[k] = (spent[k] || 0) + 1; },
    prune: () => {},
    feedback: () => feedback.slice(),
    dropFeedback: id => { const i = feedback.findIndex(f => f.id === id); if (i >= 0) feedback.splice(i, 1); },
  };
}

// GitHub, as far as the reviewer check needs it: one good token that can push.
const github = async (url, { headers }) => {
  const ok = headers.authorization === 'Bearer github_pat_good_reviewer_token_123';
  const push = ok || headers.authorization === 'Bearer github_pat_readonly_token_123456';
  return new Response(JSON.stringify({ permissions: { push: ok } }), { status: push ? 200 : 401 });
};

function harness(store = memory()) {
  const reply = (status, body) => ({ status, body });
  return async (step, body, { fromSite = true, token, method } = {}) => {
    const { gateRoute } = await load();
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    const request = new Request(`https://tally.example/gate/${step}`, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined });
    return gateRoute(request, env, reply, fromSite, { store, fetcher: github });
  };
}

// A pass made directly, as /gate/puzzle would hand one back.
function pass() {
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(7), now: Date.now() - 10000 });
  const s = puzzles.sample(puzzles.seeded(7));
  return puzzles.judge(SECRET, { token: dealt.token, x: s.x, y: s.y, text: s.text }).pass;
}

test('a stranger solves a puzzle, comments, and the comment is held, not published', async () => {
  const store = memory(), ask = harness(store);
  const dealt = (await ask('challenge', { kind: '' })).body.challenge;
  assert.ok(dealt.token && dealt.svg && !('x' in dealt), 'the answer never travels in the open');
  const p = pass();
  const res = await ask('comment', { post: '9001', page: '/w/mulch/', author: 'Ann', body: 'A thought.\r\nTwo lines.', pass: p, anchor: { exact: '  some   words ', prefix: 'x', suffix: 'y' } });
  assert.deepStrictEqual(res, { status: 200, body: { status: 'held' } });
  assert.strictEqual(store.pending.length, 1);
  const c = store.pending[0];
  assert.match(c.id, /^\d{8}T\d{6}-[0-9a-f]{6}$/);
  assert.strictEqual(c.body, 'A thought.\nTwo lines.');
  assert.deepStrictEqual(c.anchor, { exact: 'some words', prefix: 'x', suffix: 'y' });
});

test('a pass buys one comment; a missing or forged pass buys none', async () => {
  const ask = harness();
  const p = pass();
  const first = await ask('comment', { post: '9001', author: 'Ann', body: 'One.', pass: p });
  const again = await ask('comment', { post: '9001', author: 'Ann', body: 'Two.', pass: p });
  const none = await ask('comment', { post: '9001', author: 'Ann', body: 'Three.' });
  const forged = await ask('comment', { post: '9001', author: 'Ann', body: 'Four.', pass: '1.2.abc' });
  assert.strictEqual(first.status, 200);
  assert.strictEqual(again.status, 400);
  assert.match(again.body.error, /already used/);
  assert.strictEqual(none.status, 400);
  assert.strictEqual(forged.status, 400);
});

test('the honeypot, an empty comment, a bad page number and other sites are refused', async () => {
  const ask = harness();
  assert.strictEqual((await ask('comment', { post: '9001', author: 'Bot', body: 'x', website: 'spam.example', pass: pass() })).status, 400);
  assert.strictEqual((await ask('comment', { post: '9001', author: 'Ann', body: '  ', pass: pass() })).status, 400);
  assert.strictEqual((await ask('comment', { post: '../x', author: 'Ann', body: 'Hi', pass: pass() })).status, 400);
  assert.strictEqual((await ask('challenge', {}, { fromSite: false })).status, 403);
});

test('a right answer earns a pass; three wrong ones bring a fresh puzzle', async () => {
  const ask = harness();
  const dealt = puzzles.deal(SECRET, { rnd: puzzles.seeded(11) }), s = puzzles.sample(puzzles.seeded(11));
  const good = await ask('puzzle', { token: dealt.token, x: s.x, y: s.y, text: s.text });
  assert.ok(good.body.pass);
  assert.strictEqual(puzzles.checkPass(SECRET, good.body.pass, Date.now(), { minMs: 0 }), 'ok');
  const other = (await ask('challenge', {})).body.challenge;
  const wrong = { token: other.token, x: -50, y: -50 };
  const one = await ask('puzzle', wrong), two = await ask('puzzle', wrong), three = await ask('puzzle', wrong);
  assert.strictEqual(one.body.challenge, null);
  assert.strictEqual(two.body.challenge, null);
  assert.ok(three.body.challenge && three.body.challenge.token !== other.token);
});

test('a full queue says so instead of growing without end', async () => {
  const store = memory(), ask = harness(store);
  for (let i = 0; i < gate.CAPS.perPost; i++) store.pending.push({ id: `x${i}`, post: '9001' });
  const res = await ask('comment', { post: '9001', author: 'Ann', body: 'Late.', pass: pass() });
  assert.strictEqual(res.status, 429);
});

test('only a key that can push to the repository may read or clear the queue', async () => {
  const store = memory(), ask = harness(store);
  await ask('comment', { post: '9001', author: 'Ann', body: 'Held.', pass: pass() });
  assert.strictEqual((await ask('queue')).status, 401);
  assert.strictEqual((await ask('queue', null, { token: 'github_pat_readonly_token_123456' })).status, 401);
  const q = await ask('queue', null, { token: 'github_pat_good_reviewer_token_123' });
  assert.strictEqual(q.status, 200);
  assert.strictEqual(q.body.comments.length, 1);
  assert.strictEqual(q.body.comments[0].path, `content/comments/9001/${store.pending[0].id}.md`);
  assert.strictEqual(q.body.feedback[0].text, 'Lovely.');
  assert.strictEqual((await ask('done', { id: store.pending[0].id }, { token: 'github_pat_good_reviewer_token_123' })).status, 200);
  assert.strictEqual(store.pending.length, 0);
  await ask('comment', { post: '9001', author: 'Bo', body: 'One.', pass: pass() });
  await ask('comment', { post: '9002', author: 'Cy', body: 'Two.', pass: pass() });
  const both = store.pending.map(c => c.id);
  assert.strictEqual((await ask('done', { ids: both }, { token: 'github_pat_good_reviewer_token_123' })).status, 200);
  assert.strictEqual(store.pending.length, 0, 'a batch is forgotten in one call');
  assert.strictEqual((await ask('done', { ids: ['../x'] }, { token: 'github_pat_good_reviewer_token_123' })).status, 400);
  await ask('done', { feedback: 1 }, { token: 'github_pat_good_reviewer_token_123' });
  assert.strictEqual(store.feedback.length, 0);
});

test('without its secret the Gatehouse answers that comments are not set up, and takes nothing', async () => {
  const { gateRoute } = await load();
  const res = await gateRoute(new Request('https://tally.example/gate/challenge', { method: 'POST', body: '{}' }), {}, (status, body) => ({ status, body }), true, { store: memory() });
  assert.strictEqual(res.status, 503);
});

test('an approved comment, written as the Trowel writes it, is baked into its page like any other', async () => {
  const store = memory(), ask = harness(store);
  await ask('comment', { post: '9001', page: '/w/x/', author: 'Ann "the reader"', body: 'Quoted: "yes".\n\n---\nnot a header', pass: pass(), anchor: { exact: 'held and baked' } });
  const c = (await ask('queue', null, { token: 'github_pat_good_reviewer_token_123' })).body.comments[0];
  const text = '---\n' + c.header + '\n---\n' + c.body.trim() + '\n';   // what theme/trowel.js commits
  const parsed = matter(text);
  assert.deepStrictEqual(parsed.data, { author: 'Ann "the reader"', date: c.t, status: 'approved', via: 'gate', anchor: { exact: 'held and baked' } });
  assert.strictEqual(parsed.content.trim(), c.body);

  const dir = site();
  fs.mkdirSync(path.join(dir, 'content', 'comments', '9001'), { recursive: true });
  fs.writeFileSync(path.join(dir, c.path), text);
  const { index } = make(dir);
  const p = page(index, 9001);
  assert.ok(p.approved.some(a => a.id === c.id && a.author === 'Ann "the reader"'));
  assert.match(read(dir, 'out', p.url, 'index.html'), /Quoted: .*yes/);
});

test('the built pages tell the comment form where the Gatehouse is', () => {
  const dir = site();
  const conf = JSON.parse(read(dir, 'site.json'));
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...conf, gate: 'https://tally.example/gate/' }));
  make(dir);
  assert.match(read(dir, 'out', 'index.html'), /data-gate="https:\/\/tally\.example\/gate\/"/);
});
