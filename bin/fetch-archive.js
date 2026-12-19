#!/usr/bin/env node
'use strict';
// Fetch a full copy of the old blog from its read-only archive, politely and resumably.
//
//   node bin/fetch-archive.js --out archive            everything: months, posts, comment pages, standing pages, feeds
//   node bin/fetch-archive.js --out archive --media    the same, and the images the posts use
//   node bin/fetch-archive.js --dry-run --limit 40     show what would be fetched, write nothing
//   node bin/fetch-archive.js --out archive --media --map found.json
//                                                      retry failed images, taking those listed in found.json from the address given there
//
// It needs Node 18 or later and nothing else. It may be stopped and started again at any time:
// what is already saved is read from disk, not fetched again, unless --refresh is given.
//
// What it saves, under --out:
//   pages/<same path as on the old site>/index.html    the pages exactly as served
//   media/<host>/<path>                                images, with --media
//   manifest.json                                      one entry per address: kind, file, status, size, hash, when
//
// It never leaves the blog's own corner of the archive, except for images, which may only come
// from the hosts listed in MEDIA_HOSTS.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULTS = {
  base: 'https://archive.blogs.harvard.edu/sj/',
  out: 'archive',
  from: '2003-03', to: '2023-06', // the months the blog ran; any others it links to are found along the way
  delay: 1000,                    // milliseconds between requests
  limit: Infinity,                // stop after this many requests
  retries: 3,
  media: false, listings: false, refresh: false, dryRun: false,
  retryMissing: false,            // ask again for addresses the server has already said do not exist (404 or 410)
  wayback: 'https://web.archive.org/web/2id_/', // the Wayback Machine's nearest capture, as the original bytes; '' turns it off
  map: '',                        // a JSON file of { "address that failed": "address to fetch instead" }, for images found by hand
  agent: 'longestnow-archive-fetch/1 (one-time personal copy of the author\'s own blog; https://longestnow.org)',
};

// Images on the old blog were served through a resizing proxy, or from the live host that is now gone.
const MEDIA_HOSTS = /^(i[0-9]\.wp\.com|blogs\.harvard\.edu|blogs\.law\.harvard\.edu|archive\.blogs\.harvard\.edu)$/;
const IMAGE = /\.(png|jpe?g|gif|webp|svg|bmp|ico|pdf|mp3|ogg|mp4)$/i;

// ---- addresses ----

// Every month from `from` to `to`, as 'YYYY/MM/'.
function months(from, to) {
  const list = [];
  let [year, month] = from.split('-').map(Number);
  const [lastYear, lastMonth] = to.split('-').map(Number);
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    list.push(`${year}/${String(month).padStart(2, '0')}/`);
    if (++month > 12) { month = 1; year++; }
  }
  return list;
}

// What kind of page an address is, judged by its path below the blog's base. Returns null for anything not wanted.
function classify(rel, options = {}) {
  // Only the blog's own machinery lives under a top-level wp-*; posts may well be called wp-something.
  if (rel.includes('?') || /^wp-|^xmlrpc/.test(rel)) return null;
  if (rel === '') return 'home';
  if (/^(comments\/)?feed\/$/.test(rel)) return 'feed';
  if (/^\d{4}\/\d{2}\/(page\/\d+\/)?$/.test(rel)) return 'month';
  if (/^\d{4}\/\d{2}\/\d{2}\/[^/]+\/$/.test(rel)) return 'post';
  if (/^\d{4}\/\d{2}\/\d{2}\/[^/]+\/comment-page-\d+\/$/.test(rel)) return 'comments';
  if (/^(category|tag|author)\/.+\/$/.test(rel)) return options.listings ? 'listing' : null;
  if (/^files\/.+/.test(rel) && IMAGE.test(rel)) return options.media ? 'media' : null;
  if (/^[a-z0-9][a-z0-9-]*\/$/i.test(rel) && !/^(page|feed|comments|category|tag|author|files|\d{4})\/$/.test(rel)) return 'page';
  return null; // years, days, home pagination, per-post feeds, trackbacks: all repeat what the months hold
}

// An address as written in a page, made whole and stripped of its fragment. Pages get a trailing slash.
function normalise(href, from, base) {
  let url;
  try { url = new URL(href.replace(/&amp;/g, '&'), from); } catch { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  url.hash = '';
  // The archive's pages still point at the old live host here and there. It is the same blog.
  const home = new URL(base);
  if (/^blogs\.(law\.)?harvard\.edu$/.test(url.hostname) && url.pathname.startsWith(home.pathname.replace(/\/$/, ''))) {
    url.protocol = home.protocol; url.host = home.host;
  }
  if (url.host === home.host && !url.search && !/\.[a-z0-9]{2,5}$/i.test(url.pathname) && !url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

// The addresses a page mentions: where it links, and what images it shows.
function mentions(html) {
  const found = { links: [], images: [] };
  for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)) found.links.push(m[1]);
  for (const m of html.matchAll(/<(?:img|source)\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) found.images.push(m[1]);
  for (const m of html.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/gi)) for (const part of m[1].split(',')) found.images.push(part.trim().split(/\s+/)[0]);
  for (const href of found.links) if (IMAGE.test(href.split('?')[0])) found.images.push(href);
  return found;
}

// Where an image may be fetched from, best first: the archive's own copy at full size, then as the page had it,
// then the site it was first taken from, and last the Wayback Machine's copy of that.
function mediaCandidates(src, from, base, wayback = '') {
  let url;
  try { url = new URL(src.replace(/&amp;/g, '&'), from); } catch { return []; }
  if (!MEDIA_HOSTS.test(url.hostname) || !IMAGE.test(url.pathname)) return [];
  const home = new URL(base);
  let inner = url;
  if (/^i[0-9]\.wp\.com$/.test(url.hostname)) {                 // i0.wp.com/<host>/<path>?resize=...
    try { inner = new URL('https://' + url.pathname.slice(1)); } catch { return []; }
  }
  const candidates = [];
  if (/harvard\.edu$/.test(inner.hostname) && inner.pathname.startsWith(home.pathname)) {
    const archived = `${home.origin}${inner.pathname}`;
    candidates.push(archived.replace(/-\d+x\d+(\.[a-z0-9]+)$/i, '$1'), archived); // the original, then the thumbnail
  }
  url.search = '';
  candidates.push(url.href);
  if (inner !== url) { inner.search = ''; candidates.push(inner.href); }      // the picture behind the resizing proxy
  if (wayback) candidates.push(`${wayback}http://${inner.host}${inner.pathname}`);
  return [...new Set(candidates)];
}

// Where an address is kept on disk.
function fileFor(url, kind, base) {
  const u = new URL(url);
  if (kind === 'media') return path.join('media', u.hostname, ...decodeURIComponent(u.pathname).split('/').filter(Boolean));
  const rel = decodeURIComponent(u.pathname.slice(new URL(base).pathname.length));
  return path.join('pages', ...rel.split('/').filter(Boolean), kind === 'feed' ? 'index.xml' : 'index.html');
}

// ---- the crawl ----

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// One address, tried a few times. Waits longer after each failure, and as long as the server asks.
async function get(url, { fetch, agent, retries, delay }) {
  for (let attempt = 0; ; attempt++) {
    let status = 0, wait = delay * 2 ** (attempt + 1);
    try {
      const res = await fetch(url, { headers: { 'user-agent': agent, accept: '*/*' }, redirect: 'follow' });
      status = res.status;
      if (res.ok) return { status, url: res.url || url, type: res.headers.get('content-type') || '', body: Buffer.from(await res.arrayBuffer()) };
      if (status !== 429 && status < 500) return { status, url };
      const asked = Number(res.headers.get('retry-after'));
      if (asked > 0) wait = Math.min(asked * 1000, 120000);
    } catch (err) {
      if (attempt >= retries) return { status: 0, url, error: String(err.cause?.code || err.message) };
    }
    if (attempt >= retries) return { status, url };
    await sleep(wait);
  }
}

async function crawl(given = {}) {
  const o = { ...DEFAULTS, fetch: globalThis.fetch, log: line => console.log(line), ...given };
  o.base = o.base.replace(/\/*$/, '/');
  const basePath = new URL(o.base).pathname, baseOrigin = new URL(o.base).origin;
  const manifestFile = path.join(o.out, 'manifest.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { base: o.base, pages: {} };
  const saveManifest = () => { if (!o.dryRun) { fs.mkdirSync(o.out, { recursive: true }); fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1)); } };

  const found = o.map ? JSON.parse(fs.readFileSync(o.map, 'utf8')) : {};
  const queue = [], queued = new Set();
  const tally = { fetched: 0, kept: 0, failed: 0, missing: 0, requests: 0 };

  function add(url, kind, alternates = []) {
    if (queued.has(url)) return;
    queued.add(url);
    queue.push({ url, kind, alternates });
  }
  // A page address found somewhere: queue it if it lies inside the blog and is of a wanted kind.
  function consider(href, from) {
    const url = normalise(href, from, o.base);
    if (!url || !url.startsWith(baseOrigin + basePath)) return;
    const kind = classify(url.slice((baseOrigin + basePath).length), o);
    if (kind && kind !== 'media') add(url, kind);
  }
  function discover(html, from) {
    const found = mentions(html);
    for (const href of found.links) consider(href, from);
    if (o.media) for (const src of found.images) {
      const [first, ...rest] = mediaCandidates(src, from, o.base, o.wayback);
      if (first) add(first, 'media', rest);
    }
  }

  add(o.base, 'home');
  for (const month of months(o.from, o.to)) add(o.base + month, 'month');
  add(o.base + 'feed/', 'feed');
  add(o.base + 'comments/feed/', 'feed');

  let sinceSave = 0;
  while (queue.length) {
    const { url, kind, alternates } = queue.shift();
    const file = fileFor(url, kind, o.base), full = path.join(o.out, file);
    const known = manifest.pages[url];

    // Already saved: read it for the links it holds, and move on without asking the server.
    if (!o.refresh && known && known.status === 200 && fs.existsSync(path.join(o.out, known.file))) {
      tally.kept++;
      if (kind !== 'media' && kind !== 'feed') discover(fs.readFileSync(path.join(o.out, known.file), 'utf8'), url);
      continue;
    }
    // The server has said this does not exist, as with a month that had no posts. That answer is kept,
    // unless --retry-missing is given or the map file now offers another place to look.
    if (!o.refresh && !o.retryMissing && known && (known.status === 404 || known.status === 410) && !found[url]) { tally.missing++; continue; }
    if (tally.requests >= o.limit) { o.log(`stopped at the limit of ${o.limit} requests, with ${queue.length + 1} addresses still waiting`); break; }
    if (o.dryRun && kind === 'media') { o.log(`would fetch  media     ${url}`); continue; }

    if (tally.requests) await sleep(o.delay);
    tally.requests++;
    // An image missing from one place may be had from another. One found by hand is tried before all the rest.
    // A page of HTML sent in place of a picture counts as a miss.
    const places = [found[url], url, ...alternates].filter(Boolean);
    let got, source;
    for (const place of places) {
      if (got) { await sleep(o.delay); tally.requests++; }
      got = await get(place, o); source = place;
      if (kind === 'media' && got.status === 200 && /^text\/html/.test(got.type)) got = { status: 404, url: place };
      if (got.status === 200) break;
    }

    const entry = { kind, status: got.status, fetched: new Date().toISOString() };
    if (got.error) entry.error = got.error;
    if (source !== url) entry.source = source;
    if (got.status === 200) {
      Object.assign(entry, { file, bytes: got.body.length, sha: crypto.createHash('sha256').update(got.body).digest('hex').slice(0, 16) });
      if (!o.dryRun) { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, got.body); }
      if (kind !== 'media' && kind !== 'feed') discover(got.body.toString('utf8'), got.url.startsWith(baseOrigin + basePath) ? got.url : url);
      tally.fetched++;
      o.log(`${o.dryRun ? 'would save' : 'saved     '}  ${kind.padEnd(9)} ${url}`);
    } else {
      tally.failed++;
      o.log(`failed ${String(got.status || got.error).padEnd(5)} ${kind.padEnd(9)} ${url}`);
    }
    manifest.pages[url] = entry;
    if (++sinceSave >= 25) { saveManifest(); sinceSave = 0; }
  }
  saveManifest();

  const kinds = {};
  for (const entry of Object.values(manifest.pages)) if (entry.status === 200) kinds[entry.kind] = (kinds[entry.kind] || 0) + 1;
  const failures = Object.entries(manifest.pages).filter(([, entry]) => entry.status !== 200).map(([url, entry]) => ({ url, status: entry.status, kind: entry.kind }));
  return { ...tally, waiting: queue.length, kinds, failures };
}

// ---- command line ----

function readArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (!argv[i].startsWith('--') || !(name in DEFAULTS)) throw new Error(`unknown option ${argv[i]}`);
    if (typeof DEFAULTS[name] === 'boolean') o[name] = true;
    else o[name] = typeof DEFAULTS[name] === 'number' ? Number(argv[++i]) : argv[++i];
  }
  return o;
}

if (require.main === module) {
  if (process.argv.includes('--help')) {
    console.log('Options: --out DIR  --media  --listings  --refresh  --dry-run  --limit N  --delay MS  --from YYYY-MM  --to YYYY-MM  --base URL  --map FILE  --wayback URL  --retry-missing');
    process.exit(0);
  }
  crawl(readArgs(process.argv.slice(2))).then(done => {
    console.log(`\n${done.fetched} fetched, ${done.kept} already here, ${done.failed} failed, ${done.missing} known to be missing and not asked for again, ${done.waiting} not reached.`);
    console.log('Saved so far: ' + (Object.entries(done.kinds).map(([kind, n]) => `${n} ${kind}`).join(', ') || 'nothing'));
    if (done.failures.length) console.log('Failures are listed in manifest.json. Run again to retry those that were errors; add --retry-missing to ask again for the 404s.');
  }, err => { console.error(err.message); process.exit(1); });
}

module.exports = { crawl, classify, months, normalise, mentions, mediaCandidates, fileFor, DEFAULTS };
