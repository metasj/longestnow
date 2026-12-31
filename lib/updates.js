'use strict';
// Site updates: what changed about the site itself, a day at a time, for the Recent changes page.
//
// Each day is one file, content/updates/<YYYY-MM-DD>.md: a header with the date, a one-line `summary`
// (markdown, links allowed) and `status`, then a short list of what changed with links to where on the site.
// Only days with commits that a reader would notice get one: changes to the theme, the pages the build
// writes, the garden, projects, the Barn, comments. Tests, docs and the blog's own posts do not count.
//
// draft() writes a first version from the day's commits, marked `status: draft` so that it shows nowhere
// until a person (or a small model) has made the summary read well and set `status: published`.
// It never overwrites a day that already has a file.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { slugify } = require('./core');

// Which part of the site a changed file shows up in. First match wins; null means a reader would not notice.
const PLACES = [
  [/^(test|docs)\/|\.test\.js$|^README|^LICENSE|^package|^\.github\/|^content\/(updates|ledger|blog|comments|media|import-map)/, null],
  [/curator|lib\/search/, ['the Finder', '/find/']],
  [/trowel|keys\.mjs/, ['the Gatehouse', '/gatehouse/']],
  [/projects/, ['Projects', '/o/']],
  [/almanac/, ['the logo’s colours', '/w/glossary/#9013-almanac']],
  [/tally/, ['the Tally', '/']],
  [/feedback/, ['the Feedback box', '/']],
  [/gate|puzzles|worker\//, ['comments', '/w/glossary/#9013-gatehouse']],
  [/barn/, ['the Barn', '/barn/']],
  [/import-archive|old-redirects/, ['the Archive', '/archive/']],
  [/^content\/garden\/(.+)\.md$/, m => [m[1], `/w/${slugify(m[1])}/`]],
  [/^(theme|lib|bin)\/|^site\.json$|^AGENTS\.md$/, ['every page', '/']],
];

function placeOf(file) {
  for (const [re, place] of PLACES) {
    const m = file.match(re);
    if (m) return typeof place === 'function' ? place(m) : place;
  }
  return null;
}

// The repository's commits, grouped by the keeper's local day (TZ, else the machine's own).
function commitsByDay(dir, { since, until } = {}) {
  const args = ['log', '--date=format-local:%Y-%m-%d', '--format=%x1e%h%x1f%ad%x1f%s', '--name-only', '--no-merges'];
  if (since) args.push(`--since=${since}`);
  if (until) args.push(`--until=${until}`);
  const raw = execFileSync('git', args, { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const days = new Map();
  for (const chunk of raw.split('\x1e').filter(Boolean)) {
    const [head, ...files] = chunk.trim().split('\n');
    const [hash, day, subject] = head.split('\x1f');
    if (!days.has(day)) days.set(day, []);
    days.get(day).push({ hash, subject, files: files.filter(Boolean) });
  }
  return days;
}

// One day's commits as a draft site update, or null if none of them touched anything a reader would see.
function draftDay(day, commits) {
  const lines = [];
  for (const c of commits) {
    const places = new Map();
    for (const f of c.files) { const p = placeOf(f); if (p) places.set(p[1] + p[0], p); }
    if (!places.size) continue;
    // Many notes at once read better as the garden.
    const notes = [...places.keys()].filter(k => k.startsWith('/w/') && !k.startsWith('/w/glossary/#'));
    if (notes.length > 3) { for (const k of notes) places.delete(k); places.set('/wiki/', ['the garden', '/wiki/']); }
    lines.push(`- ${c.subject.replace(/\s+/g, ' ').trim()} (${[...places.values()].map(([label, href]) => `[${label}](${href})`).join(', ')}) \`${c.hash}\``);
  }
  if (!lines.length) return null;
  const summary = commits.filter(c => c.files.some(placeOf)).map(c => c.subject.trim()).join('; ');
  return `---\ndate: ${day}\nsummary: ${JSON.stringify(summary)}\nstatus: draft\n---\n${lines.join('\n')}\n`;
}

function draft(dir, opts = {}) {
  const folder = path.join(dir, 'content', 'updates');
  const out = [];
  for (const [day, commits] of commitsByDay(dir, opts)) {
    const file = path.join(folder, `${day}.md`);
    const text = draftDay(day, commits);
    if (!text) continue;
    const exists = fs.existsSync(file);
    if (!exists) { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(file, text); }
    out.push({ day, commits: commits.length, written: !exists });
  }
  return out;
}

module.exports = { draft, draftDay, placeOf, commitsByDay, PLACES };
