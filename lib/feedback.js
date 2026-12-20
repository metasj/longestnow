'use strict';
// Feedback: a reader's quick note from the "Feedback welcome!" link in the sidebar.
//
// One entry per note: when, which page, the name they gave when commenting in this browsing session
// (if any), and what they wrote. No address, cookie or browser string is kept. The same shape is
// written by the local service (data/feedback.jsonl, which is never public) and by the Tally Worker
// on the live site (a D1 table, worker/tally/schema.sql). See docs/glossary.md, "Feedback".
// No require here: the Worker bundles this file, and it must not pull in Node's fs.

const LIMITS = { text: 2000, name: 60, page: 300 };
const tidy = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);

// Check a note as it arrives. Throws a plain message when it is empty or looks automated.
function clean(body = {}, t = new Date().toISOString()) {
  const refuse = message => Object.assign(new Error(message), { status: 400 });
  if (body.website) throw refuse('not accepted');           // the hidden field only robots fill in
  const text = tidy(body.text, LIMITS.text);
  if (!text) throw refuse('write something first');
  let page = tidy(body.page, LIMITS.page);
  if (!page.startsWith('/')) page = '/' + page;
  const e = { t, page, text };
  const name = tidy(body.name, LIMITS.name);
  if (name) e.name = name;
  return e;
}

module.exports = { LIMITS, clean };
