'use strict';
// The Floppy: a 3.5-inch disk in the browser tab, tangerine and blue (theme/favicon.svg, .ico, apple-touch-icon.png).
const fs = require('fs');
const path = require('path');

const FILES = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'];

module.exports = {
  // At the root of the site, where browsers look unasked, so hand-made pages get it too.
  copy({ folder }) { for (const f of FILES) fs.copyFileSync(path.join(__dirname, '..', '..', 'theme', f), path.join(folder, f)); },
};
