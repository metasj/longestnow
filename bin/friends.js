#!/usr/bin/env node
'use strict';
// Friends' feed: visit every friend in content/friends.json, find their feed (and their code's
// changelog, if they have one), note when each last changed, and write two garden pages:
// "Friends of the site" (the list, between its markers) and "Friends' feed" (the newest updates).
// Run by hand or by .github/workflows/friends.yml once a week. Needs the open web; nothing else.
//
//   node bin/friends.js              fetch, then rewrite both pages and the found fields
//   node bin/friends.js --offline    rewrite the pages from what was found last time
const fs = require('fs');
const path = require('path');
const { parseFeed, discover, codeFeeds } = require('../lib/friends');

const ROOT = path.join(__dirname, '..');
const LIST = path.join(ROOT, 'content', 'friends.json');
const GARDEN = path.join(ROOT, 'content', 'garden');
const UA = 'LongestNow-friends/1.0 (+https://longestnow.org/w/friends-of-the-site/)';
const KEEP_DAYS = 120, MAX_ITEMS = 60, PER_FRIEND = 3;
// Commits nobody reading would call news.
const NOISE = /^(build\(deps|chore\(deps|bump |merge (pull request|branch)|translated using weblate)/i;
const KIND = { read: 'to read', listen: 'to hear', watch: 'to watch', test: 'to try' };

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/atom+xml, application/rss+xml, text/xml, text/html;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return { url: res.url, text: await res.text() };
}

async function readFeed(url) {
  const r = await get(url);
  if (!/<(rss|feed|rdf:RDF)\b/i.test(r.text)) throw new Error('not a feed');
  return parseFeed(r.text);
}

async function visit(f) {
  const found = { checked: new Date().toISOString().slice(0, 10) };
  const tries = f.feed ? [f.feed] : [];
  try {
    if (!f.feed) {
      const page = await get(f.site);
      found.alive = true;
      tries.push(...discover(page.text, page.url), new URL('feed/', page.url.replace(/[^/]*$/, '')).href);
    }
  } catch (e) { found.alive = false; found.error = String(e.message || e); }
  for (const url of tries) {
    try { const feed = await readFeed(url); Object.assign(found, { feed: url, last: feed.items[0]?.date || '' }); found.items = feed.items.slice(0, PER_FRIEND * 2); break; } catch { /* next */ }
  }
  for (const url of codeFeeds(f.code)) {
    // Releases when they are recent, else the commits: whichever moved last.
    try { const feed = await readFeed(url); if (!feed.items.length || feed.items[0].date <= (found.codeLast || '')) continue; found.changelog = url; found.codeLast = feed.items[0].date; found.codeItems = feed.items.filter(i => !NOISE.test(i.title)).slice(0, PER_FRIEND); } catch { /* next */ }
  }
  return found;
}

const md = s => String(s).replace(/([[\]|*_])/g, '\\$1');
const ago = d => (d ? d.slice(0, 10) : '');

function writeBetween(file, start, end, body) {
  const page = fs.readFileSync(file, 'utf8');
  const a = page.indexOf(start), b = page.indexOf(end);
  if (a < 0 || b < 0) throw new Error(`${file} has no ${start} markers`);
  fs.writeFileSync(file, page.slice(0, a) + start + '\n' + body + '\n' + page.slice(b));
}

function pages(list) {
  const rows = list.friends.map(f => {
    const x = f.found || {};
    const feed = x.feed ? `[feed](${x.feed})${x.last ? ` · last ${ago(x.last)}` : ''}` : x.checked ? (x.alive === false ? 'site gone quiet' : 'no feed found') : 'not yet looked';
    const code = x.changelog ? `[changelog](${x.changelog}) · last ${ago(x.codeLast)}` : f.code ? `[code](${f.code})` : '';
    return `| [${md(f.name)}](${f.site}) | ${KIND[f.kind] || f.kind} | ${md(f.why || '')} | ${feed}${code ? ` · ${code}` : ''} |`;
  });
  writeBetween(path.join(GARDEN, 'Friends of the site.md'), '<!-- friends:start -->', '<!-- friends:end -->',
    ['', '| Friend | For | Known here for | Feed or changelog |', '| --- | --- | --- | --- |', ...rows, ''].join('\n'));

  const since = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  const items = list.friends.flatMap(f => {
    const x = f.found || {};
    return [...(x.items || []).slice(0, PER_FRIEND), ...(x.codeItems || [])].filter(i => i.date >= since).map(i => ({ ...i, who: f.name, site: f.site }));
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_ITEMS);
  const checked = list.friends.map(f => f.found?.checked).filter(Boolean).sort().at(-1) || 'never';
  const byDay = new Map();
  for (const i of items) { const d = ago(i.date); byDay.set(d, [...(byDay.get(d) || []), i]); }
  const body = items.length
    ? [...byDay].map(([d, xs]) => `**${d}** · ${xs.map(i => `[${md(i.title)}](${i.link}) (${md(i.who)})`).join(' · ')}`).join('\n\n')
    : 'Nothing new has been gathered yet; the first visit fills this in.';
  writeBetween(path.join(GARDEN, "Friends' feed.md"), '<!-- feed:start -->', '<!-- feed:end -->',
    ['', `*Gathered ${checked}, from ${list.friends.filter(f => f.found?.feed || f.found?.changelog).length} of ${list.friends.length} friends; the last ${KEEP_DAYS} days.*`, '', body, ''].join('\n'));
}

async function main() {
  const list = JSON.parse(fs.readFileSync(LIST, 'utf8'));
  if (!process.argv.includes('--offline')) {
    let i = 0;
    const next = async () => { while (i < list.friends.length) { const f = list.friends[i++]; f.found = await visit(f); process.stdout.write(`${f.found.feed ? '+' : '.'} ${f.name}\n`); } };
    await Promise.all(Array.from({ length: 6 }, next));
    fs.writeFileSync(LIST, JSON.stringify(list, null, 2) + '\n');
  }
  pages(list);
  console.log(`Friends: ${list.friends.filter(f => f.found?.feed).length} feeds, ${list.friends.filter(f => f.found?.changelog).length} changelogs, of ${list.friends.length}`);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { pages, visit };
