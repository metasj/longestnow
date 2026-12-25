'use strict';
// Doors: a markdown twin of every page, llms.txt and robots.txt (lib/doors.js).

module.exports = {
  order: 900,   // after everything else has been copied in
  copy({ dir, folder }) { require('../doors').write(dir, folder); },
};
