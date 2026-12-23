'use strict';
// Core: a folder of Obsidian-style markdown -> index + HTML fragments. No templates, no service.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');

const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const day = d => (d instanceof Date ? d.toISOString() : String(d ?? '')).slice(0, 10);
const key = s => String(s).trim().toLowerCase();
const parse = raw => matter(raw, {}); // passing options turns off gray-matter's shared result cache
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
// Bump when the shape of a cached fragment changes, so old caches are rebuilt once.
const FRAGMENT_VERSION = 'f4';
const paths = dir => ({ content: path.join(dir, 'content'), data: path.join(dir, 'data'), cache: path.join(dir, '.cache') });
// Posts (essays) live under /e/, notes and standing pages under /w/.
const urlOf = p => `${p.type === 'note' ? 'w' : 'e'}/${p.slug}/`;

const WIKILINK = /(!?)\[\[([^\]|#]+?)(#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;
const CODE = /(```[\s\S]*?```|`[^`\n]*`)/;
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
const MANUAL = /^(#{1,6}\s.*?)\s*\{manual\}\s*$/;
const NOT_PAGES = new Set(['comments', 'suggestions', 'media', 'projects', 'updates', 'barn']);

const walk = (root, rel = '') => fs.readdirSync(path.join(root, rel), { withFileTypes: true }).flatMap(e =>
  e.name.startsWith('.') || (!rel && NOT_PAGES.has(e.name)) ? []
    : e.isDirectory() ? walk(root, path.join(rel, e.name))
      : e.name.endsWith('.md') ? [path.join(rel, e.name)] : []);

function toPost(file, raw) {
  const { data: d, content } = parse(raw);
  const type = d.type || (file.split(path.sep)[0] === 'garden' ? 'note' : 'post');
  const title = String(d.title || path.basename(file, '.md'));
  return {
    id: String(d.id ?? ''), title, slug: String(d.slug || slugify(title)), type, file, raw, body: content,
    date: day(d.date), updated: day(d.updated || d.date), status: d.status || 'published',
    tags: [].concat(d.tags || []), aliases: [].concat(d.aliases || []).map(String), description: d.description || '',
    layout: d.layout || '', paper: d.paper || '', banner: d.banner || '', side: d.side || '',
    comments: d.comments || 'open', llm: d.llm || (type === 'note' ? 'open' : 'closed'),
    editors: [].concat(d.editors || []), author: d.author ? String(d.author) : '', wp_path: [].concat(d.wp_path || []).map(String),
  };
}

// Comments and suggestions are both "threads": content/<kind>/<page id>/<item>.md
function loadThreads(content, kind) {
  const out = {};
  const root = path.join(content, kind);
  if (!fs.existsSync(root)) return out;
  for (const pid of fs.readdirSync(root)) {
    const dir = path.join(root, pid);
    if (!fs.statSync(dir).isDirectory()) continue;
    out[pid] = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort().map(f => {
      const { data, content: body } = parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      return { ...data, id: f.slice(0, -3), post: pid, author: String(data.author || 'Anonymous'), status: data.status || 'pending',
        date: data.date instanceof Date ? data.date.toISOString() : String(data.date || ''), body: body.trim() };
    });
  }
  return out;
}

// Site updates: one file a day, content/updates/<YYYY-MM-DD>.md, saying what changed about the site itself
// in a way a reader would notice. The header holds the date and a one-line summary; the body, links to what changed.
function loadUpdates(content) {
  const root = path.join(content, 'updates');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).filter(f => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(f)).sort().reverse().map(f => {
    const { data, content: body } = parse(fs.readFileSync(path.join(root, f), 'utf8'));
    return { kind: 'site-update', t: day(data.date || f.slice(0, 10)), summary: String(data.summary || ''), body: body.trim(), status: data.status || 'published', file: f };
  }).filter(u => u.status === 'published');
}

function loadVault(dir) {
  const { content } = paths(dir);
  const posts = walk(content).sort().map(f => toPost(f, fs.readFileSync(path.join(content, f), 'utf8')));
  const ids = new Map(), slugs = new Map();
  for (const p of posts) {
    if (!p.id) throw new Error(`${p.file}: missing permanent id in frontmatter`);
    if (ids.has(p.id)) throw new Error(`duplicate id ${p.id}: ${ids.get(p.id)} and ${p.file}`);
    if (slugs.has(urlOf(p))) throw new Error(`duplicate address ${urlOf(p)}: ${slugs.get(urlOf(p))} and ${p.file}`);
    ids.set(p.id, p.file); slugs.set(urlOf(p), p.file);
  }
  return { posts, comments: loadThreads(content, 'comments'), suggestions: loadThreads(content, 'suggestions'), updates: loadUpdates(content) };
}

// A link may name an id, a slug, a title or any former name. All resolve to the permanent id.
// A former name may point into a section ("Old title#Section"), for a page that was folded into another:
// the resolver then remembers the section too, in map.sections.
function buildResolver(posts) {
  const map = new Map();
  map.sections = new Map();
  const add = (k, id, section) => {
    if (!k || map.has(key(k))) return;
    map.set(key(k), id);
    if (section) map.sections.set(key(k), section);
  };
  for (const p of posts) { add(p.id, p.id); add(p.title, p.id); add(p.slug, p.id); }
  for (const p of posts) for (const a of p.aliases) { const { name, section } = splitAlias(a); add(name, p.id, section); add(slugify(name), p.id, section); }
  return map;
}

// "Old title#Section" -> { name: 'Old title', section: 'Section' }; a plain alias has no section.
function splitAlias(alias) {
  const at = alias.indexOf('#');
  return at < 0 ? { name: alias, section: '' } : { name: alias.slice(0, at).trim(), section: alias.slice(at + 1).trim() };
}
const sectionHash = (p, section) => (section ? `#${p.id}-${slugify(section)}` : '');

// Read on: WordPress's cut, a line of its own reading <!--more-->. What comes after it is folded behind "Read on…"
// and opens with a click. It runs before the footnotes are gathered, so they stay outside the fold.
// Only a cut between whole blocks counts, only the first, and only if something follows it.
const CUT = /^<!--\s*more\s*-->$/;
function readOn(state) {
  const at = state.tokens.findIndex(t => t.type === 'html_block' && t.level === 0 && CUT.test(t.content.trim()));
  if (at < 0 || at === state.tokens.length - 1) return;
  state.tokens[at].content = '<details class="read-on"><summary>Read on\u2026</summary>\n';
  const end = new state.Token('html_block', '', 0);
  end.content = '</details>\n';
  state.tokens.push(end);
}

function makeMarkdown() {
  const md = new MarkdownIt({ html: true, typographer: true, linkify: true }).use(require('markdown-it-footnote')).use(require('./images').sizedImages);
  md.core.ruler.after('block', 'read_on', readOn);
  md.renderer.rules.heading_open = (tokens, i, options, env, self) => {
    const text = tokens[i + 1].children.filter(c => c.type === 'text' || c.type === 'code_inline').map(c => c.content).join('').replace('\u270d', '').trim();
    env.heading = `${env.docId}-${slugify(text)}`;
    tokens[i].attrSet('id', env.heading);
    if (tokens[i].tag === 'h2') env.toc.push({ id: env.heading, text });
    return self.renderToken(tokens, i, options);
  };
  // Asterisks inside an inline code span (used to hold a line's spacing) still mean emphasis: *word* becomes <em>.
  md.renderer.rules.code_inline = (tokens, i, options, env, self) => {
    const inner = md.utils.escapeHtml(tokens[i].content).replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<em>$1</em>');
    return `<code${self.renderAttrs(tokens[i])}>${inner}</code>`;
  };
  md.renderer.rules.heading_close = (tokens, i, options, env, self) =>
    ` <a class="hlink" href="#${env.heading}" title="Link to this section">¶</a>${self.renderToken(tokens, i, options)}`;
  return md;
}

// Wikilinks, embeds and {manual} marks become HTML before markdown runs. {{ROOT}} is filled in by the renderer.
function preprocess(post, resolver, byId, out, isLive) {
  const parts = post.body.split(CODE);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].split('\n').map(line => {
      const manual = line.match(MANUAL);
      if (manual) return `${manual[1]} <span class="manual" title="Hand-kept: LLM edits leave this section alone">✍</span>`;
      const context = line.replace(WIKILINK, (m, bang, name, a, text) => text || name).replace(/[*_`>#]|\[\^[^\]]+\]/g, '').replace(/^\s*(?:[-+]|\d+\.)\s+/, '').trim().slice(0, 400);
      return line.replace(WIKILINK, (m, bang, name, anchor, text) => {
        name = name.trim();
        if (bang && IMAGE.test(name)) return `<img src="{{ROOT}}media/${esc(name)}" alt="${esc(text || '')}">`;
        const target = byId.get(resolver.get(key(name)));
        if (!target || !isLive(target)) {
          out.missing.push(name);
          return `<span class="wl-missing" title="No page with this name yet">${esc(text || name)}</span>`;
        }
        out.links.push({ to: target.id, context, embed: !!bang });
        if (bang) return `\n\n<div class="transclude" data-embed="${target.id}"></div>\n\n`;
        const hash = anchor ? `#${target.id}-${slugify(anchor.slice(1))}` : sectionHash(target, resolver.sections.get(key(name)));
        return `<a class="wl" data-id="${target.id}" href="{{ROOT}}${urlOf(target)}${hash}">${esc(text || name)}</a>`;
      });
    }).join('\n');
  }
  return parts.join('');
}

function excerptOf(html) {
  const text = ((html.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '').replace(/<sup class="footnote-ref">[\s\S]*?<\/sup>/g, '')
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return clip(text, 280);
}

// Clip: cut text to about max characters, always on a word break. A word cut in two is finished,
// unless it is longer than longWord characters, in which case it is dropped. Adds an ellipsis when cut.
function clip(text, max, longWord = 15) {
  text = String(text || '').trim();
  if (text.length <= max) return text;
  let end = max;
  if (!/\s/.test(text[max]) && !/\s/.test(text[max - 1])) {
    const start = text.slice(0, max).search(/\S+$/);
    const after = text.slice(max).search(/\s/);
    const stop = after < 0 ? text.length : max + after;
    if (stop - start <= longWord) end = stop;
    else end = start;
  }
  const head = text.slice(0, end).trimEnd().replace(/[\s,;:\u2013\u2014-]+$/, '');
  return end >= text.length ? text : head + '…';
}

function buildIndex(dir, opts = {}) {
  const { data, cache } = paths(dir);
  const vault = loadVault(dir);
  // The public build leaves drafts out entirely. The preview build (opts.drafts) includes them, for editors only.
  const isLive = p => p.status === 'published' || !!opts.drafts;
  const posts = vault.posts.filter(isLive);
  const byId = new Map(vault.posts.map(p => [p.id, p]));
  const resolver = buildResolver(vault.posts);
  const namespace = sha(JSON.stringify(vault.posts.map(p => [p.id, p.type, p.slug, p.title, p.status, p.aliases])));
  fs.mkdirSync(cache, { recursive: true });
  const md = makeMarkdown();
  const stats = { pages: posts.length, rebuilt: 0, cached: 0 };

  // Stage 1: one fragment per page, cached on (source, link namespace).
  const frag = new Map();
  for (const p of posts) {
    const hash = sha(p.raw + namespace + FRAGMENT_VERSION);
    const file = path.join(cache, `${p.id}${opts.drafts ? '.preview' : ''}.json`);
    let c = opts.noCache ? null : readJson(file, null);
    if (!c || c.hash !== hash) {
      const out = { links: [], missing: [] };
      const env = { docId: p.id, toc: [] };
      // A hand-written link that starts with / means the site root, so it survives transclusion at any depth.
      const html = md.render(preprocess(p, resolver, byId, out, isLive), env).replace(/(href|src)="\/(?!\/)/g, '$1="{{ROOT}}');
      c = { hash, html, ...out, toc: env.toc, excerpt: excerptOf(html) };
      fs.writeFileSync(file, JSON.stringify(c));
      stats.rebuilt++;
    } else stats.cached++;
    frag.set(p.id, c);
  }

  // Stage 2: fill embeds one level deep from the target's own fragment.
  const EMBED = /<div class="transclude" data-embed="([^"]+)"><\/div>/g;
  const fragments = {};
  for (const p of posts) {
    fragments[p.id] = frag.get(p.id).html.replace(EMBED, (m, id) => {
      const t = byId.get(id);
      const inner = frag.get(id).html.replace(EMBED, '').replace(/<hr class="footnotes-sep">[\s\S]*$/, '')
        .replace(/<sup class="footnote-ref">[\s\S]*?<\/sup>/g, '').replace(/ id="[^"]*"/g, '').replace(/ <a class="hlink"[\s\S]*?<\/a>/g, '');
      return `<blockquote class="transcluded"><p class="transclude-src">Transcluded from <a class="wl" data-id="${id}" href="{{ROOT}}${urlOf(t)}">${esc(t.title)}</a></p>${inner}</blockquote>`;
    });
  }

  const backlinks = {};
  for (const p of posts) {
    const seen = new Set([p.id]);
    for (const l of frag.get(p.id).links) {
      if (seen.has(l.to)) continue;
      seen.add(l.to);
      (backlinks[l.to] ||= []).push({ from: p.id, context: l.context, embed: l.embed });
    }
  }

  const archives = {};
  for (const p of posts.filter(p => p.type === 'post').sort((a, b) => b.date.localeCompare(a.date))) {
    const [y, m] = p.date.split('-');
    ((archives[y] ||= {})[m] ||= []).push(p.id);
  }

  // Every former name, the permanent id and any old-site path become redirects.
  const redirects = [];
  const taken = new Set(posts.map(urlOf));
  // Paths are compared without letter case: macOS folds case, so /Order/ and /order/ must not be two files.
  const folded = new Set([...taken].map(t => t.toLowerCase()));
  const free = from => !taken.has(from) && !folded.has(from.toLowerCase());
  const claim = from => { taken.add(from); folded.add(from.toLowerCase()); };
  const redirect = (from, p, kind, hash = '') => { if (free(from)) { claim(from); redirects.push({ from, to: urlOf(p) + hash, id: p.id, kind }); } };
  for (const p of posts) {
    redirect(`id/${p.id}/`, p, 'permanent-id');
    for (const a of p.aliases) {
      const { name, section } = splitAlias(a);
      if (!slugify(name)) continue;
      // A bare number is the permanent id of a page folded into this one.
      if (/^\d+$/.test(name)) redirect(`id/${name}/`, p, 'permanent-id', sectionHash(p, section));
      else redirect(`${p.type === 'note' ? 'w' : 'e'}/${slugify(name)}/`, p, 'former-name', sectionHash(p, section));
    }
    // An old-site path is answered both as it was under the old host (/sj/...) and at the root of the new one.
    for (const w of p.wp_path) {
      // Saved addresses may be percent-encoded (%ce%bb...); hosts decode a request before finding the file, so store it decoded.
      let bare = w.replace(/^\/+|\/+$/g, '').replace(/^sj\//, '');
      try { bare = decodeURIComponent(bare); } catch { }
      if (!bare) continue;
      redirect(bare + '/', p, 'old-site');
      redirect('sj/' + bare + '/', p, 'old-site');
    }
  }
  // Old archive views, categories and feeds: plain path-to-path redirects kept beside the content.
  for (const r of readJson(path.join(paths(dir).content, 'old-redirects.json'), [])) {
    for (const from of [r.from, '/sj' + r.from]) {
      const f = from.replace(/^\/+/, '');
      if (f && free(f)) { claim(f); redirects.push({ from: f, to: r.to.replace(/^\/+/, ''), kind: 'old-view' }); }
    }
  }

  const tags = {};
  for (const p of posts) for (const tag of p.tags) (tags[tag] ||= []).push(p.id);

  const missing = {};
  for (const p of posts) for (const name of frag.get(p.id).missing) (missing[name] ||= []).push(p.id);

  const live = new Set(posts.map(p => p.id));
  const changes = (fs.existsSync(path.join(data, 'changes.jsonl')) ? fs.readFileSync(path.join(data, 'changes.jsonl'), 'utf8') : '')
    .split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(c => live.has(String(c.id))).reverse();
  // Recent changes always show at least the ten latest post updates, even before any change has been recorded.
  const seen = new Set(changes.map(c => String(c.id)));
  const backfill = posts.filter(p => p.type === 'post' && !seen.has(p.id))
    .sort((a, b) => (b.updated + b.date).localeCompare(a.updated + a.date))
    .slice(0, Math.max(0, 10 - seen.size)).map(p => ({ t: p.updated, id: p.id, kind: 'update' }));
  changes.push(...backfill);
  const visits = readJson(path.join(data, 'visits.json'), {});
  const site = { title: 'The Longest Now', tagline: 'Mulching the present to feed the future', ...readJson(path.join(dir, 'site.json'), {}) };

  const index = {
    site,
    posts: posts.map(p => {
      const f = frag.get(p.id);
      const links = [...new Set(f.links.map(l => l.to))].filter(id => id !== p.id);
      const cs = vault.comments[p.id] || [];
      const { raw, body, file, status, ...meta } = p;
      meta.draft = status !== 'published';
      return {
        ...meta, url: urlOf(p), source: `content/${file.split(path.sep).join('/')}`, excerpt: f.excerpt, toc: f.toc, links,
        backlinks: backlinks[p.id] || [],
        related: changes.filter(c => links.includes(String(c.id))).slice(0, 5),
        approved: cs.filter(c => c.status === 'approved').map(({ id, author, date, via, body, anchor }) => ({ id, author, date, via, body, anchor })),
        pending: cs.filter(c => c.status === 'pending').length,
        visits: visits[p.id] || 0,
      };
    }).sort((a, b) => b.date.localeCompare(a.date)),
    archives, tags, redirects, missing, changes: changes.slice(0, 40), updates: vault.updates,
    totals: { pages: posts.length, comments: Object.values(vault.comments).flat().filter(c => c.status === 'approved').length, visits: Object.values(visits).reduce((a, b) => a + b, 0) },
  };
  return { index, fragments, stats, vault };
}

module.exports = { splitAlias, clip, loadVault, makeMarkdown, buildResolver, buildIndex, slugify, sha, esc, key, day, parse, readJson, paths, urlOf, WIKILINK, MANUAL };
