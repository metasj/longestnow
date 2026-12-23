'use strict';
// Operations: every change to the site is one of these, each a small change to files,
// each recorded in data/changes.jsonl. The command line, the service and agents all come through here.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const matter = require('gray-matter');
const { loadVault, buildResolver, slugify, sha, key, day, parse, paths, urlOf, WIKILINK, MANUAL } = require('./core');
const ledger = require('./ledger');

// Where a page lives, as the repository (and the Ledger) names it.
const sourceOf = post => `content/${post.file.split(path.sep).join('/')}`;

const today = () => new Date().toISOString().slice(0, 10);

// Obsidian resolves [[links]] by file name, so a page's file is named for its title.
const fileName = title => title.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim() + '.md';

// Headers are written back tidy: plain dates, no empty fields.
function tidy(data) {
  for (const k of Object.keys(data)) {
    if (data[k] instanceof Date) data[k] = day(data[k]);
    if (data[k] === '' || data[k] == null) delete data[k];
  }
  return data;
}

// Find one page by anything a person might call it: title, slug, former name, address or number.
function find(dir, ref) {
  const vault = loadVault(dir);
  const wanted = String(ref).replace(/^\/+|\/+$/g, '');
  const post = vault.posts.find(p => urlOf(p) === wanted + '/')
    || vault.posts.find(p => p.id === buildResolver(vault.posts).get(key(ref)));
  if (!post) throw new Error(`no page matches "${ref}"`);
  return { vault, post };
}

function writePage(dir, file, body, data) {
  const target = path.join(paths(dir).content, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, matter.stringify(body.endsWith('\n') ? body : body + '\n', tidy(data)));
}

function log(dir, entry) {
  fs.mkdirSync(paths(dir).data, { recursive: true });
  fs.appendFileSync(path.join(paths(dir).data, 'changes.jsonl'), JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n');
}

// ---- pages: create, publish, rename, edit ----

// New pages count up from 9000; imported history from 2000; anything lower is the admin's to hand out.
function nextId(posts, base = 9000) {
  const ceiling = base >= 9000 ? Infinity : 9000;
  const used = posts.map(p => Number(p.id)).filter(id => id >= base && id < ceiling);
  return String(Math.max(base - 1, ...used) + 1);
}

// Posts begin as drafts. Wiki notes are live at once, because a wiki page is never finished anyway.
function create(dir, title, { type = 'post', by = 'admin', body = '' } = {}) {
  title = String(title || '').trim();
  if (!title) throw new Error('a page needs a title');
  const { posts } = loadVault(dir);
  if (posts.some(p => key(p.title) === key(title))) throw new Error(`a page called "${title}" already exists`);
  const id = nextId(posts);
  const file = path.join(type === 'note' ? 'garden' : 'blog', fileName(title));
  const status = type === 'note' ? 'published' : 'draft';
  writePage(dir, file, body, { id: Number(id), title, date: today(), type, status, author: by });
  log(dir, { id, kind: status === 'draft' ? 'draft' : 'new', by });
  return { id, file, status };
}

function publish(dir, ref, { by = 'admin' } = {}) {
  const { post } = find(dir, ref);
  if (post.status === 'published') return post.id;
  const parsed = parse(post.raw);
  writePage(dir, post.file, parsed.content, { ...parsed.data, status: 'published', date: today(), updated: today() });
  log(dir, { id: post.id, kind: 'new', by });
  return post.id;
}

// Rename is one step: title and address change together, every former name is remembered,
// and links in other files are rewritten so they still read naturally (and resolve in Obsidian).
function rename(dir, ref, { title, slug, by = 'admin', via = 'local' } = {}) {
  const { vault, post } = find(dir, ref);
  const from = { title: post.title, slug: post.slug };
  const to = { title: title || from.title, slug: slug || (title ? slugify(title) : from.slug) };
  if (to.title === from.title && to.slug === from.slug) return { id: post.id, from, to, rewritten: 0 };

  const others = vault.posts.filter(p => p.id !== post.id);
  if (others.some(p => p.type === post.type && p.slug === to.slug)) throw new Error(`the address "${to.slug}" is already in use`);
  if (others.some(p => key(p.title) === key(to.title))) throw new Error(`a page called "${to.title}" already exists`);

  const formerNames = new Set([...post.aliases, from.title, from.slug]);
  formerNames.delete(to.title);
  formerNames.delete(to.slug);
  const parsed = parse(post.raw);
  fs.unlinkSync(path.join(paths(dir).content, post.file));
  writePage(dir, path.join(path.dirname(post.file), fileName(to.title)), parsed.content,
    { ...parsed.data, title: to.title, slug: to.slug, aliases: [...formerNames], updated: today() });

  let rewritten = 0;
  const old = new Set([key(from.title), key(from.slug)]);
  for (const other of others) {
    const text = other.raw.replace(WIKILINK, (whole, bang, name, anchor, label) => {
      if (!old.has(key(name))) return whole;
      rewritten++;
      return `${bang}[[${to.title}${anchor || ''}${label ? '|' + label : ''}]]`;
    });
    if (text !== other.raw) fs.writeFileSync(path.join(paths(dir).content, other.file), text);
  }
  ledger.record(dir, { id: post.id, title: to.title, file: sourceOf({ file: path.join(path.dirname(post.file), fileName(to.title)) }), kind: 'rename', by, via, note: `${from.title} → ${to.title}` });
  return { id: post.id, from, to, rewritten };
}

// Sections whose heading ends in {manual} are hand-kept: an LLM edit must leave them byte-for-byte alone.
function manualSections(body) {
  const lines = body.split('\n');
  const levelOf = line => (line.match(/^(#{1,6})\s/) || [])[1]?.length;
  const sections = [];
  for (let start = 0; start < lines.length; start++) {
    if (!MANUAL.test(lines[start])) continue;
    let end = start + 1;
    while (end < lines.length && !(levelOf(lines[end]) <= levelOf(lines[start]))) end++;
    sections.push({
      heading: lines[start].replace(/\s*\{manual\}\s*$/, '').replace(/^#+\s*/, ''),
      text: lines.slice(start, end).join('\n').trimEnd(),
    });
  }
  return sections;
}

function saveBody(dir, ref, body, { by, agent = false, base, note, via } = {}) {
  const { post } = find(dir, ref);
  if (base && base !== sha(post.body)) throw new Error('the page changed since you opened it; reload and try again');
  body = String(body).replace(/\r\n/g, '\n');
  if (agent) {
    if (post.llm !== 'open') throw new Error(`${post.title} is closed to LLM edits`);
    const broken = manualSections(post.body).find(section => !body.includes(section.text));
    if (broken) throw new Error(`section "${broken.heading}" is hand-kept and was changed`);
  }
  writePage(dir, post.file, body, { ...parse(post.raw).data, updated: today() });
  // Filling in a page that was just made, or working on a draft, is part of creating it: the log already says so once.
  // Edits go to the Ledger (content/ledger.jsonl), not to the recent-changes log.
  if (post.body.trim() && post.status === 'published') {
    ledger.record(dir, { id: post.id, title: post.title, file: sourceOf(post), kind: agent ? 'llm-edit' : 'edit', by, via: via || (agent ? 'agent' : 'local'), note, before: post.body, after: body });
  }
  return post.id;
}

// ---- adoption: take in a folder of markdown, and remember where each page came from ----

const markdownFiles = folder => fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
  entry.name.startsWith('.') ? []
    : entry.isDirectory() ? markdownFiles(path.join(folder, entry.name))
      : entry.name.endsWith('.md') ? [path.join(folder, entry.name)] : []);

const baseCopy = (dir, id) => path.join(paths(dir).data, 'sources', `${id}.md`);

function adopt(dir, source, { base = 9000, type = 'note', by = 'admin' } = {}) {
  const { posts } = loadVault(dir);
  const titles = new Set(posts.map(p => key(p.title)));
  const results = [];
  for (const file of markdownFiles(source).sort()) {
    const raw = fs.readFileSync(file, 'utf8');
    const { data, content } = parse(raw);
    const firstHeading = content.match(/^\s*#\s+(.+)\n/);
    const title = String(data.title || (firstHeading && firstHeading[1].trim()) || path.basename(file, '.md'));
    if (titles.has(key(title))) { results.push({ title, skipped: 'a page with this title exists' }); continue; }

    const id = data.id && !posts.some(p => p.id === String(data.id)) ? String(data.id) : nextId(posts, base);
    const body = firstHeading && !data.title ? content.replace(firstHeading[0], '') : content;
    const header = {
      ...data, id: Number(id), title, type: data.type || type,
      date: day(data.date || data.created || fs.statSync(file).mtime),
      tags: [].concat(data.tags || []).map(tag => String(tag).replace(/^#/, '')),
      source: path.relative(source, file), source_hash: sha(raw),
    };
    const target = path.join(header.type === 'note' ? 'garden' : 'blog', fileName(title));
    writePage(dir, target, body, header);
    // Keep the page exactly as adopted: the common ancestor a later three-way merge needs.
    fs.mkdirSync(path.dirname(baseCopy(dir, id)), { recursive: true });
    fs.copyFileSync(path.join(paths(dir).content, target), baseCopy(dir, id));

    posts.push({ id, title });
    titles.add(key(title));
    log(dir, { id, kind: 'adopt', by, note: header.source });
    results.push({ id, title, file: target });
  }
  return results;
}

// Has a source moved on since adoption, and has the page here? Both changed means a merge is due.
function checkSources(dir, source) {
  return loadVault(dir).posts.filter(p => parse(p.raw).data.source).map(p => {
    const { source: rel, source_hash: adopted } = parse(p.raw).data;
    const file = path.join(source, rel);
    const upstream = !fs.existsSync(file) ? 'missing' : sha(fs.readFileSync(file, 'utf8')) === adopted ? 'same' : 'changed';
    const kept = fs.existsSync(baseCopy(dir, p.id)) ? fs.readFileSync(baseCopy(dir, p.id), 'utf8') : null;
    const here = kept === null ? 'unknown' : parse(kept).content.trim() === p.body.trim() ? 'same' : 'changed';
    const state = upstream === 'missing' ? 'source gone'
      : upstream === 'same' ? 'up to date'
        : here === 'same' ? 'source changed: safe to refresh' : 'both changed: needs a three-way merge';
    return { id: p.id, title: p.title, source: rel, state };
  });
}

// ---- threads: comments and suggested edits are files; pending ones are never rendered ----

const SAFE = /^[\w-]+$/;

function itemFile(dir, kind, post, id) {
  if (!SAFE.test(post) || !SAFE.test(id)) throw new Error('bad id');
  return path.join(paths(dir).content, kind, post, `${id}.md`);
}

function addItem(dir, kind, post, { body, ...meta }) {
  const date = new Date().toISOString();
  const id = `${date.replace(/[-:]/g, '').slice(0, 15)}-${crypto.randomBytes(3).toString('hex')}`;
  const file = itemFile(dir, kind, post, id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = String(body).replace(/\r\n/g, '\n').trim() + '\n';
  fs.writeFileSync(file, matter.stringify(text, tidy({ status: 'pending', ...meta, author: String(meta.author).slice(0, 60), date })));
  return id;
}

// Change an item's status, text or other fields. Returns the item's header as it now stands.
function setItem(dir, kind, post, id, { body, ...meta }) {
  const file = itemFile(dir, kind, post, id);
  const parsed = parse(fs.readFileSync(file, 'utf8'));
  const data = { ...parsed.data, ...meta };
  if (data.date instanceof Date) data.date = data.date.toISOString();
  fs.writeFileSync(file, matter.stringify(body == null ? parsed.content : String(body).trim() + '\n', data));
  return data;
}

const removeItem = (dir, kind, post, id) => fs.unlinkSync(itemFile(dir, kind, post, id));

function applySuggestion(dir, post, id, by) {
  const suggestion = loadVault(dir).suggestions[post].find(s => s.id === id);
  saveBody(dir, post, suggestion.body, { by: suggestion.author, via: 'suggestion', note: `suggestion accepted by ${by}` });
  setItem(dir, 'suggestions', post, id, { status: 'applied' });
}

// A plain line diff: enough for a reviewer to see what a suggestion changes.
function diff(before, after) {
  const a = before.split('\n'), b = after.split('\n');
  const common = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] = a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  const lines = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
    else if (i < a.length && (j === b.length || common[i + 1][j] >= common[i][j + 1])) lines.push('- ' + a[i++]);
    else lines.push('+ ' + b[j++]);
  }
  return lines;
}

module.exports = { nextId, create, publish, rename, saveBody, manualSections, adopt, checkSources, addItem, setItem, removeItem, applySuggestion, diff, log, find, fileName };
