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

const md = new MarkdownIt({ html: true, linkify: true, typographer: true }).use(require('markdown-it-footnote')).use(require('./images').sizedImages); // [^1] notes become marginalia
const SHORT = /^[a-z0-9][a-z0-9-]*$/;
const OUTSIDE = /^[a-z][a-z0-9+.-]*:/i;
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
// A project may be served at an address of its own (`address: webthatwas/`) instead of /o/<short>/.
// A folder that holds its own index.html is listed on /o/ but keeps that page as its landing page (`exchange`).
const ADDRESS = /^\/?[a-z0-9][a-zA-Z0-9-]*(\/[a-zA-Z0-9-]+)*\/$/;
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
        title_sup: d.title_sup ? String(d.title_sup) : '',
        thumb: d.thumb || '', hero: d.hero || '', paper: d.paper || '', poster: d.poster || '', demo: d.demo || '',
        links: list(d.links), images: list(d.images).map(i => (typeof i === 'string' ? { src: i } : i)),
        related: list(d.related), tags: list(d.tags).map(String), locked: d.locked === true || d.locked === 'site' ? (d.locked === 'site' ? 'site' : true) : false,
        url: ADDRESS.test(String(d.address || '')) ? String(d.address).replace(/^\/+/, '') : `o/${e.name}/`,
        page: { paper: d.background || 'tide', banner: d.banner || '', side: d.side || '', layout: 'showcase' },
        public: d.public === true, // finished: listed for search engines and agents, and marked PUBLIC
        own: fs.existsSync(path.join(folder, 'index.html')), // a folder with its own index.html is its own landing page
      };
    })
    .filter(p => p.status !== 'draft' || opts.drafts)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

// Copy each project's own files into the built site, beside its landing page. With the Gatehouse set
// (site.json "gate"), each HTML page of its own also gets the Quill (theme/quill.js): one script tag before
// </body>, which does nothing unless the admin is signed in to the Trowel in that browser.
function copyFiles(projects, out, { gate } = {}) {
  for (const p of projects) {
    const into = path.join(out, p.url);
    fs.cpSync(p.folder, into, {
      recursive: true, filter: src => path.basename(src) !== 'index.md' && !path.basename(src).startsWith('.'),
    });
    if (gate) for (const file of htmlFiles(into)) {
      const html = fs.readFileSync(file, 'utf8');
      const at = html.lastIndexOf('</body>');
      if (html.includes('assets/quill.js')) continue;
      const depth = path.relative(out, path.dirname(file)).split(path.sep).filter(Boolean).length;
      const scope = `content/projects/${path.basename(p.folder)}/`;
      const tag = `<script src="${'../'.repeat(depth)}assets/quill.js" data-gate="${String(gate).replace(/[&"<>]/g, '')}" data-scope="${scope.replace(/[&"<>]/g, '')}" defer></script>\n`;
      fs.writeFileSync(file, at < 0 ? html + '\n' + tag : html.slice(0, at) + tag + html.slice(at));
    }
  }
}
const htmlFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? htmlFiles(path.join(dir, e.name)) : /\.html?$/i.test(e.name) ? [path.join(dir, e.name)] : []);

// Render /o/ and /o/<short>/ with the site's own frame. ctx comes from render.emit.
function emit(projects, { shell, write, box, list: ul, index }) {
  const posts = index.posts;
  const byUrl = new Map(posts.map(p => [p.url.replace(/\/$/, ''), p]));
  const byShort = new Map(projects.map(p => [p.short, p]));
  // Until projects are opened to everyone (site.json "projects": "public"), the list of them (/o/, the
  // Projects link, the Other projects box, projects.json) is kept for the admin signed in to the Trowel;
  // anyone else who asks for /o/ is sent to the front page. Each project's own page is unlisted: it opens for anyone who has
  // its address, but is left out of search, of what agents are handed, and of search engines. This hides,
  // it does not protect: the files are still at their addresses. A locked project has a password instead.
  const membersOnly = index.site.projects !== 'public';
  // A reader who may not see the list is sent home before anything is drawn (the head's bootstrap has
  // already marked a signed-in one), and nothing on the page says that there was a list.
  const away = root => `<script>if(!document.documentElement.classList.contains('signed-in'))location.replace('${root}')</script>\n<noscript><meta http-equiv="refresh" content="0; url=${root}"></noscript>`;
  const withStyle = (html, root, { open = false } = {}) => {
    let out = html.replace('</head>', `<link rel="stylesheet" href="${root}assets/projects.css">\n</head>`);
    if (membersOnly) {
      // The trail's step back to the list is the admin's, as the other ways to it are.
      const step = `<a href="${root}o/">Projects</a> \u203a `;
      out = out.replace(step, `<span data-members-only hidden>${step}</span>`);
    }
    if (membersOnly && !open) out = out.replace('</head>', `<meta name="robots" content="noindex">\n${away(root)}\n</head>`);
    return out;
  };
  const href = (p, target, root) => (OUTSIDE.test(target) ? target : target.startsWith('/') ? root + target.slice(1) : `${root}${p.url}${target}`);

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
    if (other) return `<a href="${root}${other.url}">${esc(item.label || other.title)}</a>${note || (other.tagline ? ` <span class="ctx">${esc(other.tagline)}</span>` : '')}`;
    const page = byUrl.get(target.replace(/^\//, '').replace(/\/$/, ''));
    if (page) return `<a class="wl" data-id="${page.id}" href="${root}${page.url}">${esc(item.label || page.title)}</a>${note}`;
    if (OUTSIDE.test(target)) return `<a href="${esc(target)}">${esc(item.label || target.replace(/^https?:\/\//, ''))}</a>${note}`;
    return item.label ? `${esc(item.label)}${note}` : '';
  }).filter(Boolean);

  // A finished project (`public: true`) is not unlisted: it may be indexed and is named in llms.txt, and its
  // page wears a small green PUBLIC beside Settings. The list of projects stays the admin's all the same.
  const badge = html => html.replace('<span class="sx-now"></span>', '<span class="sx-now"></span><span class="pub-badge" title="A finished project, open to everyone">public</span>');
  const forAdmin = html => (membersOnly ? `<div data-members-only hidden>${html}</div>` : html);
  const kicker = (p, root) => `<p class="kicker">${membersOnly ? '<span data-members-only hidden>' : ''}<a href="${root}o/">Projects</a> <span class="sep">/</span> ${membersOnly ? '</span>' : ''}<code>${esc(p.short)}</code></p>`;
  const others = (p, root) => ul(projects.filter(o => o !== p).map(o => `<a href="${root}${o.url}">${esc(o.title)}</a>`), 'No others yet.');

  // ---- the showcase ----
  const card = (p, root) => `<li class="project" id="${p.short}">
<a class="pthumb" href="${root}${p.url}" tabindex="-1" aria-hidden="true">${thumbOf(p, root)}</a>
<div class="about">
<h2><a href="${root}${p.url}">${esc(p.title)}</a>${p.locked ? ' <span class="pstatus">locked</span>' : p.status !== 'published' ? ` <span class="pstatus">${esc(p.status)}</span>` : ''}</h2>
${p.tagline ? `<p class="tagline">${esc(p.tagline)}</p>` : ''}
<p class="plinks"><a href="${root}${p.url}"><code>/${p.url.replace(/\/$/, '')}</code></a>${p.year ? ` <span class="sep">\u00b7</span> ${esc(p.year)}` : ''}${buttons(p, root) ? ` <span class="sep">\u00b7</span> ${buttons(p, root)}` : ''}</p>
</div></li>`;

  write('o/', withStyle(shell('o/', {
    title: `Projects \u00b7 ${index.site.title}`, page: { paper: 'loam', layout: 'showcase' },
    head: '<h1>Projects</h1><p class="lead">Art, engineering, and concepts.</p>',
    body: projects.length ? `<ul class="projects">${projects.map(p => card(p, '../')).join('\n')}</ul>` : '<p class="quiet">Nothing here yet.</p>',
    context: box('Projects', ul(projects.map(p => `<a href="#${p.short}">${esc(p.title)}</a>`))),
  }), '../'));

  // ---- one landing page per project ----
  for (const p of projects) {
    if (p.own) continue; // listed on /o/, but its own index.html is the page (copyFiles puts it in place)
    const url = p.url, root = '../'.repeat(url.split('/').filter(Boolean).length);
    // A locked project (lib/lock.js): a password box, and the sealed page opened in the browser.
    // Its password is its gate, so it is open to anyone who has it, signed in or not; never indexed.
    // A locked site whose public index.md has a body of its own (context, background, pictures) gets
    // the full project page, with the password box under its tagline.
    const sealedYet = fs.existsSync(path.join(p.folder, 'locked.json'));
    // The password box sits in the head, under the tagline: a field (its hint reads "password") and
    // Open; for a sealed site, a small Relock under the field. Open with the field empty goes in with
    // the key this device already holds (theme/lock.js).
    const lockBox = p.locked && (sealedYet ? `<div id="lock" class="lock" data-src="locked.json" data-short="${esc(p.short)}"${p.locked === 'site' ? ' data-kind="site"' : ''}>
<form><span class="lock-field"><input type="password" placeholder="password" aria-label="Password" autocomplete="current-password">${p.locked === 'site' ? '<a href="#" class="lock-again" title="Forget the key on this device">Relock</a>' : ''}</span> <button type="submit">Open</button></form>
<p class="result quiet" role="status"></p>
</div>` : `<div class="lock"><p class="quiet" title="The door opens once it is locked">Not yet sealed.</p></div>`);
    const lockScript = sealedYet ? `\n<script src="${root}assets/lock.js" defer></script>` : '';
    const noindex = html => html.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
    if (p.locked === 'site' && sealedYet) write(`${url}lock-sw.js`, fs.readFileSync(path.join(__dirname, '..', 'theme', 'lock-sw.js'), 'utf8'));
    if (p.locked && !(p.locked === 'site' && p.body.trim())) {
      write(url, noindex(withStyle(shell(url, {
        title: `${p.title} \u00b7 ${index.site.title}`, page: p.page,
        head: `${kicker(p, root)}\n<h1>${esc(p.title)}${p.title_sup ? `<sup class="title-sup">${esc(p.title_sup)}</sup>` : ''}</h1>\n${lockBox}`,
        body: `<article class="post project-page" id="unlocked" hidden></article>${lockScript}`,
      }), root, { open: true })));
      continue;
    }
    const body = md.render(p.body).replace(/(href|src)="\/(?!\/)/g, `$1="${root}`);
    const demoHref = p.demo && href(p, p.demo, root);
    const demo = p.locked ? lockScript : p.demo && !OUTSIDE.test(p.demo) && /\.html?$|\/$/.test(p.demo)
      ? `<section class="pdemo" id="demo"><h2>Demo</h2><iframe src="${esc(demoHref)}" title="${esc(p.title)}: demo" loading="lazy"></iframe><p class="ctx"><a href="${esc(demoHref)}">Open the demo on its own page</a></p></section>` : '';
    const poster = p.poster && IMAGE.test(p.poster)
      ? `<section class="pposter" id="poster"><h2>Poster</h2><a href="${esc(href(p, p.poster, root))}"><img src="${esc(href(p, p.poster, root))}" alt="Poster for ${esc(p.title)}"></a></section>` : '';
    const gallery = p.images.length ? `<section class="pgallery" id="images"><h2>Images</h2><div class="grid">${p.images.map(i =>
      `<figure><a href="${esc(href(p, i.src, root))}"><img src="${esc(href(p, i.src, root))}" alt="${esc(i.alt || i.caption || '')}" loading="lazy"></a>${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div></section>` : '';
    const related = relatedOf(p, root);
    const full = withStyle(shell(url, {
      title: `${p.title} \u00b7 ${index.site.title}`, page: p.page,
      ids: related.length ? posts.filter(x => p.related.some(r => String(r.href || r).replace(/^\/|\/$/g, '') === x.url.replace(/\/$/, ''))).map(x => x.id) : [],
      head: `${kicker(p, root)}
<h1>${esc(p.title)}${p.title_sup ? `<sup class="title-sup">${esc(p.title_sup)}</sup>` : ''}</h1>
${p.tagline ? `<p class="lead">${esc(p.tagline)}</p>` : ''}
${p.locked ? lockBox : ''}
${buttons(p, root) ? `<p class="pbuttons">${buttons(p, root)}</p>` : ''}
${p.status !== 'published' ? `<p class="notice">${esc(p.status)}</p>` : ''}`,
      body: `<article class="post project-page">
${p.hero ? `<figure class="hero"><img src="${esc(href(p, p.hero, root))}" alt=""></figure>` : ''}
${body}
${demo}${poster}${gallery}
${related.length ? `<section class="prelated" id="related"><h2>Related</h2>${ul(related)}</section>` : ''}
</article>`,
      context: box('This project', `<ul class="plain facts">${p.year ? `<li>${esc(p.year)}</li>` : ''}${p.tags.length ? `<li>${p.tags.map(esc).join(', ')}</li>` : ''}<li><a href="${root}${url}">longestnow.org/${esc(url.replace(/\/$/, ''))}</a></li></ul>`)
        + forAdmin(box('Other projects', others(p, root))),
    }), root, { open: true });
    write(url, p.public ? badge(full) : p.locked || membersOnly ? noindex(full) : full);   // unlisted until finished, or until projects are public
  }

  // Drawn thumbnails, and a list for search and other tools.
  for (const p of projects) if (!p.thumb) write(`assets/project-${p.short}.svg`, patterns.make({ kind: patterns.PAPERS[patterns.DEFAULTS[seedOf(p.short) % patterns.DEFAULTS.length]].kind, seed: seedOf(p.short), density: 1.4, weight: 1.4 }).svg);
  write('o/public.json', JSON.stringify(projects.filter(p => p.public).map(p => ({ short: p.short, title: p.title, tagline: p.tagline, url: p.url })), null, 1));
  if (!membersOnly) write('o/projects.json', JSON.stringify(projects.filter(p => !p.locked).map(p => ({
    short: p.short, title: p.title, tagline: p.tagline, year: p.year, status: p.status, tags: p.tags, url: p.url,
  })), null, 1));
}

module.exports = { load, copyFiles, emit, folderOf };
