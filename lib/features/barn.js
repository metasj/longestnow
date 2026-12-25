'use strict';
// The Barn: files dropped in, served at /barn/ as they came (lib/barn.js).
const path = require('path');
const barn = require('../barn');

module.exports = {
  order: 40,
  load: dir => barn.load(dir),
  pages(site) { barn.emit(site.data.barn || { root: '', files: [] }, site); },
  copy({ folder, data }) { barn.copyFiles(data.barn, folder); },
  usage: ['  tln barn [folder]                                  carry the barn folder (default ../barn) into content/barn, then build'],
  commands: {
    // Mirror the keeper's barn folder into content/barn/, then build.
    barn({ dir, build }, flags, from) {
      const r = barn.sync(dir, from ? path.resolve(from) : undefined);
      console.log(`barn: ${r.files} files, ${r.copied} copied, ${r.removed} removed`);
      for (const l of r.left) console.log(`  left behind: ${l.path} (${l.why})`);
      build();
    },
  },
};
