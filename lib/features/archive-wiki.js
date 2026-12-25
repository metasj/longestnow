'use strict';
// The basics every copy has: Archive, Wiki, Glossary, Recent changes, About, and the shared stylesheet and script.
const fs = require('fs');
const path = require('path');
const { paths } = require('../core');

module.exports = {
  order: 0,
  nav: [
    { at: 20, html: (site, root) => `<li><a href="${root}archive/">Archive</a></li>` },
    { at: 30, html: (site, root) => `<li><a href="${root}wiki/">Wiki</a></li>` },
    { at: 40, html: ({ glossary }, root) => glossary ? `<li><a href="${root}${glossary.url}" title="The words this site uses for its own parts">Glossary</a></li>` : '' },
    { at: 60, html: (site, root) => `<li><a href="${root}changes/">Recent Changes</a></li>` },
    { at: 110, html: ({ about }, root) => about ? `<li><a href="${root}${about.url}">About</a></li>` : '' },
  ],
  styles: [{ at: 10, file: 'style.css' }],
  scripts: [{ at: 30, file: 'site.js' }],
  assets: ['lnserifmono.woff2', 'ln-words.svg', 'site.js', 'almanac.js'],   // style.css is written by render.js
  copy({ dir, home, folder }) {
    const media = path.join(paths(dir).content, 'media');
    if (fs.existsSync(media)) fs.cpSync(media, path.join(folder, 'media'), { recursive: true });
    // The note to agents travels with the site, at /agents.md.
    for (const base of [dir, home]) {
      const agents = path.join(base, 'AGENTS.md');
      if (fs.existsSync(agents)) { fs.copyFileSync(agents, path.join(folder, 'agents.md')); break; }
    }
  },
  // Drafts are not part of the public site, but the Trowel's Drafts list needs their names and files (the repository is public anyway).
  after({ result, folder, drafts }) {
    if (drafts) return;
    fs.writeFileSync(path.join(folder, 'drafts.json'), JSON.stringify(result.vault.posts.filter(p => p.status !== 'published').map(p => ({ id: p.id, title: p.title, type: p.type, date: String(p.date || '').slice(0, 10), source: `content/${p.file.split(path.sep).join('/')}` }))));
  },
};
