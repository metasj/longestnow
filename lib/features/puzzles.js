'use strict';
// The Puzzle table at /puzzles/ (lib/puzzle-table.js), and the comment form's sample puzzles.
const fs = require('fs');
const path = require('path');
const puzzles = require('../puzzles');
const puzzleTable = require('../puzzle-table');

module.exports = {
  order: 30,
  nav: [{ at: 70, html: (site, root) => `<li><a class="cat-flap" href="${root}puzzles/" title="Today\u2019s puzzle: the Longest Meow">Puzzles <img src="${root}assets/meow.svg" width="73" height="18" alt=""></a></li>` }],
  assets: puzzleTable.ASSETS,
  pages(site) { puzzleTable.emit(site); },
  // A handful of puzzles with their answers in the open, so the comment form can be tried where no service runs.
  copy({ folder }) {
    const rnd = puzzles.seeded(2026);
    const samples = ['odd', 'peak', 'saddle', 'cube', 'spark', 'spark', 'peak', 'cube', 'odd', 'saddle', 'word', 'word', 'word', 'word', 'word', 'word'].map(kind => puzzles.sample(rnd, kind));
    fs.writeFileSync(path.join(folder, 'assets', 'puzzles.json'), JSON.stringify(samples));
  },
};
