'use strict';
// The archive: an index, then a page per year and per month, all made of the same fragments.
const { esc } = require('../core');
const yearLines = require('../years');
const { MONTHS, niceDate, count } = require('../words');

module.exports = function (site) {
  const { index, fragments, byId, years, mediaAt, fill, box, monthsOf, calendar, shell, write } = site;

  const stream = (ids, root) => ids.map(id => {
    const p = byId.get(id);
    return `<article class="post stream type-post" data-id="${p.id}">
<h2 class="stream-title"><a href="${root}${p.url}">${esc(p.title)}</a></h2>
<p class="meta">${p.author ? `by ${esc(p.author)} <span class="sep">\u00b7</span> ` : ''}${niceDate(p.date)} <span class="sep">\u00b7</span> <a href="${root}${p.url}#comments">${count(p.approved.length, 'comment')}</a></p>
${fill(fragments[p.id], root)}
</article>`;
  }).join('\n');

  write('archive/', shell('archive/', {
    title: `Archive \u00b7 ${index.site.title}`,
    head: '<h1>Archive</h1><p class="lead">Each year, and each month within it, is a single long page with its posts set down in full.</p>',
    body: calendar('../'),
  }));

  // The little nav steps through the Quiet years too (lib/years.js), though the Calendar does not mention them.
  const lines = site.data.years || {};
  const quietYears = yearLines.quiet(lines, years);
  const walk = [...years, ...quietYears].sort().reverse();
  const pagerOf = year => {
    const older = walk[walk.indexOf(year) + 1], newer = walk[walk.indexOf(year) - 1];
    return `<p class="pager"><span>${older ? `<a href="../${older}/">\u2190 ${older}</a>` : ''}</span><span>${newer ? `<a href="../${newer}/">${newer} \u2192</a>` : ''}</span></p>`;
  };
  for (const year of quietYears) {
    const { line, picture, still, alt } = lines[year], media = mediaAt('../../');
    write(`archive/${year}/`, shell(`archive/${year}/`, {
      title: `${year} \u00b7 ${index.site.title}`,
      head: `<h1>${year}</h1><p class="lead">${esc(line || '')}</p>`,
      body: `${pagerOf(year)}
<picture class="quiet-year">${still ? `<source media="(prefers-reduced-motion: reduce)" srcset="${media}${esc(still)}">` : ''}<img src="${media}${esc(picture)}" width="640" height="360" alt="${esc(alt || '')}"></picture>`,
      context: box('Archive', calendar('../../', year)),
    }));
  }

  years.forEach(year => {
    const ids = monthsOf(year).flatMap(month => index.archives[year][month]);
    const pager = pagerOf(year);
    write(`archive/${year}/`, shell(`archive/${year}/`, {
      title: `${year} \u00b7 ${index.site.title}`, ids: ids.flatMap(id => byId.get(id).links),
      head: `<h1>${year}</h1><p class="lead">${esc(yearLines.lineOf(lines, year, ids.map(id => byId.get(id))))}</p>`,
      body: pager + monthsOf(year).map(month =>
        `<p class="month"><a href="${month}/">${MONTHS[month - 1]} ${year}</a></p>\n${stream(index.archives[year][month], '../../')}`).join('\n') + pager,
      context: box('Archive', calendar('../../', year)),
    }));
    for (const month of monthsOf(year)) {
      const monthIds = index.archives[year][month];
      write(`archive/${year}/${month}/`, shell(`archive/${year}/${month}/`, {
        title: `${MONTHS[month - 1]} ${year} \u00b7 ${index.site.title}`, ids: monthIds.flatMap(id => byId.get(id).links),
        head: `<h1>${MONTHS[month - 1]} ${year}</h1><p class="lead">${count(monthIds.length, 'post')} <span class="sep">\u00b7</span> <a href="../">all of ${year}</a></p>`,
        body: stream(monthIds, '../../../'),
        context: box('Archive', calendar('../../../', year)),
      }));
    }
  });
};
