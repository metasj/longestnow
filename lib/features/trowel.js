'use strict';
// The Gatehouse: the moderators' desk on the live site. (/trowel/ was its first address and still leads here.)
const { esc } = require('../core');

module.exports = {
  order: 60,
  styles: [{ at: 30, file: 'trowel.css' }],
  scripts: [{ at: 60, file: 'trowel.js', defer: true }],
  assets: ['trowel.js', 'trowel.css'],
  pages(site) {
    const { index, shell, write } = site;
    const repo = index.site.repo || '';
  write('gatehouse/', shell('gatehouse/', {
    title: `Gatehouse \u00b7 ${index.site.title}`,
    head: '<h1>Gatehouse</h1><p class="lead">Where moderators sign in. Each save is a commit, recorded in the Ledger, and can be undone.</p>',
    body: repo
      ? `<div id="trowel-desk" data-repo="${esc(repo)}" data-branch="${esc(index.site.branch || 'main')}"><noscript><p>The Gatehouse needs JavaScript.</p></noscript></div>`
      : '<p class="quiet">The Gatehouse needs the site\u2019s repository: set "repo" in site.json, such as "owner/name".</p>',
  }));
  write('trowel/', `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Gatehouse</title><script>location.replace('../gatehouse/' + location.search + location.hash)</script><meta http-equiv="refresh" content="1; url=../gatehouse/"><p><a href="../gatehouse/">The Gatehouse</a></p>\n`);
  },
};
