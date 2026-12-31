// The Gatehouse on the Tally Worker: readers' comments for the static site, held in D1 until the admin
// approves them from the Trowel desk. The rules shared with the local service are in lib/gate.js and
// lib/puzzles.js; the steps to turn it on are in docs/gate.md.
//
//   POST /gate/challenge  {kind}                    a fresh puzzle (kind "word" for the typed question)
//   POST /gate/puzzle     {token, x, y | text}      a pass for a right answer; a fresh puzzle after three misses
//   POST /gate/comment    {post, page, author, body, anchor, pass, website}   held for review
//   POST /gate/suggest    {post, page, source, section, heading, base, body, summary, author, pass, website}
//                                                   a Suggestion: new text for one section, held for review
//                                                   with a reviewer's key instead of a pass: the admin's own queued edit
//   POST /gate/amend      {id, key, body}           change one's own comment while it still waits (key came back with it)
//   GET  /gate/queue      (reviewer)                comments and suggestions waiting, and recent feedback
//   POST /gate/done       (reviewer) {ids | id | feedback}  forget them once committed or thrown away
//
// A reviewer is a moderator signed in with a passkey (keys.mjs), or anyone whose GitHub token can push to the
// site's repository (env.REPO): the spare key. That token is passed to api.github.com to ask, and never stored.
// Nothing here reads or keeps a reader's address.
import puzzles from '../../lib/puzzles.js';
import gate from '../../lib/gate.js';
import { d1Keys, keyRoute, keeperOf, bearer } from './keys.mjs';

const HOUR = 60 * 60 * 1000;

// Three D1 tables (schema.sql): gate_pending holds comments, gate_suggest Suggestions; gate_spent remembers
// used passes and missed puzzles. The caps count comments and suggestions together.
export function d1Gate(db) {
  return {
    async counts(post) {
      const r = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(post = ?1), 0) AS p FROM (SELECT post FROM gate_pending UNION ALL SELECT post FROM gate_suggest)').bind(post).first();
      return { all: r ? r.n : 0, post: r ? r.p : 0 };
    },
    add(c) {
      return db.prepare('INSERT INTO gate_pending (id, post, page, author, body, anchor, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
        .bind(c.id, c.post, c.page || '', c.author, c.body, c.anchor ? JSON.stringify(c.anchor) : null, c.t).run();
    },
    async list() {
      const { results } = await db.prepare('SELECT id, post, page, author, body, anchor, t FROM gate_pending ORDER BY t').all();
      return results.map(r => ({ ...r, anchor: r.anchor ? JSON.parse(r.anchor) : undefined }));
    },
    addSuggestion(x) {
      return db.prepare('INSERT INTO gate_suggest (id, post, page, source, section, heading, base, body, summary, author, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)')
        .bind(x.id, x.post, x.page || '', x.source, x.section, x.heading || '', x.base, x.body, x.summary || '', x.author, x.t).run();
    },
    async suggestions() {
      const { results } = await db.prepare('SELECT id, post, page, source, section, heading, base, body, summary, author, t FROM gate_suggest ORDER BY t').all();
      return results;
    },
    async amend(id, body) {
      const r = await db.prepare('UPDATE gate_pending SET body = ?2 WHERE id = ?1').bind(id, body).run();
      return r.meta.changes === 1;
    },
    async remove(id) {
      await db.prepare('DELETE FROM gate_pending WHERE id = ?1').bind(id).run();
      await db.prepare('DELETE FROM gate_suggest WHERE id = ?1').bind(id).run();
    },
    // True the first time a key is used, false ever after (until pruned, by which time a pass has expired anyway).
    async once(k, now) {
      const r = await db.prepare('INSERT INTO gate_spent (k, n, t) VALUES (?1, 1, ?2) ON CONFLICT(k) DO NOTHING').bind(k, now).run();
      return r.meta.changes === 1;
    },
    async misses(k) {
      const r = await db.prepare('SELECT n FROM gate_spent WHERE k = ?1').bind(k).first();
      return r ? r.n : 0;
    },
    miss(k, now) { return db.prepare('INSERT INTO gate_spent (k, n, t) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(k, now).run(); },
    prune(before) { return db.prepare('DELETE FROM gate_spent WHERE t < ?1').bind(before).run(); },
    async feedback(n) {
      const { results } = await db.prepare('SELECT rowid AS id, t, page, name, text FROM feedback ORDER BY t DESC LIMIT ?1').bind(n).all();
      return results;
    },
    dropFeedback(id) { return db.prepare('DELETE FROM feedback WHERE rowid = ?1').bind(id).run(); },
  };
}

const hex = bytes => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
// The key that lets a commenter change their own comment while it waits: an HMAC of its id, never stored.
const editKey = async (secret, id) => {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('edit:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(id)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
};
const tokenKey = token => 'm:' + String(token || '').slice(0, 38);   // the sealed puzzle's nonce and tag: unique per puzzle

// Is this request from someone who may push to the repository? Remembered for ten minutes per token.
const reviewers = new Map();
export async function isReviewer(request, env, fetcher = fetch, now = Date.now(), keys = null) {
  if (bearer(request).startsWith('gk_')) return !!(await keeperOf(request, keys, now));
  const m = (request.headers.get('authorization') || '').match(/^Bearer\s+([\w.-]{20,255})$/);
  if (!m || !env.REPO) return false;
  const k = await digest(m[1]);
  const known = reviewers.get(k);
  if (known && known > now) return true;
  const res = await fetcher(`https://api.github.com/repos/${env.REPO}`, {
    headers: { authorization: 'Bearer ' + m[1], accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'longestnow-gatehouse' },
  });
  if (!res.ok) return false;
  const info = await res.json();
  if (!info.permissions || !info.permissions.push) return false;
  reviewers.set(k, now + 10 * 60 * 1000);
  return true;
}

async function readJson(request, limit) {
  try { return JSON.parse((await request.text()).slice(0, limit) || '{}'); }
  catch (e) { throw Object.assign(new Error('not JSON, or too large'), { status: 400 }); }
}

export async function gateRoute(request, env, reply, fromSite, { store = d1Gate(env.DB), keys = env.DB && d1Keys(env.DB), fetcher = fetch, now = Date.now() } = {}) {
  const step = new URL(request.url).pathname.replace(/^\/gate\//, '');
  const secret = env.GATE_SECRET;
  if (!secret) return reply(503, { error: 'comments are not set up yet' });
  try {
    if (step.startsWith('key/') || step.startsWith('repo/')) {
      const spare = () => isReviewer(request, env, fetcher, now);
      return await keyRoute(step, request, env, reply, fromSite, { keys, store, fetcher, now, spare, readJson });
    }
    if (step === 'queue' || step === 'done') {
      if (!(await isReviewer(request, env, fetcher, now, keys))) return reply(401, { error: 'moderators only: please sign in at the Gatehouse again' });
      if (step === 'queue') {
        if (request.method !== 'GET') return reply(405, { error: 'GET only' });
        const comments = (await store.list()).map(c => ({ ...c, path: gate.commentPath(c.post, c.id), header: gate.commentHeader(c) }));
        return reply(200, { comments, suggestions: await store.suggestions(), feedback: await store.feedback(30) });
      }
      if (request.method !== 'POST') return reply(405, { error: 'POST only' });
      const body = await readJson(request, 12000);
      const ids = Array.isArray(body.ids) ? body.ids : body.id ? [body.id] : null;
      if (ids && ids.length <= gate.CAPS.waiting && ids.every(id => /^[\w-]{1,40}$/.test(String(id)))) for (const id of ids) await store.remove(String(id));
      else if (Number.isInteger(body.feedback)) await store.dropFeedback(body.feedback);
      else return reply(400, { error: 'say which' });
      return reply(200, { ok: true });
    }

    if (request.method !== 'POST') return reply(405, { error: 'POST only' });
    if (!fromSite) return reply(403, { error: 'only from the site' });

    if (step === 'challenge') {
      const body = await readJson(request, 200);
      return reply(200, { challenge: puzzles.deal(secret, { kind: body.kind === 'word' ? 'word' : undefined, now }) });
    }

    if (step === 'puzzle') {
      const body = await readJson(request, 2000);
      const k = tokenKey(body.token);
      const tries = await store.misses(k);
      if (tries >= 3) return reply(200, { pass: null, challenge: puzzles.deal(secret, { now }) });
      const { verdict, pass } = puzzles.judge(secret, body, now);
      if (verdict === 'ok') return reply(200, { pass });
      await store.miss(k, now);
      const spent = verdict !== 'miss' || tries + 1 >= 3;
      return reply(200, { pass: null, challenge: spent ? puzzles.deal(secret, { now }) : null });
    }

    if (step === 'comment' || step === 'suggest') {
      const body = await readJson(request, step === 'suggest' ? 2 * gate.LIMITS.section + 4000 : 12000);
      // The admin's own edits (Quill, or a section edit while signed in to the Trowel) carry the Trowel key
      // instead of a pass: no puzzle, no caps, and a project's folder may stand for the file.
      const reviewer = step === 'suggest' && request.headers.get('authorization') ? await isReviewer(request, env, fetcher, now, keys) : false;
      const c = step === 'suggest' ? gate.cleanSuggestion(body, { reviewer }) : gate.cleanComment(body);
      if (!reviewer) {
        const verdict = puzzles.checkPass(secret, body.pass, now, { minMs: Number(env.PASS_MIN_MS || 3000) });
        if (verdict !== 'ok') return reply(400, { error: `puzzle: ${verdict}` });
        const counts = await store.counts(c.post);
        if (counts.all >= gate.CAPS.waiting || counts.post >= gate.CAPS.perPost) return reply(429, { error: 'the review queue is full just now; please try again tomorrow' });
        if (!(await store.once('p:' + body.pass, now))) return reply(400, { error: 'that puzzle was already used; solve a fresh one' });
        await store.prune(now - 3 * HOUR);
      }
      c.t = new Date(now).toISOString();
      c.id = gate.itemId(c.t, hex(3));
      if (step === 'suggest') { await store.addSuggestion(c); return reply(200, { status: 'held', id: c.id }); }
      await store.add(c);
      return reply(200, { status: 'held', id: c.id, key: await editKey(secret, c.id) });
    }

    if (step === 'amend') {
      const body = await readJson(request, 12000);
      const id = String(body.id || '');
      if (!/^[\w-]{1,40}$/.test(id) || String(body.key || '') !== await editKey(secret, id)) return reply(403, { error: 'that comment is not yours to change' });
      const text = gate.cleanBody(body.body);
      if (!text) return reply(400, { error: 'an empty comment cannot be saved' });
      if (!(await store.amend(id, text))) return reply(404, { error: 'it has been read already, so it can no longer be changed here' });
      return reply(200, { ok: true });
    }

    return reply(404, { error: 'no such step' });
  } catch (err) {
    if (!err.status) console.error('gate', err && err.stack || err);
    return reply(err.status || 500, { error: err.status ? err.message : 'something went wrong' });
  }
}
