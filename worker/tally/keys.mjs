// The Gatehouse's keys: moderators sign in with a passkey, and the Gatehouse writes to the repository for them.
// Steps to turn it on are in docs/gate.md, "Signing in". Without the GitHub App's two secrets these routes
// answer 503 and the site keeps working with a GitHub token (the spare key).
//
//   GET  /gate/key/status                    {ready}: whether passkeys are set up here
//   POST /gate/key/challenge                 a number to sign, good once, for five minutes
//   POST /gate/key/enrol   {invite, …}       a one-time invite makes a passkey into an account, and signs in
//   POST /gate/key/signin  {credential, …}   a signed challenge starts a session
//   POST /gate/key/signout                   ends this session
//   GET  /gate/key/people   (owner)          who holds a key
//   POST /gate/key/invite   (owner) {name, role}   a one-time code, good for seven days
//   POST /gate/key/remove   (owner) {id}     ends an account and its sessions at once
//   GET  /gate/repo/…       (signed in)      reads of the repository, passed on to GitHub
//   POST /gate/repo/commit  (signed in) {head, files, message}   one commit, under content/ only
//
// A session is a random token; only its SHA-256 is stored. Passkeys are public keys: nothing here is a password.
import crypto from 'node:crypto';

const DAY = 24 * 60 * 60 * 1000;
export const SESSION_DAYS = 60;
const INVITE_DAYS = 7;
const MAX_COMMIT = 8 * 1024 * 1024;
const AGENT = 'longestnow-gatehouse';

export function d1Keys(db) {
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
  const first = (sql, ...args) => db.prepare(sql).bind(...args).first();
  return {
    addInvite: x => run('INSERT INTO gate_invites (k, name, role, expires) VALUES (?1, ?2, ?3, ?4)', x.k, x.name, x.role, x.expires),
    invite: k => first('SELECT k, name, role, expires FROM gate_invites WHERE k = ?1', k),
    // True for the one request that uses the invite up.
    async claimInvite(k) { return (await run('DELETE FROM gate_invites WHERE k = ?1', k)).meta.changes === 1; },
    addKeeper: x => run('INSERT INTO gate_keepers (id, name, role, cred, pubkey, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6)', x.id, x.name, x.role, x.cred, x.pubkey, x.t),
    keeperByCred: cred => first('SELECT id, name, role, pubkey FROM gate_keepers WHERE cred = ?1', cred),
    async keepers() { return (await db.prepare('SELECT id, name, role, t FROM gate_keepers ORDER BY t').all()).results; },
    async removeKeeper(id) {
      await run('DELETE FROM gate_sessions WHERE keeper = ?1', id);
      await run('DELETE FROM gate_keepers WHERE id = ?1', id);
    },
    addSession: x => run('INSERT INTO gate_sessions (k, keeper, expires) VALUES (?1, ?2, ?3)', x.k, x.keeper, x.expires),
    session: (k, now) => first('SELECT p.id, p.name, p.role, s.expires FROM gate_sessions s JOIN gate_keepers p ON p.id = s.keeper WHERE s.k = ?1 AND s.expires > ?2', k, now),
    dropSession: k => run('DELETE FROM gate_sessions WHERE k = ?1', k),
  };
}

const sha = data => crypto.createHash('sha256').update(data).digest();
const hash = text => sha(text).toString('hex');
const random = n => crypto.randomBytes(n).toString('base64url');
const b64 = v => Buffer.from(String(v || ''), 'base64url');
const oneLine = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
const refuse = (status, message) => Object.assign(new Error(message), { status });

export const bearer = request => ((request.headers.get('authorization') || '').match(/^Bearer\s+([\w.-]{20,255})$/) || [])[1] || '';

// The signed-in keeper behind a request, or null.
export async function keeperOf(request, keys, now) {
  const token = bearer(request);
  if (!keys || !token.startsWith('gk_')) return null;
  return (await keys.session(hash(token), now)) || null;
}

export const ready = env => !!(env.GATE_SECRET && env.GH_APP_ID && env.GH_APP_KEY && env.REPO);

// ---- passkeys ----

const seal = (secret, text) => crypto.createHmac('sha256', 'key:' + secret).update(text).digest('base64url');
function newChallenge(secret, now) {
  const text = now + '.' + random(16);
  return Buffer.from(text + '.' + seal(secret, text)).toString('base64url');
}

// Where the page that made the passkey may be: the site's own origins (ORIGINS), and the domain a passkey belongs to.
function rpIdOf(env, origin) {
  const allowed = String(env.ORIGINS || '').split(',').map(s => s.trim());
  if (!allowed.includes(origin)) throw refuse(403, 'only from the site');
  const host = new URL(origin).hostname;
  return host === 'localhost' ? host : host.replace(/^www\./, '');
}

// Check what the browser says it did: the right kind of act, our challenge (once), our site, a person verified.
async function checkCeremony(body, type, env, store, now) {
  const raw = b64(body.clientData), auth = b64(body.authData);
  let client;
  try { client = JSON.parse(raw.toString('utf8')); } catch (e) { throw refuse(400, 'the passkey answer could not be read'); }
  if (client.type !== type) throw refuse(400, 'the passkey answer is of the wrong kind');
  const rpId = rpIdOf(env, client.origin);
  const [t, nonce, mac] = b64(client.challenge).toString('utf8').split('.');
  const good = mac && Buffer.from(mac).length === 43 && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(seal(env.GATE_SECRET, t + '.' + nonce)));
  if (!good || now - Number(t) > 5 * 60 * 1000) throw refuse(400, 'that took too long; try again');
  if (!(await store.once('c:' + nonce, now))) throw refuse(400, 'that answer was already used; try again');
  if (auth.length < 37 || !auth.subarray(0, 32).equals(sha(rpId))) throw refuse(400, 'the passkey belongs to another site');
  if ((auth[32] & 0x05) !== 0x05) throw refuse(400, 'the passkey did not check who you are');
  return { raw, auth };
}

const publicKey = spki => crypto.createPublicKey({ key: b64(spki), format: 'der', type: 'spki' });

async function startSession(keys, keeper, now, env) {
  const token = 'gk_' + random(32);
  const expires = now + Number(env.SESSION_DAYS || SESSION_DAYS) * DAY;
  await keys.addSession({ k: hash(token), keeper: keeper.id, expires });
  return { token, expires, name: keeper.name, role: keeper.role };
}

// ---- GitHub, as the GitHub App ----

let installed = null; // { app, token, until }

export async function appToken(env, fetcher, now) {
  if (installed && installed.app === env.GH_APP_ID && installed.until > now) return installed.token;
  const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const at = Math.floor(now / 1000);
  const unsigned = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iat: at - 60, exp: at + 540, iss: String(env.GH_APP_ID) });
  const jwt = unsigned + '.' + crypto.sign('sha256', Buffer.from(unsigned), env.GH_APP_KEY).toString('base64url');
  const ask = async (url, init) => {
    const res = await fetcher('https://api.github.com' + url, { ...init, headers: { authorization: 'Bearer ' + jwt, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': AGENT } });
    if (!res.ok) { console.error('gate app', url, res.status); throw refuse(502, 'GitHub would not accept the Gatehouse’s key'); }
    return res.json();
  };
  const install = await ask(`/repos/${env.REPO}/installation`);
  const got = await ask(`/app/installations/${install.id}/access_tokens`, { method: 'POST', body: JSON.stringify({ permissions: { contents: 'write' } }) });
  installed = { app: env.GH_APP_ID, token: got.token, until: now + 50 * 60 * 1000 };
  return got.token;
}

async function github(env, fetcher, now, method, path, body) {
  const res = await fetcher(`https://api.github.com/repos/${env.REPO}/${path}`, {
    method,
    headers: { authorization: 'Bearer ' + await appToken(env, fetcher, now), accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': AGENT, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch (e) {}
  return { status: res.status, ok: res.ok, json };
}

const READS = /^(contents\/[^?#]+|commits(\/[0-9a-f]{40})?|git\/(ref\/heads\/[\w./-]+|(commits|trees|blobs)\/[0-9a-f]{40}))$/;
// A file a sign-in may write: inside content/, with no dot-file, no "..", nothing a path could be bent with.
export const writable = path => typeof path === 'string' && path.length <= 300 && path.startsWith('content/') &&
  !/[\\\u0000-\u001f]/.test(path) && path.split('/').every(part => part && !part.startsWith('.'));

async function commit(env, fetcher, now, keeper, body) {
  const head = String(body.head || ''), files = body.files || {};
  const paths = Object.keys(files);
  if (!/^[0-9a-f]{40}$/.test(head) || !paths.length || paths.length > 200) throw refuse(400, 'say what to save');
  if (!paths.every(p => writable(p) && (files[p] === null || typeof files[p] === 'string'))) throw refuse(403, 'a sign-in can change only the pages under content/');
  const must = async (method, path, send) => {
    const r = await github(env, fetcher, now, method, path, send);
    // A branch that has moved on answers 422: the editor reads afresh and tries again.
    if (!r.ok) throw refuse(r.status, (r.json && r.json.message) || 'GitHub answered ' + r.status);
    return r.json;
  };
  const parent = await must('GET', 'git/commits/' + head);
  const tree = await must('POST', 'git/trees', { base_tree: parent.tree.sha, tree: paths.map(path => ({ path, mode: '100644', type: 'blob', ...(files[path] === null ? { sha: null } : { content: files[path] }) })) });
  const message = (String(body.message || 'Gatehouse: edit').slice(0, 2000)) + `\n\nSigned in at the Gatehouse: ${keeper.name}`;
  const made = await must('POST', 'git/commits', { message, tree: tree.sha, parents: [head], author: { name: keeper.name, email: 'gatehouse@longestnow.org' } });
  await must('PATCH', 'git/refs/heads/' + (env.BRANCH || 'main'), { sha: made.sha, force: false });
  return { sha: made.sha, html_url: made.html_url };
}

// ---- the routes ----

// step: the path after /gate/, starting "key/" or "repo/". isOwner also accepts the spare key (a GitHub token).
export async function keyRoute(step, request, env, reply, fromSite, { keys, store, fetcher, now, spare, readJson }) {
  if (step === 'key/status') return reply(200, { ready: ready(env) });
  if (!ready(env)) return reply(503, { error: 'passkey sign-in is not set up yet' });
  const post = request.method === 'POST';
  if (post && !fromSite) return reply(403, { error: 'only from the site' });

  if (step.startsWith('repo/')) {
    const keeper = await keeperOf(request, keys, now);
    if (!keeper) return reply(401, { error: 'please sign in again' });
    const path = step.slice(5);
    if (path === 'commit' && post) return reply(200, await commit(env, fetcher, now, keeper, await readJson(request, MAX_COMMIT)));
    let plain = path;
    try { plain = decodeURIComponent(path); } catch (e) {}
    if (request.method !== 'GET' || !READS.test(path) || plain.split('/').includes('..')) return reply(404, { error: 'no such step' });
    const asked = new URL(request.url).searchParams, query = new URLSearchParams();
    for (const name of ['ref', 'recursive', 'path', 'per_page']) if (asked.has(name)) query.set(name, asked.get(name));
    const r = await github(env, fetcher, now, 'GET', path + (query.size ? '?' + query : ''));
    return reply(r.status, r.json || {});
  }

  if (step === 'key/challenge' && post) return reply(200, { challenge: newChallenge(env.GATE_SECRET, now) });

  if (step === 'key/enrol' && post) {
    const body = await readJson(request, 6000);
    const k = hash(String(body.invite || ''));
    const invite = await keys.invite(k);
    if (!invite || invite.expires <= now) return reply(403, { error: 'that invitation has been used or has run out; ask for a new one' });
    await checkCeremony(body, 'webauthn.create', env, store, now);
    const cred = String(body.credential || '');
    try { publicKey(body.publicKey); } catch (e) { return reply(400, { error: 'that kind of passkey cannot be read here' }); }
    if (!/^[\w-]{16,1400}$/.test(cred)) return reply(400, { error: 'the passkey answer could not be read' });
    if (!(await keys.claimInvite(k))) return reply(403, { error: 'that invitation has been used' });
    const keeper = { id: random(9), name: oneLine(body.name, 60) || invite.name, role: invite.role, cred, pubkey: String(body.publicKey), t: new Date(now).toISOString() };
    await keys.addKeeper(keeper);
    return reply(200, await startSession(keys, keeper, now, env));
  }

  if (step === 'key/signin' && post) {
    const body = await readJson(request, 6000);
    const keeper = await keys.keeperByCred(String(body.credential || ''));
    if (!keeper) return reply(403, { error: 'that passkey has no account here; it may have been removed' });
    const { raw, auth } = await checkCeremony(body, 'webauthn.get', env, store, now);
    if (!crypto.verify('sha256', Buffer.concat([auth, sha(raw)]), publicKey(keeper.pubkey), b64(body.signature))) return reply(403, { error: 'the signature does not match' });
    return reply(200, await startSession(keys, keeper, now, env));
  }

  if (step === 'key/signout' && post) {
    await keys.dropSession(hash(bearer(request)));
    return reply(200, { ok: true });
  }

  // Who may come in is the owner's to say.
  const keeper = await keeperOf(request, keys, now);
  if (!(keeper && keeper.role === 'owner') && !(!keeper && await spare())) return reply(403, { error: 'only the owner can do that' });
  if (step === 'key/people' && request.method === 'GET') return reply(200, { people: await keys.keepers(), you: keeper ? keeper.id : null });
  if (step === 'key/invite' && post) {
    const body = await readJson(request, 500);
    const name = oneLine(body.name, 60);
    if (!name) return reply(400, { error: 'say who the invitation is for' });
    const code = random(18);
    await keys.addInvite({ k: hash(code), name, role: body.role === 'owner' ? 'owner' : 'moderator', expires: now + INVITE_DAYS * DAY });
    return reply(200, { code, days: INVITE_DAYS });
  }
  if (step === 'key/remove' && post) {
    const body = await readJson(request, 500);
    await keys.removeKeeper(String(body.id || ''));
    return reply(200, { ok: true });
  }
  return reply(404, { error: 'no such step' });
}
