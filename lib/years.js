'use strict';
// Year lines: the few words under each year of the archive, and the Quiet years between.
//
// The lines are kept in content/years.json, where a person may better them at any time. A year with posts
// and no line yet is given one drawn from its own posts, and `tln years` writes that down, so that it
// stays as it is when later comments and links would have changed the choice.
//
// A Quiet year has no posts, only a line and a picture. It has a page, reached by the little nav at the
// top of the years on either side of it, and is left out of the Calendar.
const fs = require('fs');
const path = require('path');

const MAX = 49; // a line is under fifty characters

const fileOf = dir => path.join(dir, 'content', 'years.json');
const load = dir => (fs.existsSync(fileOf(dir)) ? JSON.parse(fs.readFileSync(fileOf(dir), 'utf8')) : {});

// The year's most talked-about post, then the most linked to, then the oldest, named as briefly as will fit.
function draw(posts) {
  const [post] = [...posts].sort((a, b) => b.approved.length - a.approved.length || b.backlinks.length - a.backlinks.length
    || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const name = post.title.split(/\s*(?::|\s[\u2013\u2014-])\s+/)[0].trim() || post.title;
  const room = MAX - 'the year of \u201c\u201d'.length;
  let short = name;
  while (short.length > room && /\s/.test(short)) short = short.replace(/\s+\S+$/, '').replace(/[\s,;:.\u2013\u2014-]+$/, '') + '\u2026';
  return `the year of \u201c${short.length > room ? short.slice(0, room - 1) + '\u2026' : short}\u201d`;
}

const lineOf = (years, year, posts) => (years[year] && years[year].line) || draw(posts);

// Quiet years, given the years that have posts: those with a picture and nothing written.
const quiet = (years, written) => Object.keys(years).filter(year => years[year].picture && !written.includes(year));

// Give every year that lacks a line the one drawn for it, and keep it. Lines already there are left alone.
function keep(dir, index) {
  const years = load(dir), byId = new Map(index.posts.map(p => [p.id, p])), added = [];
  for (const year of Object.keys(index.archives)) {
    if (years[year] && years[year].line) continue;
    years[year] = { ...years[year], line: draw(Object.values(index.archives[year]).flat().map(id => byId.get(id))) };
    added.push({ year, line: years[year].line });
  }
  if (added.length) {
    const rows = Object.keys(years).sort().map(year => {
      const entry = years[year];
      return `  "${year}": ${Object.keys(entry).length === 1 ? `{ "line": ${JSON.stringify(entry.line)} }` : JSON.stringify(entry, null, 2).replace(/\n/g, '\n  ')}`;
    });
    fs.writeFileSync(fileOf(dir), `{\n${rows.join(',\n')}\n}\n`);
  }
  return added;
}

module.exports = { MAX, load, draw, lineOf, quiet, keep };
