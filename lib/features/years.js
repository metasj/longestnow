'use strict';
// Year lines on the archive pages (lib/years.js).
const years = require('../years');
const { buildIndex } = require('../core');

module.exports = {
  load: dir => years.load(dir),
  usage: ['  tln years                                          give each archive year without a line one from its posts (content/years.json)'],
  commands: {
    // Write down a line for each year that has none yet, then build.
    years({ dir, build }) {
      const added = years.keep(dir, buildIndex(dir).index);
      for (const a of added) console.log(`${a.year}: ${a.line}`);
      if (!added.length) console.log('every year has its line');
      build();
    },
  },
};
