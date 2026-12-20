'use strict';
// Anchors: a reader's comment may be tied to particular words on the page.
//
// The comment carries the words themselves (`exact`), with a little of what came before and after.
// At each build the words are looked for again in the page as it now stands, and marked if found.
// If the page has changed too much, the comment is simply shown with its quotation, unmarked.
const { esc } = require('./core');

// Keeping only what an anchor needs is shared with the Gatehouse Worker, so it lives in lib/gate.js.
const { cleanAnchor: clean } = require('./gate');

// Mark each comment's words in the page's HTML. Words that cross a link or other markup are not found,
// and that comment is reported as unplaced. Returns the new HTML and the ids that were placed.
function mark(html, comments) {
  const placed = new Set();
  for (const comment of comments) {
    if (!comment.anchor || !comment.anchor.exact) continue;
    const needle = esc(comment.anchor.exact);
    const pieces = html.split(/(<[^>]+>)/); // even entries are text, odd entries are tags
    let best = null;
    for (let i = 0; i < pieces.length && !best; i += 2) {
      let at = pieces[i].indexOf(needle);
      while (at >= 0) {
        const before = pieces[i].slice(0, at);
        if (!best || before.endsWith(esc(comment.anchor.prefix || ''))) best = { i, at };
        if (before.endsWith(esc(comment.anchor.prefix || ''))) break;
        at = pieces[i].indexOf(needle, at + 1);
      }
    }
    if (!best) continue;
    const text = pieces[best.i];
    pieces[best.i] = `${text.slice(0, best.at)}<mark class="anchored" id="a-${esc(comment.id)}" data-comment="${esc(comment.id)}">${needle}</mark>${text.slice(best.at + needle.length)}`;
    html = pieces.join('');
    placed.add(comment.id);
  }
  return { html, placed };
}

module.exports = { clean, mark };
