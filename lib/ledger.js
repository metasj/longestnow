'use strict';
// The Ledger: the changelog of page edits.
//
// One JSON line per edit, appended to content/ledger.jsonl, which is committed with the pages it
// describes, so the record travels with the site and survives a new machine. Every door that edits a
// page writes here in the same shape: the local service, the command line, agents, and the Trowel
// (the admin's editor on the live site, theme/trowel.js), which appends its line in the same commit.
//
// The Ledger is deliberately not shown on the Recent changes page yet: that page is still to be
// designed, and it reads data/changes.jsonl (comments, publications, imports) as before.
const fs = require('fs');
const path = require('path');
const { paths } = require('./core');

const NAME = 'ledger.jsonl';
const fileOf = dir => path.join(paths(dir).content, NAME);

// How many lines a change added and removed, counted as a bag of lines: cheap, and honest enough for a log.
function lineCounts(before, after) {
  const bag = new Map();
  for (const line of String(before).split('\n')) bag.set(line, (bag.get(line) || 0) + 1);
  let added = 0;
  for (const line of String(after).split('\n')) {
    const n = bag.get(line) || 0;
    if (n) bag.set(line, n - 1); else added++;
  }
  const removed = [...bag.values()].reduce((a, b) => a + b, 0);
  return { added, removed };
}

// One entry: when, which page, what kind of change, by whom, through which door, and why.
function entry({ id, title, file, kind = 'edit', by, via, note, before, after, t = new Date().toISOString() }) {
  const e = { t, id: String(id), title, file, kind, by: by || 'unknown', via: via || 'local' };
  if (note) e.note = String(note).slice(0, 200);
  if (before != null && after != null) Object.assign(e, lineCounts(before, after));
  return e;
}

function record(dir, fields) {
  const e = entry(fields);
  fs.mkdirSync(path.dirname(fileOf(dir)), { recursive: true });
  fs.appendFileSync(fileOf(dir), JSON.stringify(e) + '\n');
  return e;
}

// Newest first. A line that does not parse is skipped rather than allowed to stop the build.
function read(dir) {
  if (!fs.existsSync(fileOf(dir))) return [];
  return fs.readFileSync(fileOf(dir), 'utf8').split('\n').filter(Boolean)
    .flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } }).reverse();
}

module.exports = { NAME, fileOf, entry, record, read, lineCounts };
