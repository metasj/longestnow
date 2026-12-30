'use strict';
// The Feed: essays and Site updates as Atom, at /feed.xml (lib/feed.js).
module.exports = {
  order: 920,
  copy({ dir, folder }) { require('../feed').write(dir, folder); },
};
