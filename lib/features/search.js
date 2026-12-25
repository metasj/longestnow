'use strict';
// Find: the search index, the Curator panel and the page at /find/ (lib/search.js).
const search = require('../search');

module.exports = {
  order: 50,
  nav: [{ at: 10, html: (site, root) => `<li><a class="find" href="${root}find/" data-curator-open title="Find anything on the site: press / or \u2318K on any page">Find <kbd>/</kbd></a></li>` }],
  styles: [{ at: 20, file: 'curator.css' }],
  scripts: [{ at: 40, file: 'curator.js', defer: true }],
  assets: ['curator.js', 'curator.css'],
  pages(site) {
    const { index, list, shell, write } = site;
    write('find/', shell('find/', {
    title: `Find \u00b7 ${index.site.title}`,
    head: '<h1>Find</h1><p class="lead">Anything on the site, by title, tag or a phrase from the text. Press <kbd>/</kbd> or <kbd>\u2318K</kbd> on any page to search from there.</p>',
    body: `<form class="find-form" action="https://duckduckgo.com/" method="get" data-curator-form>
<input type="hidden" name="sites" value="longestnow.org">
<label>Search for <input type="search" name="q" autocomplete="off"></label> <button type="submit">Find</button>
</form>
<p class="quiet">Without scripts this asks a web search engine, limited to this site. With them, the finder answers here, from the site\u2019s own catalogue.</p>
<h2>Places</h2>${list([['Archive', 'archive/'], ['Wiki', 'wiki/'], ['Tags', 't/'], ['Puzzles', 'puzzles/'], ['Recent changes', 'changes/']].map(([name, url]) => `<a href="../${url}">${name}</a>`))}`,
  }));
  },
  after({ result, folder, dir }) { search.write(result, folder, dir); },
};
