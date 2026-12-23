#!/usr/bin/env node
'use strict';
// The Barn: an open door for files. Whatever is kept in the barn folder beside the site
// (~/Work/longestnow/barn/ on the keeper's Mac) is carried into content/barn/ and published at /barn/:
//
//   .html, images, PDFs, anything else   served exactly as they are, at /barn/<same path>
//   .md                                  also set in the site's own frame, at /barn/<path without .md>/
//   a folder with no index.html          a listing in the site's style: name, size, date
//   _private/, dotfiles, files over 50 MB   left behind, and named in the report
//
// One script does it all. As a command it carries the folder in (a mirror: what is gone from the barn
// goes from content/barn too); the build calls load() and emit() to publish what is there.
//
//   node lib/barn.js [from-folder]       or   node bin/tln.js barn [from-folder]
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');

const MAX = 50 * 1024 * 1024;
const md = new MarkdownIt({ html: true, linkify: true, typographer: true }).use(require('markdown-it-footnote')).use(require('./images').sizedImages); // [^1] notes become marginalia
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const folderOf = dir => path.join(dir, 'content', 'barn');
const defaultSource = dir => path.join(dir, '..', 'barn');
const skipped = name => name.startsWith('.') || name === '_private' || name === 'node_modules';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const size = n => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const when = ms => { const d = new Date(ms); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

// Every file under root, as paths relative to it, with what was left behind and why.
function walk(root, rel = '', found = { files: [], left: [] }) {
  if (!fs.existsSync(path.join(root, rel))) return found;
  for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (skipped(e.name)) { found.left.push({ path: r, why: e.name === '_private' ? 'private' : 'hidden' }); continue; }
    if (e.isDirectory()) walk(root, r, found);
    else if (e.isFile()) {
      const st = fs.statSync(path.join(root, r));
      if (st.size > MAX) found.left.push({ path: r, why: `over 50 MB (${size(st.size)})` });
      else found.files.push({ path: r, size: st.size, mtime: st.mtimeMs });
    }
  }
  return found;
}

// Carry the barn folder into content/barn/, as a mirror. Unchanged files are not copied again.
function sync(dir, from = defaultSource(dir)) {
  if (!fs.existsSync(from)) throw new Error(`no barn folder at ${from}`);
  const to = folderOf(dir);
  const { files, left } = walk(from);
  const keep = new Set(files.map(f => f.path));
  let copied = 0, removed = 0;
  for (const f of files) {
    const a = path.join(from, f.path), b = path.join(to, f.path);
    const same = fs.existsSync(b) && fs.statSync(b).size === f.size && fs.readFileSync(a).equals(fs.readFileSync(b));
    if (same) continue;
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.copyFileSync(a, b);
    copied++;
  }
  for (const f of walk(to).files) if (!keep.has(f.path)) { fs.rmSync(path.join(to, f.path)); removed++; }
  return { files: files.length, copied, removed, left };
}

// What the build publishes: the files in content/barn/, and every folder that holds them.
function load(dir) {
  const root = folderOf(dir);
  const { files } = walk(root);
  return { root, files };
}

function copyFiles(barn, out) {
  for (const f of barn.files) {
    const b = path.join(out, 'barn', f.path);
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.copyFileSync(path.join(barn.root, f.path), b);
  }
}

// Pages for /barn/: markdown in the site's frame, and a listing for each folder without its own index.html.
// ctx comes from render.emit.
function emit(barn, { shell, write, index }) {
  const files = barn.files;
  const folders = new Set(['']);
  for (const f of files) { const parts = f.path.split('/'); for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join('/')); }
  const has = new Set(files.map(f => f.path));
  const title = index.site.title;

  for (const f of files.filter(f => f.path.endsWith('.md'))) {
    const page = f.path.replace(/\.md$/, '');
    if (has.has(`${page}/index.html`) || has.has(`${page}.html`)) continue;
    const url = page.endsWith('index') ? `barn/${page.slice(0, -5)}` : `barn/${page}/`;
    const { data, content } = matter(fs.readFileSync(path.join(barn.root, f.path), 'utf8'), {});
    const name = String(data.title || path.basename(page));
    write(url, shell(url, {
      title: `${name} \u00b7 ${title}`, page: { paper: data.paper || 'loam' },
      head: `<h1>${esc(name)}</h1>${data.description ? `<p class="lead">${esc(data.description)}</p>` : ''}<p class="meta"><a href="${'../'.repeat(url.split('/').filter(Boolean).length - 1)}">The Barn</a> <span class="sep">\u00b7</span> ${when(f.mtime)} <span class="sep">\u00b7</span> <a href="${page.endsWith('index') ? '' : '../'}${esc(path.basename(f.path))}" title="The file as it was dropped in">source</a></p>`,
      body: `<article class="post barn">${md.render(content)}</article>`,
    }));
  }

  for (const folder of folders) {
    const prefix = folder ? `${folder}/` : '';
    if (has.has(`${prefix}index.html`) || has.has(`${prefix}index.md`)) continue;
    const url = `barn/${prefix}`;
    const depth = url.split('/').filter(Boolean).length;
    const kids = [...folders].filter(d => d && d.startsWith(prefix) && !d.slice(prefix.length).includes('/')).map(d => `<li class="barn-dir"><a href="${esc(d.slice(prefix.length))}/">${esc(d.slice(prefix.length))}/</a></li>`);
    const here = files.filter(f => f.path.startsWith(prefix) && !f.path.slice(prefix.length).includes('/')).map(f => {
      const name = f.path.slice(prefix.length);
      return `<li><a href="${esc(name)}">${esc(name)}</a> <span class="ctx">${size(f.size)} \u00b7 ${when(f.mtime)}</span></li>`;
    });
    const crumbs = prefix.split('/').filter(Boolean);
    write(url, shell(url, {
      title: `${folder ? `${folder} \u00b7 ` : ''}The Barn \u00b7 ${title}`, page: { paper: 'loam' },
      head: folder
        ? `<h1>${esc(crumbs[crumbs.length - 1])}</h1><p class="meta"><a href="${'../'.repeat(depth - 1)}">The Barn</a>${crumbs.slice(0, -1).map((c, i) => ` / <a href="${'../'.repeat(crumbs.length - 1 - i)}">${esc(c)}</a>`).join('')}</p>`
        : '<h1>The Barn</h1><p class="lead">An open door for files: whatever is dropped in is served here as it came, without ceremony.</p>',
      body: kids.length || here.length ? `<ul class="plain barn-list">${kids.join('')}${here.join('')}</ul>` : '<p class="quiet">Nothing in the Barn yet.</p>',
    }));
  }
}

module.exports = { sync, load, copyFiles, emit, walk, folderOf, defaultSource, MAX };

if (require.main === module) {
  const dir = process.env.TLN_DIR || path.join(__dirname, '..');
  const r = sync(dir, process.argv[2] ? path.resolve(process.argv[2]) : undefined);
  console.log(`barn: ${r.files} files, ${r.copied} copied, ${r.removed} removed`);
  for (const l of r.left) console.log(`  left behind: ${l.path} (${l.why})`);
}
