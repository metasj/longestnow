'use strict';
// Tags: an index, and a page for each.
const { esc, slugify } = require('../core');
const { niceDate, count } = require('../words');

module.exports = function (site) {
  const { index, byId, link, list, box, tagNames, cloud, shell, write } = site;

  write('t/', shell('t/', {
    title: `Tags \u00b7 ${index.site.title}`,
    head: '<h1>Tags</h1><p class="lead">Every tag in use, each with a page listing what carries it.</p>',
    body: `<div class="tag-columns">${cloud('../')}</div>`,
  }));
  for (const tag of tagNames) {
    const tagged = index.tags[tag].map(id => byId.get(id));
    const datedLine = p => `${link(p, '../../')} <span class="ctx">${niceDate(p.date)}</span>`;
    write(`t/${slugify(tag)}/`, shell(`t/${slugify(tag)}/`, {
      title: `${tag} \u00b7 ${index.site.title}`, ids: index.tags[tag],
      head: `<h1>${esc(tag)}</h1><p class="lead">${count(tagged.length, 'page')} carrying this tag</p>`,
      body: `<h2>Posts</h2>${list(tagged.filter(p => p.type === 'post').map(datedLine))}<h2>Notes</h2>${list(tagged.filter(p => p.type === 'note').map(p => link(p, '../../')))}`,
      context: box('All tags', cloud('../../')),
    }));
  }
};
