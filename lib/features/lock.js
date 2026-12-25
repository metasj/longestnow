'use strict';
// Locks: password-sealed projects (lib/lock.js).
const path = require('path');

module.exports = {
  assets: ['lock.js'],
  usage: [`  tln lock <folder> [--short name] [--password ...]  seal a private folder as a password-locked project
       [--title ...] [--out dir --base url]          a web folder (index.html): its sealed files elsewhere, e.g. R2`],
  commands: {
    // Seal a project from a private folder behind a password, then build.
    lock({ dir, build }, flags, source) {
      if (!source) throw new Error('usage: tln lock <folder> [--short name] [--password ...]');
      const str = name => (typeof flags[name] === 'string' ? flags[name] : undefined);
      return require('../lock').lock(dir, source, { short: str('short'), password: str('password'), title: str('title'), base: str('base'), out: str('out') })
        .then(r => { console.log(`locked ${r.short} into ${path.relative(dir, r.target)}${r.files ? ` (${r.files} files, ${Math.round(r.bytes / 1e6)} MB, in ${r.sealedDir}: ${r.sealed} sealed now, ${r.unchanged} unchanged, ${r.cleared} old ones cleared)` : ''}; the password is kept in data/locks.json`); build(); });
    },
  },
};
