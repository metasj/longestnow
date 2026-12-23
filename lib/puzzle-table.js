'use strict';
// The Puzzle table: /puzzles/, where the day's puzzles are laid out, ours and our friends'.
// (lib/puzzles.js is something else: the small pictures that stand before the comment form.)
//
// To lay out another puzzle, add an entry to PUZZLES, in the order they should be met:
//   short   its place on the page, /puzzles/#<short>
//   title   its name
//   text    a paragraph of markdown; links that begin with / mean the site root
//   embed   the frame its keeper gave us; its height leaves room for the tallest the puzzle gets at any width
const MarkdownIt = require('markdown-it');
const { esc } = require('./core');

const md = new MarkdownIt({ html: false, linkify: false, typographer: true });

const PUZZLES = [
  { short: 'longest-meow', title: 'The Longest Meow',
    text: 'Our friend Sidecat sets out one grid a day, the same for everyone, and lays the next at midnight UTC. The question it asks is how long a single meow can be drawn out before it has to end, which is not so far from the question [this whole place](/) is asking. Other days, a smaller board and a hexagonal one are at [its own house](https://meow.sidecat.site/); an older [cat\'s meow](/e/cowbird-the-cowcats-meow/) sleeps in the archive.',
    embed: '<iframe src="https://meow.sidecat.site/?embed=1&amp;board=big" title="The Longest Meow" width="540" height="990" style="border:0; max-width:100%" allow="clipboard-write" loading="lazy"></iframe>' },
];

const INTRO = 'The archive has lost whole Januaries to the large kind of puzzle, [romancing the notes](/e/mystery-hunt-2012-romancing-the-notes/) one year and [robbing a vault of its coins](/e/mystery-hunting-2013-pulling-off-an-epic-coin-heist/) the next. This table is for the small kind, which asks for as much attention as a cup of tea and leaves the rest of the day where it found it. Smaller ones still are hidden about the house, among them the riddles that the [Sensorium](/exp/) will set at the foot of an essay, if you ask.';

// ctx comes from render.emit. `puzzles` can be given by a test.
function emit({ shell, write, box, list, index }, puzzles = PUZZLES) {
  const url = 'puzzles/', root = '../';
  const known = new Set(index.posts.map(p => p.url));
  // Links to essays and notes that this copy of the site does not hold are left as plain words.
  const render = text => md.render(text)
    .replace(/<a href="\/([ew]\/[^"#]+)[^"]*">([\s\S]*?)<\/a>/g, (link, to, words) => (known.has(to) ? link : words))
    .replace(/href="\/(?!\/)/g, `href="${root}`);
  const section = p => `<section class="pt-puzzle" id="${p.short}"><h2>${esc(p.title)}</h2>
${render(p.text)}<div class="pt-card">${p.embed}</div></section>`;

  write(url, shell(url, {
    title: `Puzzles \u00b7 ${index.site.title}`, page: { paper: 'loam' },
    head: '<h1>Puzzles</h1><p class="lead">A table by the window, laid afresh each day.</p>',
    body: `<article class="post">${render(INTRO)}\n${puzzles.map(section).join('\n')}</article>`,
    context: puzzles.length > 1 ? box('On the table', list(puzzles.map(p => `<a href="#${p.short}">${esc(p.title)}</a>`))) : '',
  }).replace('</head>', `<link rel="stylesheet" href="${root}assets/puzzle-table.css">\n</head>`));
}

const ASSETS = ['meow.svg', 'puzzle-table.css'];

module.exports = { emit, PUZZLES, ASSETS };
