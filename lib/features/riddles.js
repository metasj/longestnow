'use strict';
// Colophon riddles, written once and kept (lib/riddles.js).
const riddles = require('../riddles');

module.exports = {
  open: dir => riddles.open(dir),
  close: () => riddles.save(),
};
