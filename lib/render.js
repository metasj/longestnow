'use strict';
// Native flavour: wraps the core's fragments in templates.
//
// It reads only the index and the fragments, so another renderer can replace this file.
// Every page has the same parts (sidebar, head, body, context, talk); the stylesheet decides
// where they sit. Machinery such as page numbers and points is kept off the page.
//
// The parts: lib/site.js (what a page writer is handed), lib/frame.js (the frame round every page),
// lib/pages/ (the core pages) and lib/features/ (everything that can be added one file at a time).
const fs = require('fs');
const path = require('path');
const patterns = require('../theme/patterns');
const registry = require('./features');
const { makeSite } = require('./site');
const { PAPERS, paperOf } = require('./words');

const PAGES = ['posts', 'home', 'missing', 'archive', 'tags', 'wiki', 'changes'].map(name => require(`./pages/${name}`));

// options.service: where the service lives relative to the site root ('' normally, '../' for the drafts preview).
// options.data: what the features loaded (lib/features/index.js load).
function emit({ index, fragments }, out, theme, options = {}) {
  const site = makeSite({ index, fragments }, out, theme, options, registry);
  const { write } = site;
  for (const page of PAGES) page(site);
  registry.run('pages', site);

  // ---- assets, and the contract another renderer would read ----

  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  for (const file of registry.slot.assets) fs.copyFileSync(path.join(theme, file), path.join(out, 'assets', file));
  // The logo's lettering goes inside the stylesheet: fetched on its own it arrived a moment after the square.
  const words = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(theme, 'ln-words.svg')).toString('base64');
  write('assets/style.css', fs.readFileSync(path.join(theme, 'style.css'), 'utf8').split("url('ln-words.svg')").join(`url('${words}')`));
  for (const paper of PAPERS) write(`assets/paper-${paper}.svg`, patterns.make(patterns.PAPERS[paper]).svg);
  write('site-index.json', JSON.stringify(index, null, 1));
  for (const [id, html] of Object.entries(fragments)) write(`fragments/${id}.html`, html);
}

module.exports = { emit, PAPERS, paperOf };
