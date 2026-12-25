'use strict';
// Words and small facts that the frame, the pages and the features all use.
const patterns = require('../theme/patterns');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// A paper is a background colour (in the stylesheet) with a faint pattern (drawn at build time).
// A page may name any of them; otherwise its number picks one of the site's defaults, so that neighbours differ but nothing is random.
const PAPERS = Object.keys(patterns.PAPERS), DEFAULTS = patterns.DEFAULTS;
const paperOf = page => (PAPERS.includes(page.paper) ? page.paper : page.id ? DEFAULTS[Number(page.id) % DEFAULTS.length] : '');

// What the change log calls each kind of event, in the words a reader would use.
const EVENTS = {
  new: 'published', draft: 'drafted', edit: 'edited', 'llm-edit': 'tended by an LLM', rename: 'renamed', update: 'updated', adopt: 'imported',
  comment: 'comment', 'comment-edit': 'comment corrected', 'comment-delete': 'comment removed',
};

const niceDate = iso => {
  const [year, month, dayOfMonth] = iso.slice(0, 10).split('-');
  return `${Number(dayOfMonth)} ${MONTHS[month - 1]} ${year}`;
};
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const rootOf = url => '../'.repeat(url.split('/').filter(Boolean).length);

module.exports = { MONTHS, PAPERS, DEFAULTS, paperOf, EVENTS, niceDate, count, rootOf };
