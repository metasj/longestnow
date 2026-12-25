'use strict';
// The site as a page writer sees it: the index, the small pieces that several pages use, the frame
// (lib/frame.js) and write(). Core pages (lib/pages/) and features (lib/features/) are both handed this.
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');
const { esc, slugify } = require('./core');
const { MONTHS, niceDate, count, EVENTS } = require('./words');
const frame = require('./frame');

function makeSite({ index, fragments }, out, theme, options, features) {
  const byId = new Map(index.posts.map(p => [p.id, p]));
  const about = byId.get(String(index.site.about || ''));
  const glossary = index.posts.find(p => p.type === 'note' && p.slug === 'glossary');
  const posts = index.posts.filter(p => p.type === 'post');
  // The Front page: an ordinary note (site.json "home": its number) whose text opens the homepage, so the admin edits it like any page.
  const front = byId.get(String(index.site.home || ''));
  const notes = index.posts.filter(p => p.type === 'note' && p !== front).sort((a, b) => a.title.localeCompare(b.title));
  const years = Object.keys(index.archives).sort().reverse();
  const everyId = index.posts.map(p => p.id);
  const service = options.service || '';

  // Images may live on another host (site.json: "media": "https://..."), which keeps the repository small.
  const mediaAt = root => (index.site.media ? index.site.media.replace(/\/*$/, '/') : `${root}media/`);
  const fill = (html, root) => html.split('{{ROOT}}media/').join(mediaAt(root)).split('{{ROOT}}').join(root);

  // ---- small pieces used by several pages ----

  const link = (p, root) => `<a class="wl" data-id="${p.id}" href="${root}${p.url}">${esc(p.title)}</a>`;
  const tagLink = (tag, root) => `<a href="${root}t/${slugify(tag)}/">${esc(tag)}</a>`;
  const list = (items, empty = 'None.') => items.length
    ? `<ul class="plain">${items.map(item => `<li>${item}</li>`).join('')}</ul>`
    : `<p class="quiet">${empty}</p>`;
  const box = (title, html, id = '') => html ? `<section class="box"${id ? ` id="${id}"` : ''}><h2>${title}</h2>${html}</section>` : '';

  const changeLine = (change, root) => {
    const who = change.by ? ` by ${esc(change.by)}` : '';
    const what = change.kind === 'comment' ? `comment${who}` : `${EVENTS[change.kind] || change.kind}${who}`;
    return `${link(byId.get(String(change.id)), root)} <span class="ctx">${what}, ${niceDate(change.t)}</span>`;
  };

  // Site updates (content/updates/): what changed about the site itself, a day at a time. Links in them that
  // begin with / mean the site root. Shown among the changes, the newest first.
  const updateMarkdown = new MarkdownIt({ html: false, linkify: true, typographer: true });
  const rooted = (html, root) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${root}`);
  const updates = index.updates || [];
  const updateLine = (u, root, full) => {
    const summary = rooted(updateMarkdown.renderInline(u.summary || 'The site changed.'), root);
    const head = `<span class="kind" title="Something about the site itself changed">Site update</span> <a class="ctx" href="${root}changes/#update-${u.t}">${niceDate(u.t)}</a>: ${summary}`;
    return full && u.body
      ? `${head} <details class="update-more"><summary title="What changed, with links">more</summary>${rooted(updateMarkdown.render(u.body), root)}</details>`
      : head;
  };
  // Changes and site updates in one stream, the newest first.
  const changeStream = (n, root, full) => [...index.changes.map(c => ({ t: c.t, html: changeLine(c, root) + (full && c.note ? ` <span class="ctx">(${esc(c.note)})</span>` : '') })),
    ...updates.map(u => ({ t: u.t + 'T23:59:59Z', html: updateLine(u, root, full), cls: 'site-update', id: `update-${u.t}` }))]
    .sort((a, b) => b.t.localeCompare(a.t)).slice(0, n);
  const streamList = items => items.length
    ? `<ul class="plain changes">${items.map(item => `<li${item.cls ? ` class="${item.cls}"` : ''}${item.id ? ` id="${item.id}"` : ''}>${item.html}</li>`).join('')}</ul>`
    : '<p class="quiet">Nothing yet.</p>';

  const popups = (ids, root) => Object.fromEntries([...new Set(ids)].filter(id => byId.has(id)).map(id => {
    const p = byId.get(id);
    return [id, { title: p.title, date: p.type === 'post' ? niceDate(p.date) : 'Note', excerpt: p.excerpt, href: root + p.url }];
  }));

  const monthsOf = year => Object.keys(index.archives[year]).sort().reverse();
  const yearCount = year => monthsOf(year).reduce((n, month) => n + index.archives[year][month].length, 0);
  // The Calendar: each year with its count, and under it each month with its count, one line apiece.
  // In the side column only the year being read is open, so the list fits without scrolling; the rest open with a click.
  const calendar = (root, open = 'all') => `<div class="calendar">${years.map((year, y) => `<details class="cal-year${y % 3 === 2 ? ' band' : ''}"${open === 'all' || open === year ? ' open' : ''}>`
    + `<summary><a href="${root}archive/${year}/">${year}</a> <span class="n">${yearCount(year)}</span></summary><ul>`
    + monthsOf(year).map((month, m) => `<li${m % 3 === 2 ? ' class="band"' : ''}><a href="${root}archive/${year}/${month}/">${MONTHS[month - 1]}</a> <span class="n">${index.archives[year][month].length}</span></li>`).join('')
    + '</ul></details>').join('')}</div>`;

  // Suggestions (theme/suggest.js) read the page's markdown from the repository; only essays and wiki pages take them.
  function suggestable(p) {
    const repo = index.site.repo, src = p.source || '';
    if (!repo || !index.site.gate || service || !/^content\/(blog|garden)\/.+\.md$/.test(src)) return '';
    const raw = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(index.site.branch || 'main')}/${src.split('/').map(encodeURIComponent).join('/')}`;
    return ` data-source="${esc(src)}" data-src="${esc(raw)}"`;
  }

  const stats = `<p class="facts">${[count(index.totals.pages, 'page'), count(index.totals.comments, 'comment')].map(x => `<span class="nw">${x}</span>`).join(' <span class="sep">\u00b7</span> ')}</p><div class="tally" hidden></div>`;
  const tagNames = Object.keys(index.tags).sort((a, b) => a.localeCompare(b));
  const cloud = root => list(tagNames.map(tag => `${tagLink(tag, root)} <span class="ctx">${index.tags[tag].length}</span>`));

  function write(rel, html) {
    const file = path.join(out, rel === '' || rel.endsWith('/') ? rel + 'index.html' : rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
  }

  const site = { index, fragments, out, theme, options, features, service, byId, about, glossary, posts, front, notes, years, everyId,
    mediaAt, fill, link, tagLink, list, box, changeLine, changeStream, streamList, popups, monthsOf, calendar, stats, tagNames, cloud, write, suggestable,
    data: options.data || {} };
  site.shell = frame(site);
  return site;
}

module.exports = { makeSite };
