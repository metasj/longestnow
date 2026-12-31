'use strict';
// The Sitemap: found by walking the built site, so a new kind of page is listed without being named here.
// Left out: redirects, anything marked noindex, the site's own tools, and under /o/ all but the finished
// (public: true) projects, since restored and hand-made pages there may carry no mark of their own.
const fs = require('fs');
const path = require('path');
const { readJson } = require('./core');
const { baseOf, xml } = require('./xml');

const TOOLS = /^(assets|fragments|find|trowel|gatehouse|drafts)\//;

function write(dir, folder) {
  const base = baseOf(dir);
  if (!base) return;
  const open = readJson(path.join(folder, 'o', 'public.json'), []).map(p => p.url);
  const pages = [];
  (function walk(rel) {
    for (const e of fs.readdirSync(path.join(folder, rel), { withFileTypes: true })) {
      if (e.isDirectory()) { walk(`${rel}${e.name}/`); continue; }
      if (e.name !== 'index.html' || TOOLS.test(rel)) continue;
      if (rel.startsWith('o/') && !open.some(url => rel.startsWith(url))) continue;
      const html = fs.readFileSync(path.join(folder, rel, e.name), 'utf8');
      if (/http-equiv="refresh"|<meta name="robots" content="noindex/i.test(html)) continue;
      const changed = /<meta name="last-modified" content="(\d{4}-\d\d-\d\d)/.exec(html);
      pages.push({ loc: `${base}/${encodeURI(rel)}`, changed: changed && changed[1] });
    }
  })('');
  pages.sort((a, b) => a.loc.localeCompare(b.loc));
  fs.writeFileSync(path.join(folder, 'sitemap.xml'), `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `<url><loc>${xml(p.loc)}</loc>${p.changed ? `<lastmod>${p.changed}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
  return { pages: pages.length };
}

module.exports = { write };
