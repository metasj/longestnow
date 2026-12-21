'use strict';
// The Gatehouse: readers' comments on the live, static site, held until the admin has read them.
//
// GitHub Pages serves only files, so a comment cannot be written into the site when it is sent. The
// Gatehouse routes on the Tally Worker (worker/tally/gate.mjs) take it instead: a puzzle, a pass, then
// the comment, held in D1. The admin reads the queue at /trowel/ and approves; the Trowel commits the
// comment as a file under content/comments/, exactly as the local service would have written it, and
// the next build bakes it into the page. Nothing a stranger sends is public before that.
//
// This file holds the rules both sides share, and nothing else: no require, because the Worker
// bundles it. See docs/gate.md and the "Gatehouse" entry in docs/glossary.md.

const LIMITS = { author: 60, body: 5000, page: 300, exact: 300, prefix: 40, suffix: 40, section: 30000, summary: 300, heading: 200 };
// Without readers' addresses there is no per-person limit; these caps keep a flood from burying the queue.
const CAPS = { waiting: 200, perPost: 20 };

const tidy = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const refuse = message => Object.assign(new Error(message), { status: 400 });

// Keep only what an anchor needs, at sensible lengths, whatever a browser sends. (lib/anchors.js uses this too.)
function cleanAnchor(anchor) {
  if (!anchor || typeof anchor.exact !== 'string') return undefined;
  const exact = anchor.exact.replace(/\s+/g, ' ').trim().slice(0, LIMITS.exact);
  if (exact.length < 3) return undefined;
  const side = name => (typeof anchor[name] === 'string' ? anchor[name].replace(/\s+/g, ' ').slice(-LIMITS[name]) : '');
  return { exact, prefix: side('prefix'), suffix: side('suffix').slice(0, LIMITS.suffix) };
}

// A comment's text: newlines kept, control characters dropped, trimmed, at most LIMITS.body.
const cleanBody = s => String(s == null ? '' : s).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, LIMITS.body);

// Check a comment as it arrives. Throws a plain message the reader can be shown.
function cleanComment(body = {}) {
  if (body.website) throw refuse('not accepted');            // the hidden field only robots fill in
  const post = String(body.post || '');
  if (!/^\d{1,6}$/.test(post)) throw refuse('comments are closed here');
  const author = tidy(body.author, LIMITS.author);
  const text = cleanBody(body.body);
  if (!author || !text) throw refuse('a name and a comment are both needed');
  let page = tidy(body.page, LIMITS.page);
  if (page && !page.startsWith('/')) page = '/' + page;
  const c = { post, author, body: text, page };
  const anchor = cleanAnchor(body.anchor);
  if (anchor) c.anchor = anchor;
  return c;
}

// A Suggestion: a reader's new text for one section of a page, held like a comment. `base` is the section's
// markdown as the reader saw it; the Trowel puts `body` in its place only if `base` is still in the page,
// exactly once, when the admin applies it. Pages in content/blog and content/garden only.
const SOURCE = /^content\/(blog|garden)\/[^\u0000]+\.md$/;
// The admin's Quill edits may also name a project's folder ("content/projects/bongard/"): the Trowel finds
// the old text among that folder's files when the batch is applied. Only a reviewer may send these.
const SCOPE = /^content\/(blog|garden|projects)\/([^\u0000]+\.(md|html|js)|[\w.-]+\/)$/;
function cleanSuggestion(body = {}, { reviewer = false } = {}) {
  if (body.website) throw refuse('not accepted');
  const post = String(body.post || '');
  if (!/^\d{1,6}$/.test(post)) throw refuse('this page takes no suggestions');
  const source = String(body.source || '');
  if (!(reviewer ? SCOPE : SOURCE).test(source) || source.replace(/\/$/, '').split('/').some(part => part === '..' || part === '.' || !part)) throw refuse('this page takes no suggestions');
  const author = tidy(body.author, LIMITS.author);
  const text = s => String(s == null ? '' : s).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+$/, '');
  const base = text(body.base), next = text(body.body);
  if (!author) throw refuse('a name is needed');
  if (!base.trim()) throw refuse('say which part of the page');
  if (base.length > LIMITS.section || next.length > LIMITS.section) throw refuse('that section is too long to suggest an edit to here');
  if (next === base) throw refuse('nothing was changed');
  let page = tidy(body.page, LIMITS.page);
  if (page && !page.startsWith('/')) page = '/' + page;
  const section = Number.isInteger(body.section) && body.section >= 0 && body.section < 1000 ? body.section : 0;
  return { post, page, source, section, heading: tidy(body.heading, LIMITS.heading), base, body: next, summary: tidy(body.summary, LIMITS.summary), author };
}

// The same id the local service gives a comment: when it arrived, and six random hex digits.
const itemId = (t, hex) => `${t.replace(/[-:]/g, '').slice(0, 15)}-${hex}`;
const commentPath = (post, id) => `content/comments/${post}/${id}.md`;

// The header of the comment's file, as the local service writes it. Strings are written JSON-quoted,
// which is also valid YAML, so nothing a reader types can break out of its field.
function commentHeader({ author, t, anchor }, more = {}) {
  const q = s => JSON.stringify(String(s));
  const lines = [`author: ${q(author)}`, `date: ${q(t)}`, 'status: "approved"', 'via: "gate"'];
  for (const [k, v] of Object.entries(more)) if (v) lines.push(`${k}: ${q(v)}`);
  if (anchor && anchor.exact) {
    lines.push('anchor:', `  exact: ${q(anchor.exact)}`);
    if (anchor.prefix) lines.push(`  prefix: ${q(anchor.prefix)}`);
    if (anchor.suffix) lines.push(`  suffix: ${q(anchor.suffix)}`);
  }
  return lines.join('\n');
}

// The whole file: header, then the text as the reviewer left it.
const commentFile = (item, body, more) => `---\n${commentHeader(item, more)}\n---\n${String(body).replace(/\r\n/g, '\n').trim()}\n`;

module.exports = { LIMITS, CAPS, cleanAnchor, cleanBody, cleanComment, cleanSuggestion, itemId, commentPath, commentHeader, commentFile };
