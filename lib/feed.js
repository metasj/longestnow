'use strict';
// The Feed: the newest essays, in full, and the Site updates, as one Atom file.
// An entry's id is the page's permanent address (/id/<n>/), so a renamed post is not read as a new one.
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');
const { baseOf, xml } = require('./xml');

const ESSAYS = 30, UPDATES = 10;
const markdown = new MarkdownIt({ html: false, linkify: true, typographer: true });
const stamp = day => `${String(day).slice(0, 10)}T12:00:00Z`;

// A reader shows the text away from the site, so every address in it is made whole.
function absolute(html, base, page) {
  return html.split('{{ROOT}}').join(`${base}/`)
    .replace(/(href|src)="([^"]*)"/g, (m, attr, to) => {
      if (/^[a-z][a-z0-9+.-]*:/i.test(to) || to.startsWith('//')) return m;
      try { return `${attr}="${new URL(to.replace(/&amp;/g, '&'), page).href.replace(/&/g, '&amp;')}"`; } catch { return m; }
    });
}

function write(dir, folder) {
  const base = baseOf(dir), indexFile = path.join(folder, 'site-index.json');
  if (!base || !fs.existsSync(indexFile)) return;
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));

  const essays = index.posts.filter(p => p.type === 'post').sort((a, b) => b.date.localeCompare(a.date)).slice(0, ESSAYS).map(p => {
    const link = `${base}/${p.url}`;
    const fragment = path.join(folder, 'fragments', `${p.id}.html`);
    const html = fs.existsSync(fragment) ? fs.readFileSync(fragment, 'utf8') : '';
    return { id: `${base}/id/${p.id}/`, link, title: p.title, published: stamp(p.date), updated: stamp(p.updated || p.date),
      summary: p.excerpt, content: absolute(html, base, link) };
  });
  const updates = (index.updates || []).slice().sort((a, b) => b.t.localeCompare(a.t)).slice(0, UPDATES).map(u => {
    const link = `${base}/changes/#update-${u.t}`;
    return { id: link, link, title: `Site update, ${u.t}`, published: stamp(u.t), updated: stamp(u.t),
      content: absolute(markdown.render(`${u.summary || ''}\n\n${u.body || ''}`), base, `${base}/`) };
  });
  const entries = [...essays, ...updates].sort((a, b) => b.published.localeCompare(a.published));
  if (!entries.length) return;
  const latest = entries.map(e => e.updated).sort().pop();

  fs.writeFileSync(path.join(folder, 'feed.xml'), `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${xml(index.site.title)}</title>
<subtitle>${xml(index.site.tagline)}</subtitle>
<id>${xml(base)}/</id>
<link href="${xml(base)}/"/>
<link rel="self" type="application/atom+xml" href="${xml(base)}/feed.xml"/>
<updated>${latest}</updated>
<author><name>SJ</name></author>
${entries.map(e => `<entry>
<title>${xml(e.title)}</title>
<id>${xml(e.id)}</id>
<link href="${xml(e.link)}"/>
<published>${e.published}</published>
<updated>${e.updated}</updated>
${e.summary ? `<summary>${xml(e.summary)}</summary>\n` : ''}<content type="html">${xml(e.content)}</content>
</entry>`).join('\n')}
</feed>
`);
  return { entries: entries.length };
}

module.exports = { write };
