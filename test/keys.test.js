'use strict';
// Signing in at the Gatehouse (worker/tally/keys.mjs): invitations, passkeys, sessions, and what a session may write.
// The store is the real SQL of schema.sql, run on SQLite; GitHub and the authenticator are stand-ins.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const SITE = 'https://longestnow.org';
const HEAD = 'a'.repeat(40);
const pem = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs1', format: 'pem' });
const env = { GATE_SECRET: 'a-secret-for-tests', REPO: 'metasj/longestnow', GH_APP_ID: '1', GH_APP_KEY: pem, ORIGINS: SITE + ',https://www.longestnow.org' };

// D1's shape over SQLite.
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(__dirname, '../worker/tally/schema.sql'), 'utf8'));
  return {
    prepare(sql) {
      const q = db.prepare(sql.replace(/\?(\d+)/g, ':p$1'));
      const named = args => (args.length ? [Object.fromEntries(args.map((a, i) => ['p' + (i + 1), a]))] : []);
      const bound = args => ({
        run: async () => ({ meta: { changes: Number(q.run(...named(args)).changes) } }),
        first: async () => q.get(...named(args)) || null,
        all: async () => ({ results: q.all(...named(args)) }),
      });
      return { bind: (...args) => bound(args), ...bound([]) };
    },
  };
}

function github(log) {
  return async (url, init = {}) => {
    const at = url.replace('https://api.github.com', ''), method = init.method || 'GET';
    log.push({ method, at, body: init.body && JSON.parse(init.body), auth: init.headers.authorization });
    const answer = (json, status = 200) => new Response(JSON.stringify(json), { status });
    if (at.endsWith('/installation')) return answer({ id: 7 });
    if (at.endsWith('/access_tokens')) return answer({ token: 'ghs_app' }, 201);
    if (at === '/repos/metasj/longestnow') return answer({ permissions: { push: init.headers.authorization === 'Bearer github_pat_good_reviewer_token_123' } });
    if (at.includes('/git/commits/')) return answer({ tree: { sha: 'tree0' } });
    if (at.endsWith('/git/trees')) return answer({ sha: 'tree1' }, 201);
    if (at.endsWith('/git/commits')) return answer({ sha: 'made', html_url: 'https://github.com/x' }, 201);
    return answer({ ok: true });
  };
}

async function gatehouse(over = {}) {
  const gate = await import('../worker/tally/gate.mjs');
  const keys = await import('../worker/tally/keys.mjs');
  const db = d1(), log = [];
  let now = Date.now();
  const ask = async (step, body, { token, origin = SITE, method } = {}) => {
    const request = new Request('https://tally.example/gate/' + step, {
      method: method || (body ? 'POST' : 'GET'), body: body ? JSON.stringify(body) : undefined,
      headers: token ? { authorization: 'Bearer ' + token } : {},
    });
    const res = await gate.gateRoute(request, { ...env, ...over }, (status, b) => ({ status, body: b }), env.ORIGINS.split(',').includes(origin),
      { store: gate.d1Gate(db), keys: keys.d1Keys(db), fetcher: github(log), now });
    return res;
  };
  return { ask, log, later: ms => { now += ms; } };
}

// A passkey, as a browser would present it.
function authenticator() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = crypto.randomBytes(24).toString('base64url');
  const b = v => Buffer.from(v).toString('base64url');
  const data = (rp, flags) => Buffer.concat([crypto.createHash('sha256').update(rp).digest(), Buffer.from([flags, 0, 0, 0, 0])]);
  const client = (type, challenge, origin) => Buffer.from(JSON.stringify({ type, challenge, origin }));
  return {
    create: (challenge, { origin = SITE, rp = 'longestnow.org', flags = 0x45 } = {}) => ({ credential: id, publicKey: b(publicKey.export({ type: 'spki', format: 'der' })),
      clientData: b(client('webauthn.create', challenge, origin)), authData: b(data(rp, flags)) }),
    get: (challenge, { origin = SITE, rp = 'longestnow.org', flags = 0x05, key = privateKey } = {}) => {
      const raw = client('webauthn.get', challenge, origin), auth = data(rp, flags);
      const signature = crypto.sign('sha256', Buffer.concat([auth, crypto.createHash('sha256').update(raw).digest()]), key);
      return { credential: id, clientData: b(raw), authData: b(auth), signature: b(signature) };
    },
  };
}

const SPARE = 'github_pat_good_reviewer_token_123';
const challenge = async g => (await g.ask('key/challenge', {})).body.challenge;
async function join(g, role, name) {
  const code = (await g.ask('key/invite', { name, role }, { token: SPARE })).body.code;
  const key = authenticator();
  const res = await g.ask('key/enrol', { invite: code, name, ...key.create(await challenge(g)) });
  assert.strictEqual(res.status, 200, res.body.error);
  return { key, code, token: res.body.token, session: res.body };
}

test('without the GitHub App the Gatehouse says passkeys are not set up', async () => {
  const g = await gatehouse({ GH_APP_KEY: '' });
  assert.deepStrictEqual((await g.ask('key/status')).body, { ready: false });
  assert.strictEqual((await g.ask('key/challenge', {})).status, 503);
});

test('an invitation makes one account, once; the passkey then signs in for 60 days', async () => {
  const g = await gatehouse();
  const { key, code, token, session } = await join(g, 'moderator', 'Ada');
  assert.match(token, /^gk_[\w-]{43}$/);
  assert.strictEqual(session.name, 'Ada');
  assert.ok(Math.abs(session.expires - Date.now() - 60 * 864e5) < 60000);
  const again = await g.ask('key/enrol', { invite: code, ...authenticator().create(await challenge(g)) });
  assert.strictEqual(again.status, 403);

  const c = await challenge(g);
  const signed = await g.ask('key/signin', key.get(c));
  assert.strictEqual(signed.status, 200, signed.body.error);
  assert.strictEqual((await g.ask('key/signin', key.get(c))).status, 400, 'a challenge is good once');
  assert.strictEqual((await g.ask('queue', null, { token: signed.body.token })).status, 200, 'a moderator reads the queue');
  g.later(61 * 864e5);
  assert.strictEqual((await g.ask('repo/git/ref/heads/main', null, { token: signed.body.token })).status, 401, 'and ends after 60 days');
});

test('a wrong key, site, origin, unverified person or stale challenge is refused', async () => {
  const g = await gatehouse();
  const { key } = await join(g, 'moderator', 'Ada');
  const bad = async (opts, status) => assert.strictEqual((await g.ask('key/signin', key.get(await challenge(g), opts))).status, status, JSON.stringify(opts));
  await bad({ key: crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey }, 403);
  await bad({ rp: 'evil.example' }, 400);
  await bad({ origin: 'https://evil.example' }, 403);
  await bad({ flags: 0x01 }, 400);
  const c = await challenge(g);
  g.later(6 * 60 * 1000);
  assert.strictEqual((await g.ask('key/signin', key.get(c))).status, 400);
  assert.strictEqual((await g.ask('key/challenge', {}, { origin: 'https://evil.example' })).status, 403);
});

test('a session commits under content/ only, under the moderator’s name, with the App’s key', async () => {
  const g = await gatehouse();
  const { token } = await join(g, 'moderator', 'Ada');
  const commit = files => g.ask('repo/commit', { head: HEAD, files, message: 'Gatehouse: edit X' }, { token });
  const made = await commit({ 'content/garden/X.md': 'new', 'content/old.md': null });
  assert.strictEqual(made.status, 200, made.body.error);
  assert.strictEqual(made.body.sha, 'made');
  const tree = g.log.find(x => x.at.endsWith('/git/trees'));
  assert.strictEqual(tree.auth, 'Bearer ghs_app');
  assert.deepStrictEqual(tree.body.tree[1], { path: 'content/old.md', mode: '100644', type: 'blob', sha: null });
  const made_ = g.log.find(x => x.method === 'POST' && x.at.endsWith('/git/commits'));
  assert.strictEqual(made_.body.author.name, 'Ada');
  assert.strictEqual(g.log.at(-1).body.force, false);
  for (const file of ['theme/trowel.js', '.github/workflows/pages.yml', 'content/../lib/x.js', 'content//x', 'content/.hidden', 'site.json']) {
    assert.strictEqual((await commit({ [file]: 'x' })).status, 403, file);
  }
  assert.strictEqual((await g.ask('repo/commit', { head: HEAD, files: { 'content/a.md': 'x' } })).status, 401);
  assert.strictEqual((await g.ask('repo/contents/content/a.md?ref=main', null, { token })).status, 200);
  assert.strictEqual((await g.ask('repo/actions/secrets', null, { token })).status, 404);
});

test('only an owner invites and removes; removing ends the sessions at once; signing out ends one', async () => {
  const g = await gatehouse();
  const owner = await join(g, 'owner', 'SJ'), mod = await join(g, 'moderator', 'Ada');
  assert.strictEqual((await g.ask('key/invite', { name: 'Eve' }, { token: mod.token })).status, 403);
  assert.strictEqual((await g.ask('key/invite', { name: 'Eve' }, { token: 'github_pat_readonly_token_123456' })).status, 403);
  assert.strictEqual((await g.ask('key/invite', { name: 'Eve' })).status, 403);
  const people = (await g.ask('key/people', null, { token: owner.token })).body.people;
  assert.deepStrictEqual(people.map(p => p.name).sort(), ['Ada', 'SJ']);
  await g.ask('key/remove', { id: people.find(p => p.name === 'Ada').id }, { token: owner.token });
  assert.strictEqual((await g.ask('repo/git/ref/heads/main', null, { token: mod.token })).status, 401);
  assert.strictEqual((await g.ask('key/signin', mod.key.get(await challenge(g)))).status, 403);
  await g.ask('key/signout', {}, { token: owner.token });
  assert.strictEqual((await g.ask('repo/git/ref/heads/main', null, { token: owner.token })).status, 401);
});
