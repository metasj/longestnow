'use strict';
// Addresses with no page of their own.

module.exports = function (site) {
  const { index, shell, write } = site;

  // ---- the page a host shows for an address it does not have (GitHub Pages serves /404.html) ----
  // It is served at whatever depth was asked for, so its links are anchored to the site root.
  write('404.html', shell('', {
    title: `Not here \u00b7 ${index.site.title}`,
    head: '<h1>Nothing at this address</h1><p class="lead">The page may have moved, or never existed.</p>',
    body: `<p>Try <a href="archive/">the archive</a>, <a href="t/">the tags</a> or <a href="wiki/">the wiki</a>. An address from the old blog at blogs.harvard.edu usually works here with the same path; if one does not, the old copy is still at <a href="https://archive.blogs.harvard.edu/sj/">archive.blogs.harvard.edu</a>.</p>
<div id="curator-suggest" data-from-path></div>`,
  }).replace('<head>', '<head>\n<base href="/">'));

  // A section's bare address has no page of its own: it goes to the front page.
  for (const bare of ['e/', 'w/']) write(bare, '<!DOCTYPE html>\n<meta charset="utf-8">\n<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0; url=../">\n<title>Redirecting</title>\n');
};
