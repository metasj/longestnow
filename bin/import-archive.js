#!/usr/bin/env node
'use strict';
// Import the old blog from the pages bin/fetch-archive.js saved, into content/ as markdown.
//
//   node bin/import-archive.js <archive-folder> [--dry] [--report report.json]
//
// <archive-folder> holds manifest.json, pages/ and media/ (and optionally found.json).
// Posts go to content/blog, standing pages to content/garden, comments to content/comments/<id>/,
// images and files the archive held to content/media/archive/. Re-running is safe: numbers are
// kept in content/import-map.json, so a page keeps its number however often it is imported.
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const TurndownService = require('turndown');
const { slugify, sha } = require('../lib/core');

const ROOT = path.join(__dirname, '..');
const DIR = process.env.TLN_DIR || ROOT;
const CONTENT = path.join(DIR, 'content');
const OLD = 'https://archive.blogs.harvard.edu/sj/';
const OLD_HOSTS = /^https?:\/\/(?:archive\.)?blogs\.(?:law\.)?harvard\.edu\/sj\//i;
const POST_BASE = 2001, PAGE_BASE = 4001;

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const archive = args.find(a => !a.startsWith('--') && a !== flag('report'));
if (!archive) { console.error('usage: import-archive.js <archive-folder> [--dry] [--report file]'); process.exit(2); }
const DRY = !!flag('dry');

const manifest = JSON.parse(fs.readFileSync(path.join(archive, 'manifest.json'), 'utf8')).pages;
const found = (() => { try { return JSON.parse(fs.readFileSync(path.join(archive, 'found.json'), 'utf8')); } catch { return {}; } })();

// ---------- media: every file the archive fetched gets a local address ----------
// Old address -> /media/archive/<path under the old host>. Jetpack (i0.wp.com) copies keep their host in the path.
const media = new Map();
for (const [url, m] of Object.entries(manifest)) {
  if (m.kind !== 'media' || m.status !== 200 || !m.file) continue;
  const rel = m.file.replace(/^media\//, '').replace(/^archive\.blogs\.harvard\.edu\/sj\/files\//, '');
  media.set(url.split('?')[0], { src: path.join(archive, m.file), rel: 'archive/' + rel });
}
const mediaFor = url => {
  const u = String(url || '').replace(/^\/\//, 'https://').split('#')[0];
  const bare = u.split('?')[0].replace(/^http:/, 'https:');
  // A Jetpack copy (i0.wp.com/<host>/<path>) stands for the original at <host>/<path>.
  const unjet = bare.replace(/^https:\/\/i\d\.wp\.com\//, 'https://');
  if (unjet !== bare) { const hit = mediaFor(unjet); if (hit) return hit; }
  for (const k of [u, bare, bare.replace('https://archive.blogs.harvard.edu/sj/', 'https://blogs.harvard.edu/sj/'),
    bare.replace(/^https:\/\/blogs\.harvard\.edu\/sj\//, OLD), bare.replace(/^https:\/\/blogs\.law\.harvard\.edu\/sj\//, OLD)]) {
    if (media.has(k)) return media.get(k);
  }
  return null;
};

// ---------- markdown ----------
const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', emDelimiter: '*', bulletListMarker: '-', hr: '---' });
// Kept as HTML: what markdown has no word for, so the page looks as it did.
td.keep(['small', 'big', 'center', 'sup', 'sub', 'u', 'iframe', 'object', 'embed', 'video', 'audio', 'table', 'font', 'abbr', 'cite', 'dl', 'span', 'script', 'form', 'map', 'figure']);
td.keep(node => node.nodeName === 'P' && /text-align:\s*(center|right)/i.test(node.getAttribute('style') || ''));
td.keep(node => node.nodeName === 'DIV' && /text-align:\s*(center|right)|float/i.test(node.getAttribute('style') || ''));
td.keep(node => node.nodeName === 'IMG' && (node.getAttribute('width') || node.getAttribute('height') || node.getAttribute('align') || node.getAttribute('class')));
td.addRule('strike', { filter: ['del', 's', 'strike'], replacement: c => `~~${c}~~` });

// ---------- reading one saved page ----------
const MONTHS = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
const pad = n => String(n).padStart(2, '0');

function citeDate(text) {
  // "Tuesday February 10th 2009, 12:47 am"
  const m = String(text).match(/([A-Z][a-z]+) (\d+)(?:st|nd|rd|th)? (\d{4}),\s*(\d+):(\d+)\s*(am|pm)/i);
  if (!m) return '';
  let h = +m[4] % 12; if (/pm/i.test(m[6])) h += 12;
  return `${m[3]}-${pad(MONTHS[m[1]])}-${pad(m[2])}T${pad(h)}:${m[5]}`;
}
function commentDate(text) {
  // "03.01.09 @ 6:52 pm" (month.day.year)
  const m = String(text).match(/(\d\d)\.(\d\d)\.(\d\d)\s*@\s*(\d+):(\d+)\s*(am|pm)/i);
  if (!m) return '';
  let h = +m[4] % 12; if (/pm/i.test(m[6])) h += 12;
  const y = +m[3] < 50 ? 2000 + +m[3] : 1900 + +m[3];
  return `${y}-${m[1]}-${m[2]}T${pad(h)}:${m[5]}`;
}

const report = { posts: 0, pages: 0, comments: 0, pingbacks: 0, duplicates: [], mediaLocal: 0, mediaMissing: {}, offsite: {}, emptyBodies: [], noDate: [], errors: [] };

function readPage(url, m) {
  // The archive was saved on a Mac, where /Order/ and /order/ are one folder: fall back to the lower-case copy.
  let file = path.join(archive, m.file);
  if (!fs.existsSync(file)) file = path.join(archive, m.file.toLowerCase());
  const html = fs.readFileSync(file, 'utf8');
  const $ = cheerio.load(html, { decodeEntities: true });
  const post = $('#content .post').first();
  if (!post.length) throw new Error('no .post block');
  const canonical = ($('link[rel="canonical"]').attr('href') || url).replace(/^http:/, 'https:');
  const title = post.find('a.title').first().text().trim() || $('title').text().replace(/\s*[|–-]\s*The Longest Now.*$/i, '').trim();
  const cite = post.find('.cite').first();
  const published = $('meta[property="article:published_time"]').attr('content') || '';
  const modified = $('meta[property="article:modified_time"]').attr('content') || '';
  // The blog's own local date (in its address and its byline) wins over the UTC timestamp, so a post
  // stays in the month it was filed under. WordPress writes -0001-11-30 for "no date".
  const fromUrl = (canonical.match(/\/sj\/(\d{4})\/(\d{2})\/(\d{2})\//) || []).slice(1).join('-');
  const fromCite = citeDate(cite.text());
  const fromMeta = /^(19|20)\d\d-/.test(published) ? published.slice(0, 16) : '';
  const date = fromUrl ? (fromCite.startsWith(fromUrl) ? fromCite : fromUrl) : (fromCite || fromMeta);
  const cats = cite.find('a[rel~="category"], a[rel~="tag"]').map((i, a) => {
    const href = $(a).attr('href') || '';
    const s = (href.match(/\/(?:category|tag)\/(?:[^/]+\/)*([^/]+)\/?$/) || [])[1];
    return { slug: s || slugify($(a).text()), name: $(a).text().trim() };
  }).get().filter(c => c.slug && c.slug !== 'uncategorized');
  const postTags = $('a[rel="tag"]').filter((i, a) => !$(a).closest('.cite').length && !$(a).closest('.tagcloud').length)
    .map((i, a) => ({ slug: ((($(a).attr('href') || '').match(/\/tag\/([^/]+)/) || [])[1]) || slugify($(a).text()), name: $(a).text().trim() })).get();

  // Body: everything in .post after the cite block, up to the share buttons / related posts / comment count.
  const body = $('<div></div>');
  let node = cite[0] ? cite[0].nextSibling : post.children().first()[0];
  for (; node; node = node.nextSibling) {
    const el = $(node);
    if (node.type === 'tag' && (el.is('.sharedaddy, #jp-relatedposts, .jp-relatedposts, .commentPos, .sep, .commentlist, .navigation') || el.find('.sharedaddy').length && !el.text().trim())) break;
    if (node.type === 'tag' && el.is('a[name="comments"]')) break;
    body.append(el.clone());
  }
  body.find('.sharedaddy, #jp-relatedposts, script, style, noscript').remove();

  // Comments.
  const comments = [];
  $('.commentlist .commentBox').each((i, box) => {
    const b = $(box).clone();
    const meta = b.children('i').last();
    const metaText = meta.text();
    const kind = (metaText.match(/^\s*(Comment|Pingback|Trackback) by/i) || [, 'Comment'])[1].toLowerCase();
    const authorLink = meta.find('a.url').first();
    const author = (authorLink.length ? authorLink.text() : metaText.replace(/^\s*(Comment|Pingback|Trackback) by\s*/i, '').replace(/\s+\d\d\.\d\d\.\d\d[\s\S]*$/, '')).trim() || 'Anonymous';
    const anchor = (meta.find('a[href^="#comment-"]').attr('href') || '').replace('#comment-', '');
    meta.remove();
    comments.push({ kind, author, url: authorLink.attr('href') || '', date: commentDate(metaText), wpid: anchor, html: b.html() || '' });
  });

  return { url, canonical, title, date, modified: modified.slice(0, 10), cats: [...cats, ...postTags], body, comments, $ };
}

// ---------- links and images inside a body ----------
function oldPath(u) {
  const m = String(u || '').match(OLD_HOSTS);
  if (!m) return null;
  return '/' + u.replace(OLD_HOSTS, '').split('#')[0].split('?')[0];
}

function rewrite(page, addressOf) {
  const { $, body } = page;
  body.find('img').each((i, img) => {
    const e = $(img);
    let src = e.attr('src') || e.attr('data-orig-file') || '';
    const hit = mediaFor(src) || mediaFor(e.attr('data-orig-file')) || mediaFor(e.attr('data-large-file'));
    for (const a of ['srcset', 'sizes', 'data-orig-file', 'data-large-file', 'data-medium-file', 'data-permalink', 'data-attachment-id', 'data-orig-size', 'data-comments-opened', 'data-image-meta', 'data-image-title', 'data-image-description', 'data-image-caption', 'loading', 'decoding']) e.removeAttr(a);
    if (hit) { e.attr('src', '/media/' + hit.rel); hit.used = true; report.mediaLocal++; }
    else if (/harvard\.edu|wp\.com/i.test(src)) {
      const alt = found[src] || found[src.split('?')[0]];
      (report.mediaMissing[page.url] ||= []).push(alt ? { src, wayback: alt } : { src });
    } else if (/^https?:/.test(src)) (report.offsite[page.url] ||= []).push(src);
  });
  body.find('a[href]').each((i, a) => {
    const e = $(a);
    let href = e.attr('href').trim();
    // Links written relative to the old blog (2003's Manila-era "discuss/msgReader$9", bare host names)
    // are made whole first: a bare domain gets http://, an address gets mailto:, the rest resolves against the old page.
    if (!/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) {
      if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(href)) href = 'mailto:' + href;
      else if (/^(www\.|[\w-]+(\.[\w-]+)*\.(com|org|net|edu|gov|info|io|co\.uk)(\/|$))/i.test(href)) href = 'http://' + href;
      else { try { href = new URL(href, page.canonical).href; } catch { } }
      e.attr('href', href);
    }
    const hit = mediaFor(href);
    if (hit) { e.attr('href', '/media/' + hit.rel); hit.used = true; return; }
    const p = oldPath(href);
    if (p != null) {
      const hash = href.includes('#') ? '#' + href.split('#')[1] : '';
      const target = addressOf(p);
      // Not a page that came across (an old day view, a Manila discussion): send it to the old archive itself.
      e.attr('href', target || (OLD + p.replace(/^\//, '') + hash));
    }
  });
}

function toMarkdown(html) {
  return td.turndown(html || '').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// ---------- files ----------
const yamlStr = s => JSON.stringify(String(s));
function frontmatter(o) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (Array.isArray(v)) lines.push(`${k}: [${v.map(yamlStr).join(', ')}]`);
    else if (typeof v === 'number') lines.push(`${k}: ${v}`);
    else lines.push(`${k}: ${yamlStr(v)}`);
  }
  lines.push('---');
  return lines.join('\n') + '\n';
}
const fileSafe = t => t.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120).replace(/[. ]+$/, '') || 'Untitled';

// ---------- main ----------
function main() {
  const mapFile = path.join(CONTENT, 'import-map.json');
  const idMap = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};

  // 1. Read every saved post and page; fold pages saved under two addresses into one, by canonical link.
  const byCanon = new Map();
  for (const [url, m] of Object.entries(manifest)) {
    if (!['post', 'page'].includes(m.kind) || m.status !== 200 || !m.file) continue;
    let p;
    try { p = readPage(url, m); } catch (e) { report.errors.push({ url, error: e.message }); continue; }
    p.kind = m.kind;
    const k = p.canonical;
    if (byCanon.has(k)) {
      const first = byCanon.get(k);
      first.alsoAt.push(url);
      report.duplicates.push({ kept: first.url, alsoAt: url });
    } else { p.alsoAt = url === k ? [] : [url]; byCanon.set(k, p); }
  }
  const pages = [...byCanon.values()];
  pages.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.canonical.localeCompare(b.canonical));

  // 2. Numbers, slugs and addresses.
  let nextPost = Math.max(POST_BASE - 1, ...Object.values(idMap).filter(n => n < PAGE_BASE)) + 1;
  let nextPage = Math.max(PAGE_BASE - 1, ...Object.values(idMap).filter(n => n >= PAGE_BASE)) + 1;
  const addr = new Map();   // old path -> new address
  const usedSlug = { post: new Set(), page: new Set() };
  for (const p of pages) {
    const op = oldPath(p.canonical);
    p.id = idMap[op] ??= (p.kind === 'post' ? nextPost++ : nextPage++);
    let slug = op.replace(/\/+$/, '').split('/').pop() || slugify(p.title);
    slug = slugify(decodeURIComponent(slug)) || `p${p.id}`;
    while (usedSlug[p.kind].has(slug)) slug = `${slug}-${p.id}`;
    usedSlug[p.kind].add(slug);
    p.slug = slug;
    p.address = `/${p.kind === 'post' ? 'e' : 'w'}/${slug}/`;
    p.oldPaths = [op, ...p.alsoAt.map(oldPath)].filter(Boolean);
    for (const o of p.oldPaths) { addr.set(o, p.address); addr.set(o.replace(/\/?$/, '/'), p.address); }
  }
  const addressOf = old => addr.get(old) || addr.get(old.replace(/\/?$/, '/')) || null;

  // 3. Write.
  const blog = path.join(CONTENT, 'blog'), garden = path.join(CONTENT, 'garden');
  const names = { post: new Set(), page: new Set() };
  for (const f of fs.existsSync(blog) ? fs.readdirSync(blog) : []) names.post.add(f.toLowerCase());
  for (const f of fs.existsSync(garden) ? fs.readdirSync(garden) : []) names.page.add(f.toLowerCase());
  // Re-imports overwrite their own files: drop names this importer wrote last time.
  const prev = path.join(CONTENT, '.imported.json');
  const prevFiles = fs.existsSync(prev) ? JSON.parse(fs.readFileSync(prev, 'utf8')) : [];
  for (const f of prevFiles) {
    names[f.startsWith('blog/') ? 'post' : 'page'].delete(path.basename(f).toLowerCase());
    if (!DRY) fs.rmSync(path.join(CONTENT, f), { force: true });
  }
  const written = [];
  const tagNames = {};

  for (const p of pages) {
    rewrite(p, addressOf);
    let md = toMarkdown(p.body.html());
    if (!md.trim()) report.emptyBodies.push(p.canonical);
    if (!p.date) report.noDate.push(p.canonical);
    // A tag keeps its old display name where that name still gives the old address; otherwise the old slug.
    const tags = [...new Set(p.cats.map(c => { tagNames[c.slug] = c.name; return slugify(c.name) === c.slug ? c.name : c.slug; }))];
    if (p.kind === 'post') report.posts++; else report.pages++;

    let base = fileSafe(p.title || p.slug);
    const set = names[p.kind];
    if (set.has((base + '.md').toLowerCase())) base = `${base} (${(p.date || '').slice(0, 10) || p.id})`;
    while (set.has((base + '.md').toLowerCase())) base += ` ${p.id}`;
    set.add((base + '.md').toLowerCase());
    const rel = `${p.kind === 'post' ? 'blog' : 'garden'}/${base}.md`;

    const head = {
      id: p.id, title: p.title || p.slug, slug: p.slug, date: (p.date || '2003-01-01').slice(0, 10),
      updated: p.modified && p.modified > (p.date || '').slice(0, 10) ? p.modified : undefined,
      type: p.kind === 'post' ? undefined : 'note', tags, author: 'sj',
      llm: p.kind === 'page' ? 'closed' : undefined, comments: undefined,   // every page takes comments, held for review (SJK, 2026-12-20)
      wp_path: p.oldPaths.length === 1 ? p.oldPaths[0] : p.oldPaths,
      source: p.canonical,
    };
    const file = frontmatter(head) + md;
    written.push(rel);

    // Comments: approved, one file each, in time order.
    const cdir = path.join(CONTENT, 'comments', String(p.id));
    if (!DRY) fs.rmSync(cdir, { recursive: true, force: true });
    p.comments.forEach((c, i) => {
      if (c.kind === 'comment') report.comments++; else report.pingbacks++;
      const name = `${(c.date || p.date || '').replace(/[:T]/g, '-') || 'undated'}-${sha(c.wpid + c.author + c.html).slice(0, 6)}.md`;
      const ch = frontmatter({ author: c.author, date: c.date, status: 'approved', via: c.kind === 'comment' ? 'import' : c.kind, url: c.url, wp_comment: c.wpid });
      if (!DRY) { fs.mkdirSync(cdir, { recursive: true }); fs.writeFileSync(path.join(cdir, name), ch + toMarkdown(c.html)); }
    });

    if (!DRY) { fs.mkdirSync(path.dirname(path.join(CONTENT, rel)), { recursive: true }); fs.writeFileSync(path.join(CONTENT, rel), file); }
  }

  // 4. Media the pages use, copied once.
  if (!DRY) for (const m of media.values()) {
    const dest = path.join(CONTENT, 'media', m.rel);
    if (fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(m.src).size) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(m.src, dest);
  }

  // 5. Old archive views and categories become redirects too (written into data the build reads).
  const extra = [];
  for (const [url, m] of Object.entries(manifest)) {
    const op = oldPath(url);
    if (!op || m.status !== 200) continue;
    const mm = op.match(/^\/(\d{4})\/(\d{2})\/$/);
    if (mm) extra.push({ from: op, to: `/archive/${mm[1]}/${mm[2]}/` });
    const y = op.match(/^\/(\d{4})\/$/);
    if (y) extra.push({ from: op, to: `/archive/${y[1]}/` });
  }
  for (const slug of Object.keys(tagNames)) { extra.push({ from: `/category/${slug}/`, to: `/t/${slug}/` }); extra.push({ from: `/tag/${slug}/`, to: `/t/${slug}/` }); }
  extra.push({ from: '/feed/', to: '/' });

  report.duplicateCount = report.duplicates.length;
  report.oldAddresses = addr.size / 2;
  report.mediaFiles = media.size;
  report.mediaMissingCount = Object.values(report.mediaMissing).flat().length;
  report.offsiteCount = Object.values(report.offsite).flat().length;
  report.tags = Object.keys(tagNames).length;

  if (!DRY) {
    fs.writeFileSync(mapFile, JSON.stringify(idMap, null, 0).replace(/,"/g, ',\n"') + '\n');
    fs.writeFileSync(prev, JSON.stringify(written));
    fs.writeFileSync(path.join(CONTENT, 'old-redirects.json'), JSON.stringify(extra, null, 1));
    fs.writeFileSync(path.join(CONTENT, 'tag-names.json'), JSON.stringify(tagNames, null, 1));
  }
  const out = flag('report');
  if (out && out !== true) fs.writeFileSync(out, JSON.stringify(report, null, 1));
  console.log(`imported ${report.posts} posts, ${report.pages} standing pages, ${report.comments} comments, ${report.pingbacks} pingbacks/trackbacks`);
  console.log(`${report.duplicateCount} second addresses folded in; ${report.oldAddresses} old addresses map to new ones; ${report.tags} tags`);
  console.log(`images: ${report.mediaLocal} local, ${report.mediaMissingCount} from the old hosts not saved, ${report.offsiteCount} on other sites`);
  if (report.errors.length) console.log(`errors: ${report.errors.length}`, report.errors.slice(0, 5));
  if (report.emptyBodies.length) console.log(`empty bodies: ${report.emptyBodies.length}`);
}

main();
