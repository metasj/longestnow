'use strict';
// Recent changes.

module.exports = function (site) {
  const { index, link, list, box, changeStream, streamList, stats, shell, write } = site;

  const visited = [...index.posts].filter(p => p.visits).sort((a, b) => b.visits - a.visits).slice(0, 5);
  write('changes/', shell('changes/', {
    title: `Recent changes \u00b7 ${index.site.title}`,
    head: '<h1>Recent changes</h1><p class="lead">Whatever has lately been written, renamed, imported, tended or said, the newest first; and, once a day when there was any, a <span class="kind">site update</span> on what changed about the site itself.' + (index.site.url ? ' Follow along by <a href="../feed.xml">feed</a>.' : '') + '</p>',
    body: streamList(changeStream(400, '../', true)),
    context: box('The site', stats) + box('Most visited', list(visited.map(p => `${link(p, '../')} <span class="ctx">${p.visits}</span>`), 'No visits counted yet.')),
  }));
};
