'use strict';
// The finder's catalogue: what the search panel (theme/curator.js) looks through.
//
// Two files, so the panel can answer at once and then go deeper:
//   search-index.json  every post, note, project, tag and section, with title, address, date, tags and a line of text
//   search-text.json   the plain text of each post and note, keyed by the same number, fetched after the first
// Drafts are left out. Projects are found two ways: entries in index.projects (if the build adds them), and
// any page already written to out/o/<name>/index.html, read for its <title> and description.
const fs = require('fs');
const path = require('path');
const { slugify } = require('./core');

const KIND = { post: 'post', note: 'note' };

const plain = html => String(html || '')
  .replace(/<hr class="footnotes-sep">[\s\S]*$/, '')
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<summary>Read on\u2026<\/summary>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/\{\{ROOT\}\}/g, '')
  .replace(/\s+/g, ' ').trim();

const line = (text, max = 180) => {
  const t = plain(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)) + '\u2026';
};

const attr = (html, re) => { const m = html.match(re); return m ? plain(m[1]) : ''; };

// Projects under out/o/: described by o/projects.json where the build wrote one (lib/projects.js does),
// and otherwise by each page's own head. Either way the page's text is read from its <main>.
function projectsOnDisk(out) {
  const dir = path.join(out, 'o');
  if (!fs.existsSync(dir)) return [];
  const listed = new Map();
  try {
    for (const p of JSON.parse(fs.readFileSync(path.join(dir, 'projects.json'), 'utf8'))) if (p.short) listed.set(p.short, p);
  } catch { }
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'index.html')))
    .map(e => {
      const html = fs.readFileSync(path.join(dir, e.name, 'index.html'), 'utf8');
      if (/http-equiv="refresh"/i.test(html)) return null;   // a redirect, not a page
      if (/<meta name="robots" content="noindex">/i.test(html)) return null;   // kept for members, or locked
      const known = listed.get(e.name) || {};
      const title = known.title || attr(html, /<title>([\s\S]*?)<\/title>/i).replace(/\s+\u00b7\s+[^\u00b7]+$/, '') || e.name;
      const description = known.tagline || attr(html, /<meta\s+name="description"\s+content="([^"]*)"/i)
        || attr(html, /<p class="lead">([\s\S]*?)<\/p>/i);
      const tags = known.tags || attr(html, /<meta\s+name="keywords"\s+content="([^"]*)"/i).split(',').map(s => s.trim()).filter(Boolean);
      // The page's own body, without the boxes beside it that list other projects.
      const main = html.match(/<div class="body">([\s\S]*?)<\/div>\s*<aside class="context">/i) || html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
      return { title, url: `o/${e.name}/`, description, tags, date: known.year ? String(known.year) : undefined, text: plain(main ? main[1] : html) };
    })
    .filter(Boolean);
}

// Things a visitor can ask for (content/curator/errands.json): the curator routes a request for one
// to a store, a gift request or a page, and says so when nothing fits.
function errandsOf(dir) {
  if (!dir) return [];
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'content', 'curator', 'errands.json'), 'utf8')).items || []; } catch { return []; }
}

function build(index, fragments, out, dir) {
  const entries = [];
  const text = {};

  // Sections of the site: always findable by name, and the first thing a newcomer sees.
  const about = index.posts.find(p => p.id === String(index.site.about || ''));
  const sections = [
    ['Home', '', 'The front page: the newest posts'],
    ['Archive', 'archive/', 'Every post, by year and month'],
    ['Wiki', 'wiki/', 'The garden: undated pages anyone who has given a name may tend'],
    ['Tags', 't/', 'Every tag in use'],
    ['Puzzles', 'puzzles/', 'The day\u2019s puzzles: the Longest Meow, and others as they are laid out'],
    ['Recent changes', 'changes/', 'Whatever has lately been written, tended or said'],
  ];
  const showcase = path.join(out, 'o', 'index.html');
  if (index.projects || (fs.existsSync(showcase) && !/<meta name="robots" content="noindex">/i.test(fs.readFileSync(showcase, 'utf8')))) sections.push(['Projects', 'o/', 'Single-project pages: designs, demos, posters, papers']);
  if (about) sections.push(['About', about.url, line(about.excerpt)]);
  for (const [title, url, d] of sections) entries.push({ k: 'section', t: title, u: url, x: d });

  // Projects.
  const seen = new Set();
  const projects = [
    ...(index.projects || []).map(p => ({ title: p.title, url: p.url, description: p.description || p.excerpt || '', tags: p.tags || [], date: p.date, text: p.text || '' })),
    ...projectsOnDisk(out),
  ];
  for (const p of projects) {
    const url = String(p.url || '').replace(/^\/+/, '');
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const id = 'o:' + url;
    entries.push({ k: 'project', id, t: p.title, u: url, x: line(p.description), g: p.tags, ...(/^\d{4}-\d\d-\d\d/.test(p.date || '') ? { d: String(p.date).slice(0, 10) } : p.date ? { y: String(p.date).slice(0, 4) } : {}) });
    if (p.text) text[id] = plain(p.text);
  }

  // Posts and notes.
  for (const p of index.posts) {
    if (p.draft) continue;
    const e = { k: KIND[p.type] || 'post', id: p.id, t: p.title, u: p.url, x: line(p.description || p.excerpt) };
    if (p.type === 'post' && p.date) e.d = p.date.slice(0, 10);
    if (p.tags && p.tags.length) e.g = p.tags;
    if (p.aliases && p.aliases.length) e.a = p.aliases.map(a => a.split('#')[0].trim()).filter(a => !/^\d+$/.test(a));
    if (p.approved && p.approved.length) e.c = p.approved.length;
    entries.push(e);
    text[p.id] = plain(fragments[p.id]);
  }

  // Errands: what can be had, and how.
  for (const item of errandsOf(dir)) {
    const seenHow = new Set();
    const routes = (item.routes || []).filter(r => !seenHow.has(r.how + (r.url || '')) && seenHow.add(r.how + (r.url || '')));
    entries.push({ k: 'item', id: 'x:' + item.id, t: item.title, x: line(item.description), g: [item.shelf].filter(Boolean), w: item.words || [],
      ...(item.project && (index.site.projects === 'public' || !/^o\//.test(item.project)) ? { u: item.project } : {}), r: routes });   // project pages stay unlisted until public
  }

  // Tags, as places.
  for (const [tag, ids] of Object.entries(index.tags || {})) {
    entries.push({ k: 'tag', t: tag, u: `t/${slugify(tag)}/`, n: ids.length });
  }

  return { index: { v: 1, site: index.site.title, built: new Date().toISOString().slice(0, 10), entries }, text };
}

// Written after everything else in the folder, so that it sees every page, /o/ projects included.
function write({ index, fragments }, out, dir) {
  const found = build(index, fragments, out, dir);
  fs.writeFileSync(path.join(out, 'search-index.json'), JSON.stringify(found.index));
  fs.writeFileSync(path.join(out, 'search-text.json'), JSON.stringify(found.text));
  return found;
}

module.exports = { build, write, errandsOf, plain, line, projectsOnDisk };
