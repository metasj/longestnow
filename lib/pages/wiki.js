'use strict';
// The garden's own index.
const { esc } = require('../core');
const { niceDate, count } = require('../words');

module.exports = function (site) {
  const { index, byId, service, notes, everyId, link, list, shell, write } = site;

  const mostLinked = [...index.posts].sort((a, b) => b.backlinks.length - a.backlinks.length).slice(0, 5);
  write('wiki/', shell('wiki/', {
    title: `Wiki \u00b7 ${index.site.title}`, ids: everyId,
    head: '<h1>Wiki</h1><p class="lead">The garden: pages without dates, which are never quite finished, and which anyone who has given a name may tend.</p>',
    body: `<p>${index.site.repo && !service ? '<a href="../trowel/?new">Start a new page</a>' : `<a class="service-link" href="../${service}new">Start a new page</a>`} <span class="sep">\u00b7</span> <a href="../patterns/">Make a background pattern</a></p>
<h2>Notes</h2>${list(notes.map(p => `${link(p, '../')} <span class="ctx">${count(p.backlinks.length, 'backlink')}, last tended ${niceDate(p.updated)}</span>`))}
<h2>Most linked</h2>${list(mostLinked.map(p => `${link(p, '../')} <span class="ctx">${p.backlinks.length}</span>`))}
<h2>Wanted pages</h2>${list(Object.entries(index.missing).map(([name, from]) =>
    `<span class="wl-missing">${esc(name)}</span> <span class="ctx">wanted by ${from.map(id => link(byId.get(id), '../')).join(', ')}</span>`))}
<h2>Former addresses</h2>${list(index.redirects.filter(r => r.kind === 'former-name').map(r =>
    `<a href="../${r.from}"><code>/${esc(r.from)}</code></a> <span class="ctx">now ${esc(byId.get(r.id).title)}</span>`))}`,
  }));
};
