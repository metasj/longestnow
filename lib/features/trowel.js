'use strict';
// The Trowel: the admin's editor on the live site.
const { esc } = require('../core');

module.exports = {
  order: 60,
  styles: [{ at: 30, file: 'trowel.css' }],
  scripts: [{ at: 60, file: 'trowel.js', defer: true }],
  assets: ['trowel.js', 'trowel.css'],
  pages(site) {
    const { index, shell, write } = site;
    const repo = index.site.repo || '';
  write('trowel/', shell('trowel/', {
    title: `Trowel \u00b7 ${index.site.title}`,
    head: '<h1>Trowel</h1><p class="lead">The admin\u2019s editor. Sign in once with a GitHub key; each save is a commit, recorded in the Ledger.</p>',
    body: repo
      ? `<div id="trowel-desk" data-repo="${esc(repo)}" data-branch="${esc(index.site.branch || 'main')}"><noscript><p>The Trowel needs JavaScript.</p></noscript></div>`
      : '<p class="quiet">The Trowel needs the site\u2019s repository: set "repo" in site.json, such as "owner/name".</p>',
  }));
  },
};
