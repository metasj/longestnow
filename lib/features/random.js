'use strict';
// Random: a door to any post or note (lib/random.js).
const random = require('../random');

module.exports = {
  order: 80,
  nav: [{ at: 80, html: (site, root) => `<li><a href="${root}find/" data-random title="A door at random: any post or note in the archive">Random <span class="dice">\ud83c\udfb2</span></a></li>` }],
  after({ result, folder, dir }) { random.write(result, folder, dir); },
};
