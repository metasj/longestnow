'use strict';
// The project showcase at /o/ (lib/projects.js).
const projects = require('../projects');

module.exports = {
  order: 10,
  nav: [{ at: 50, html: ({ index }, root) => `<li data-members-only${index.site.projects === 'public' ? '' : ' hidden'}><a href="${root}o/">Projects</a></li>` }],
  assets: ['projects.css'],
  load: (dir, { drafts }) => projects.load(dir, { drafts }),
  pages(site) { projects.emit(site.data.projects || [], site); },
  copy({ folder, data, gate }) { projects.copyFiles(data.projects, folder, { gate }); },
};
