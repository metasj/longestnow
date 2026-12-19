'use strict';
// Projects: the showcase at /o/, one landing page per project at /o/<short>/.
//
// Each project is a folder, content/projects/<short>/, holding index.md (a YAML header, then markdown)
// and whatever else the project needs: a paper, a poster, images, a demo as a folder of HTML.
// Everything in the folder except index.md is published as it is, at /o/<short>/<file>, so a
// project can be updated by dropping files into its folder. The header names which files play
// which part on the landing page:
//
//   title, tagline, year, status (draft keeps it off the public site), order (lower comes first)
//   thumb      the picture on the showcase (otherwise one is drawn from the project's name)
//   hero       a picture across the top of the landing page
//   paper, poster, demo   files in the folder (or outside addresses); each gets a button, and a demo
//              that is a page of this site is shown in a frame
//   links      more buttons: [{label, href}]
//   images     a gallery: [{src, caption}] or plain file names
//   related    other projects by short name, pages of the site by address (/e/..., /w/...), or
//              outside addresses: plain strings, or {href, label, note}
//   tags, paper (the background, as for pages), side, banner
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');
const { esc } = require('./core');
const patterns = require('../theme/patterns');

const md = new MarkdownIt({ html: true, linkify: true, typographer: true });
const SHORT = /^[a-z0-9][a-z0-9-]*$/;
const OUTSIDE = /^[a-z][a-z0-9+.-]*:/i;
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
const list = v => [].concat(v ?? []).filter(x => x !== null && x !== '');

const folderOf = dir => path.join(dir, 'content', 'projects');

// Read every project folder. Folders whose names are not short names (lower case, digits, hyphens) are skipped.
function load(dir, opts = {}) {
  const root = folderOf(dir);
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(e => e.isDirectory() && SHORT.test(e.name) && fs.existsSync(path.join(root, e.name, 'index.md')))
    .map(e => {
      const folder = path.join(root, e.name);
      const { data: d, content } = matter(fs.readFileSync(path.join(folder, 'index.md'), 'utf8'), {});
      return {
        short: e.name, folder, body: content,
        title: String(d.title || e.name), tagline: String(d.tagline || ''), year: d.year ? String(d.year) : '',
        status: String(d.status || 'published'), order: Number.isFinite(Number(d.order)) ? Number(d.order) : 100,
        thumb: d.thumb || '', hero: d.hero || '', paper: d.paper || '', poster: d.poster || '', demo: d.demo || '',
        links: list(d.links), images: list(d.images).map(i => (typeof i === 'string' ? { src: i } : i)),
        related: list(d.related), tags: list(d.tags).map(String),
        page: { paper: d.background || 'tide', banner: d.banner || '', side: d.side || '', layout: 'showcase' },
      };
    })
    .filter(p => p.status !== 'draft' || opts.drafts)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

// Copy each project's own files into the built site, beside its landing page.
function copyFiles(projects, out) {
  for (const p of projects) {
    fs.cpSync(p.folder, path.join(out, 'o', p.short), {
      recursive: true, filter: src => path.basename(src) !== 'index.md' && !path.basename(src).startsWith('.'),
    });
  }
}

// Render /o/ and /o/<short>/ with the site's own frame. ctx comes from render.emit.
function emit(projects, { shell, write, box, list: ul, index }) {
  const posts = index.posts;
  const byUrl = new Map(posts.map(p => [p.url.replace(/\/$/, ''), p]));
  const byShort = new Map(projects.map(p => [p.short, p]));
  const withStyle = (html, root) => html.replace('</head>', `<link rel="stylesheet" href="${root}assets/projects.css">\n</head>`);
  const href = (p, target, root) => (OUTSIDE.test(target) ? target : target.startsWith('/') ? root + target.slice(1) : `${root}o/${p.short}/${target}`);

  // A thumbnail: the project's picture, or the name set on a pattern drawn from it.
  const seedOf = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7);
  const thumbOf = (p, root) => p.thumb
    ? `<img src="${esc(href(p, p.thumb, root))}" alt="" loading="lazy">`
    : `<span class="drawn" style="background-image:url('${root}assets/project-${p.short}.svg')"><span>${esc(p.short)}</span></span>`;

  const buttons = (p, root) => [
    p.paper && ['Paper', p.paper], p.poster && ['Poster', p.poster], p.demo && ['Demo', p.demo],
    ...p.links.map(l => [l.label, l.href]),
  ].filter(Boolean).map(([label, target]) => `<a class="pbtn" href="${esc(href(p, target, root))}">${esc(label)}</a>`).join(' ');

  // Related things: another project, a page of this site, or an outside address.
  const relatedOf = (p, root) => p.related.map(r => {
    const item = typeof r === 'string' ? { href: r } : r;
    const target = String(item.href || '');
    const note = item.note ? ` <span class="ctx">${esc(item.note)}</span>` : '';
    const other = byShort.get(target);
    if (other) return `<a href="${root}o/${other.short}/">${esc(item.label || other.title)}</a>${note || (other.tagline ? ` <span class="ctx">${esc(other.tagline)}</span>` : '')}`;
    const page = byUrl.get(target.replace(/^\//, '').replace(/\/$/, ''));
    if (page) return `<a class="wl" data-id="${page.id}" href="${root}${page.url}">${esc(item.label || page.title)}</a>${note}`;
    if (OUTSIDE.test(target)) return `<a href="${esc(target)}">${esc(item.label || target.replace(/^https?:\/\//, ''))}</a>${note}`;
    return item.label ? `${esc(item.label)}${note}` : '';
  }).filter(Boolean);

  const others = (p, root) => ul(projects.filter(o => o !== p).map(o => `<a href="${root}o/${o.short}/">${esc(o.title)}</a>`), 'No others yet.');

  // ---- the showcase ----
  const card = (p, root) => `<li class="project" id="${p.short}">
<a class="thumb" href="${root}o/${p.short}/" tabindex="-1" aria-hidden="true">${thumbOf(p, root)}</a>
<div class="about">
<h2><a href="${root}o/${p.short}/">${esc(p.title)}</a>${p.status !== 'published' ? ` <span class="pstatus">${esc(p.status)}</span>` : ''}</h2>
${p.tagline ? `<p class="tagline">${esc(p.tagline)}</p>` : ''}
<p class="plinks"><a href="${root}o/${p.short}/"><code>/o/${p.short}</code></a>${p.year ? ` <span class="sep">\u00b7</span> ${esc(p.year)}` : ''}${buttons(p, root) ? ` <span class="sep">\u00b7</span> ${buttons(p, root)}` : ''}</p>
</div></li>`;

  write('o/', withStyle(shell('o/', {
    title: `Projects \u00b7 ${index.site.title}`, page: { paper: 'loam', layout: 'showcase' },
    head: '<h1>Projects</h1><p class="lead">Things made outside the blog, each with a page of its own: the idea and where it came from, the paper or poster, a demo where there is one, pictures, and what it is related to.</p>',
    body: projects.length ? `<ul class="projects">${projects.map(p => card(p, '../')).join('\n')}</ul>` : '<p class="quiet">Nothing here yet.</p>',
    context: box('Projects', ul(projects.map(p => `<a href="#${p.short}">${esc(p.title)}</a>`))),
  }), '../'));

  // ---- one landing page per project ----
  for (const p of projects) {
    const url = `o/${p.short}/`, root = '../../';
    const body = md.render(p.body).replace(/(href|src)="\/(?!\/)/g, `$1="${root}`);
    const demoHref = p.demo && href(p, p.demo, root);
    const demo = p.demo && !OUTSIDE.test(p.demo) && /\.html?$|\/$/.test(p.demo)
      ? `<section class="pdemo" id="demo"><h2>Demo</h2><iframe src="${esc(demoHref)}" title="${esc(p.title)}: demo" loading="lazy"></iframe><p class="ctx"><a href="${esc(demoHref)}">Open the demo on its own page</a></p></section>` : '';
    const poster = p.poster && IMAGE.test(p.poster)
      ? `<section class="pposter" id="poster"><h2>Poster</h2><a href="${esc(href(p, p.poster, root))}"><img src="${esc(href(p, p.poster, root))}" alt="Poster for ${esc(p.title)}"></a></section>` : '';
    const gallery = p.images.length ? `<section class="pgallery" id="images"><h2>Images</h2><div class="grid">${p.images.map(i =>
      `<figure><a href="${esc(href(p, i.src, root))}"><img src="${esc(href(p, i.src, root))}" alt="${esc(i.alt || i.caption || '')}" loading="lazy"></a>${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div></section>` : '';
    const related = relatedOf(p, root);
    write(url, withStyle(shell(url, {
      title: `${p.title} \u00b7 ${index.site.title}`, page: p.page,
      ids: related.length ? posts.filter(x => p.related.some(r => String(r.href || r).replace(/^\/|\/$/g, '') === x.url.replace(/\/$/, ''))).map(x => x.id) : [],
      head: `<p class="kicker"><a href="../">Projects</a> <span class="sep">/</span> <code>${esc(p.short)}</code></p>
<h1>${esc(p.title)}</h1>
${p.tagline ? `<p class="lead">${esc(p.tagline)}</p>` : ''}
${buttons(p, root) ? `<p class="pbuttons">${buttons(p, root)}</p>` : ''}
${p.status !== 'published' ? `<p class="notice">${esc(p.status)}</p>` : ''}`,
      body: `<article class="post project-page">
${p.hero ? `<figure class="hero"><img src="${esc(href(p, p.hero, root))}" alt=""></figure>` : ''}
${body}
${demo}${poster}${gallery}
${related.length ? `<section class="prelated" id="related"><h2>Related</h2>${ul(related)}</section>` : ''}
</article>`,
      context: box('This project', `<ul class="plain facts">${p.year ? `<li>${esc(p.year)}</li>` : ''}${p.tags.length ? `<li>${p.tags.map(esc).join(', ')}</li>` : ''}<li><a href="../../o/${p.short}/">longestnow.org/o/${esc(p.short)}</a></li></ul>`)
        + box('Other projects', others(p, root)),
    }), root));
  }

  // Drawn thumbnails, and a list for search and other tools.
  for (const p of projects) if (!p.thumb) write(`assets/project-${p.short}.svg`, patterns.make({ kind: patterns.kinds[seedOf(p.short) % patterns.kinds.length], seed: seedOf(p.short), density: 1.4, weight: 1.4 }).svg);
  write('o/projects.json', JSON.stringify(projects.map(p => ({
    short: p.short, title: p.title, tagline: p.tagline, year: p.year, status: p.status, tags: p.tags, url: `o/${p.short}/`,
  })), null, 1));
}

module.exports = { load, copyFiles, emit, folderOf };
