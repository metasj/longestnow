// Feedback on the live site: POST /feedback on the Tally Worker keeps a reader's note in D1.
// Only pages on the site itself may leave one. Read them with:
//   npx wrangler d1 execute tally --remote --command "SELECT * FROM feedback ORDER BY t DESC"
import feedback from '../../lib/feedback.js';

export async function feedbackRoute(request, env, reply, fromSite) {
  if (request.method !== 'POST') return reply(405, { error: 'POST only' });
  if (!fromSite) return reply(403, { error: 'only from the site' });
  let e;
  try { e = feedback.clean(JSON.parse((await request.text()).slice(0, 4000) || '{}')); }
  catch (err) { return reply(400, { error: err.status ? err.message : 'not JSON' }); }
  await env.DB.prepare('INSERT INTO feedback (t, page, name, text) VALUES (?1, ?2, ?3, ?4)').bind(e.t, e.page, e.name || null, e.text).run();
  return reply(200, { ok: true });
}
