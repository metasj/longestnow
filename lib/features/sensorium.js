'use strict';
// The Sensorium: the workboard at /exp/, the settings boot line and the context line on every page (lib/sensorium.js).
const sensorium = require('../sensorium');

module.exports = {
  order: 20,
  boot: sensorium.BOOT,
  above: sensorium.context,
  nav: [{ at: 90, html: (site, root) => `<li><a href="${root}exp/" title="Experiments with how the site feels: colour, sound, light, type, flow, chance, company">Sensorium</a></li>` }],
  styles: [{ at: 40, file: 'sensorium.css' }],
  scripts: [{ at: 10, file: 'sensorium.js' }],
  assets: sensorium.ASSETS,
  pages(site) { sensorium.emit({ ...site, projects: site.data.projects || [] }); },
};
