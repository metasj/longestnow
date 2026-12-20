// The Tally Worker: counts visits and countries for the static site, on Cloudflare's free tier.
//
// POST / with {"path": "/e/slug/", "visit": true}  adds to the counters and answers with the Tally.
// GET  /                                           answers with the Tally and counts nothing.
//
// The country comes from Cloudflare's own lookup of the connecting address (request.cf.country).
// The address itself is never read, stored or logged by this code. See docs/tally.md.
import tally from '../../lib/tally.js';
import { feedbackRoute } from './feedback.mjs';
import { gateRoute } from './gate.mjs';

// The counters live in one D1 table: tally(k TEXT PRIMARY KEY, n INTEGER NOT NULL). See schema.sql.
export function d1Store(db) {
  return {
    add(pairs) {
      const up = db.prepare('INSERT INTO tally (k, n) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + excluded.n');
      return db.batch(pairs.map(([k, n]) => up.bind(k, n)));
    },
    async read(keys) {
      const marks = keys.map((_, i) => `?${i + 1}`).join(', ');
      const { results } = await db.prepare(`SELECT k, n FROM tally WHERE k IN (${marks}) OR (k >= 'c:' AND k < 'c;')`).bind(...keys).all();
      return Object.fromEntries(results.map(r => [r.k, r.n]));
    },
  };
}

const allowed = (env, origin) => String(env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);

export async function handle(request, env, store = d1Store(env.DB)) {
  const origin = request.headers.get('origin') || '';
  const headers = {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    vary: 'origin',
    ...(allowed(env, origin) ? { 'access-control-allow-origin': origin } : {}),
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization' } });
  if (new URL(request.url).pathname.startsWith('/gate/')) return gateRoute(request, env, reply, allowed(env, origin));
  if (new URL(request.url).pathname === '/feedback') return feedbackRoute(request, env, reply, allowed(env, origin));
  if (request.method === 'GET') return reply(200, await tally.hit(store, { count: false, path: new URL(request.url).searchParams.get('path') }));
  if (request.method !== 'POST') return reply(405, { error: 'GET or POST' });

  let body = {};
  try { body = JSON.parse((await request.text()).slice(0, 2000) || '{}'); } catch (e) { return reply(400, { error: 'not JSON' }); }
  // Only pages on the site itself are counted. Anything else may read the Tally, not add to it.
  if (!allowed(env, origin)) body.count = false;
  const seen = { country: request.cf && request.cf.country, agent: request.headers.get('user-agent') || '' };
  return reply(200, await tally.hit(store, body, seen));
}

export default { fetch: (request, env) => handle(request, env) };
