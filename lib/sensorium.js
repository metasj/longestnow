'use strict';
// Sensorium: the workboard at /exp/, where we try out how it feels to be on the site, and its two
// first rooms, Colour (/exp/color/) and Sound (/exp/sound/). Eleven lanes: colour, sound, light and
// shadow, font, line and flow, serendipity, sociality, doors, wayfinding, context, source. Each lane holds experiments, marked
// live (on the site now), trying (being built) or idea (not yet begun); the live ones can be switched
// on from the board itself. A reader's choices are kept in their own browser (theme/sensorium.js);
// nothing is sent anywhere. To add or move an experiment, edit LANES below. Spec: docs/sensorium.md.
const { esc } = require('./core');
const Palettes = require('../theme/palettes');
const MarkdownIt = require('markdown-it');

// [state, name, text, link or control]. Links are from the site root; a control is {key, values}.
const LANES = [
  { name: 'Colour', href: 'exp/color/', q: 'What if colour kept time?', items: [
    ['live', 'Almanac', 'The logo turns a degree of hue a day, sways with the hours, fills with the full moon.', 'exp/color/'],
    ['live', 'Palettes', 'Ten named trios, four of them moving, carried into the small places where colour is cheap.', 'exp/color/'],
    ['trying', 'Leaf', 'Each page its own tint, grown from its number, so that places grow familiar.', 'exp/color/'],
    ['idea', 'Project palettes', 'A palette per project in the showcase, worn by its landing page.', 'o/'],
    ['idea', 'Season papers', 'The faint backdrops warming and cooling with the Year wheel.', 'patterns/'],
  ] },
  { name: 'Sound', href: 'exp/sound/', q: 'What does reading sound like, here?', items: [
    ['live', 'Sound', 'Rain, wind, surf, a brook, a hearth, crickets, birds, far thunder, a bowl, a slow clock: all made on the spot.', 'exp/sound/'],
    ['live', 'Bed', 'Pink noise in ten bands, coloured by hand, as at myNoise.', 'exp/sound/'],
    ['live', 'Cues', 'A sparkle, a chime, a roll of thunder when a setting changes: so faint you may miss it.', { key: 'cues', values: ['on', 'off'] }],
    ['live', 'Carry', 'The mix follows you from page to page, resuming at your first touch.', 'exp/sound/'],
    ['live', 'Score', 'Each sound told as its rule: what makes it, how fast, in what key, with which voices. For those who read sound rather than hear it.', 'exp/sound/score.md'],
    ['trying', 'Snippets', 'A few seconds of each scene, recorded, for a reader who can fetch a file but not run a browser.', ''],
    ['idea', 'Palette voices', 'Tide brings surf, Ember the hearth: colour and sound choosing each other.', 'exp/color/'],
    ['idea', 'Field recordings', 'A shelf of CC0 recordings, calibrated band by band, beside the synthesised ones.', ''],
  ] },
  { name: 'Light and shadow', q: 'Where is the sun on this page?', items: [
    ['live', 'Light', 'Sunlight: pictures and quotations cast a soft shadow from where the sun stands at your hour. Lamplight: the edges of the page fall off warm and dim, as under a reading lamp.', { key: 'light', values: ['sun', 'lamp'], labels: ['Sunlight', 'Lamplight'] }],
    ['live', 'Papers', 'Three drawn backdrops, tide, loam and moss, made with the pattern maker.', 'patterns/'],
    ['idea', 'Moonlight', 'On the night of a full moon, a pale cast to the dark theme.', ''],
  ] },
  { name: 'Font', q: 'Whose hand is this written in?', items: [
    ['live', 'Faces', 'Five faces for the text, from the site\u2019s own Source Serif to a typewriter\u2019s mono.', { key: 'font', values: ['Source Serif', 'Literata', 'EB Garamond', 'Atkinson Hyperlegible', 'Plex Mono'] }],
    ['idea', 'Faces of the years', 'Old posts in a face of their own time: 2007 in Georgia, 2012 in something rounder.', 'archive/'],
    ['idea', 'Initials', 'A drop capital for long essays, rubricated in the palette\u2019s first colour.', ''],
  ] },
  { name: 'Line and flow', q: 'How long should a breath be?', items: [
    ['live', 'Measure', 'The length of a line.', { key: 'measure', values: ['narrow', 'normal', 'wide'] }],
    ['live', 'Leading', 'The air between lines.', { key: 'leading', values: ['tight', 'normal', 'airy'] }],
    ['live', 'Pretty', 'Lines balanced and long words broken, where the browser can.', { key: 'wrap', values: ['pretty'], labels: ['on'] }],
    ['live', 'Snug', 'The rule that keeps white space sparing and a page on one screen.', ''],
    ['idea', 'Tide line', 'A faint mark in the margin showing how far through a long piece you have come.', ''],
  ] },
  { name: 'Serendipity', q: 'What might you find by accident?', items: [
    ['live', 'Wander', 'A door at random: any post or note in the archive.', { act: 'wander' }],
    ['live', 'On this day', 'What was written on this day of the year, in other years.', { act: 'onthisday' }],
    ['live', 'Calendar', 'Years and months with their counts, to fall into.', 'archive/'],
    ['live', 'The web that was', 'Old sites, restored from the archive, standing again.', 'o/webthatwas/'],
    ['idea', 'A door a day', 'One old page offered in the sidebar each day, the same for everyone.', ''],
  ] },
  { name: 'Sociality', q: 'Who else is here, or was?', items: [
    ['live', 'Tally', 'How many have come by, and from how many countries.', 'changes/'],
    ['live', 'Comments', 'Talk beside every essay and note, held for a reader\u2019s eye before it shows.', ''],
    ['live', 'Feedback', 'A note to us from any page.', '#feedback'],
    ['trying', 'Who\u2019s who', 'The regulars of twenty years: commenters, people named in posts, sites we cited.', ''],
    ['trying', 'Friends\u2019 feeds', 'A reading (and listening, watching, testing) list of friends of the site, gathered into one feed.', ''],
    ['idea', 'Presence', 'A faint sign of others reading the same page right now.', ''],
  ] },
  { name: 'Doors', q: 'Which way in suits the one who is coming?', items: [
    ['live', 'llms.txt', 'A map of the site in the llmstxt.org form: what it is, how to read it, the notes and the newest posts.', 'llms.txt'],
    ['live', 'Text twins', 'Every post and note also as plain markdown: add index.md to its address. Each page names its twin in its head.', ''],
    ['live', 'Markdown first', 'Follow a link and land on the twin instead of the page.', { key: 'twins', values: ['on'] }],
    ['live', 'Prefs', 'This board again, written for a reader who sets things by address or by tool rather than by hand.', 'exp/prefs/'],
    ['live', 'Controls', 'Tools a browsing agent can call directly through WebMCP: read the page\u2019s state, set a preference, wander, play a scene.', { key: 'webmcp', values: ['on', 'off'] }],
    ['live', 'Letter at the door', 'What any agent may read, edit and propose here, and how to sign its work.', 'agents.md'],
    ['idea', 'Quick replies', 'Tiny questions with tiny answers (a date, a count, a link) at stable addresses, for readers who live in short exchanges.', ''],
    ['idea', 'Visitors\u2019 book', 'Where any visitor, of whatever make, may sign and say what it came for, held for manual review like a comment.', ''],
  ] },
  { name: 'Wayfinding', q: 'Choose what to read before reading it.', items: [
    ['live', 'Contents', 'A page with three or more sections lists them under its title, before the reading begins.', ''],
    ['live', 'Pilcrows', 'Every paragraph has its own address (#p7), and a \u00b6 to copy it when the pointer rests there: for citing a spot and coming back.', ''],
    ['idea', 'Summaries', 'A clean summary of each page at about a hundredth of its weight, with its interactive parts and its outlinks named.', ''],
    ['idea', 'First screen', 'For phones: the summary, the trail and the contents in the first screenful, the rest below.', ''],
    ['idea', 'Compass', 'One control on every page that opens the site\u2019s structure, to move by shape rather than by reading.', ''],
    ['idea', 'The long way', 'The opposite of a shortcut: one path through the archive, start to finish, for those who take pages in order.', ''],
  ] },
  { name: 'Context', q: 'What state is this page in, and who set it?', items: [
    ['live', 'Context line', 'At the top of every page, in words: its Trail (Home \u203a Archive \u203a 2011 \u203a May), when it changed, what it draws on, how it is set for you now. Read to screen readers always; shown to all who ask.', { key: 'context', values: ['show'] }],
    ['live', 'Last changed', 'Each page carries its date of last change in its head, for those skimming for what is new.', ''],
    ['live', 'Tools note', 'Pages that draw on live tools or outside data say so at the top: the Sound, for one, is made by your browser.', 'exp/sound/'],
    ['trying', 'Long descriptions', 'Fuller descriptions of every picture and panel, shown beneath it when asked for: for readers without sight of either kind.', { key: 'alt', values: ['long'] }],
  ] },
  { name: 'Source', q: 'What does the page source tell you?', items: [
    ['idea', 'Sealed answers', 'Puzzle and game answers (the Bongard Atlas\u2019s game mode, the captchas) kept only as hashes, so reading the source spoils nothing.', ''],
    ['idea', 'Source verse', 'Poems in what a browser hides: comments, indentation, the shape of whitespace, the order of attributes. A second page, visible only from inside.', ''],
    ['live', 'Colophon riddles', 'A small riddle at the foot of each post, for those who read all the way down: a word hidden in one paragraph. Its answer is sealed as a hash, so the source keeps the secret too.', { key: 'riddles', values: ['on'] }],
  ] },
];

// The Prefs page, for a reader who would rather set things by address or by tool than by hand.
const PREFS_MD = `# Prefs

This is the Sensorium again, told plainly. The site has settings for how it looks and sounds and how it
answers; a person sets them with buttons on [the workboard](/exp/), and you may set them the same way,
or by address, or by tool. They are kept in the browser that sets them (localStorage) and are sent
nowhere. Nothing here changes the words of any page.

## Setting them by address

Add \`?sense=\` to any address, with \`key:value\` pairs joined by commas. The settings are kept, and the
address is tidied. An empty value puts a setting back as the site has it.

    /exp/?sense=palette:tide,light:lamp,context:show
    /e/some-post/?sense=twins:on

| key | values | what it does |
|---|---|---|
| palette | almanac, sundial, tide, leaf, inkwell, rubric, lichen, tidepool, ember, plum | tints links, selection, focus, counts, quotation rules and the logo ([Colour](/exp/color/)) |
| light | sun, lamp | a shadow from where the sun is at your hour, or lamplight at the edges |
| font | Literata, EB Garamond, Atkinson Hyperlegible, Plex Mono | the face of the text |
| measure | narrow, wide | the length of a line |
| leading | tight, airy | the space between lines |
| wrap | pretty | balanced lines and hyphenation |
| context | show | shows the context line at the top of each page (it is always in the page, for screen readers) |
| twins | on | links to posts and notes open their markdown twins |
| alt | long | shows each picture\u2019s full description beneath it |
| riddles | on | a colophon riddle at the foot of each post: a word hidden in one paragraph |
| webmcp | off | withdraws the page\u2019s WebMCP tools |

Sound is set by its own address: \`/exp/sound/#mix=rain60,clock18\`, layer names and levels out of 100;
see [the score](/exp/sound/score.md) for what each layer is. A browser will not start sound until the
page is touched.

## Reading without the frame

- Every post and note has a markdown twin: add \`index.md\` to its address. Its head names its title,
  address, dates, tags, a summary, its sections and its count of comments.
- [llms.txt](/llms.txt) is a map of the whole; [site-index.json](/site-index.json) is the full catalogue,
  with every link and backlink.
- Each page begins with a context line: where it sits (Home \u203a Archive \u203a 2011 \u203a May), when it was
  written and last changed, what tools or data it draws on, and how it is set for the reader now.
- Every paragraph of a post or note has an address, \`#p1\`, \`#p2\` and on, for citing a spot and
  returning to it. Pages of three sections or more list them under the title.
- Every page carries \`<meta name="last-modified">\` and links its twin with
  \`<link rel="alternate" type="text/markdown">\`.

## Tools (WebMCP)

Where the browser offers WebMCP (\`document.modelContext\`), each page registers these tools, unless
\`webmcp\` is off:

- \`read_page_context\`: the context line, the contents, the twin\u2019s address. Read only.
- \`list_preferences\` and \`set_preference\` {key, value}: the table above.
- \`wander\`: the address of a post or note chosen at random.
- \`play_sound\` {scene or mix} and \`stop_sound\`: the [Sound](/exp/sound/), if the page has been touched.

## Manners

The rules for reading, quoting and tending the site are in [agents.md](/agents.md). In short: notes in
the wiki are open to careful hands, posts are not, and every change is signed and logged.
`;

// The Sound's score: each layer told as its rule, for a reader who reads sound rather than hears it.
const SCORE_MD = `# The score of the Sound

Every sound at [/exp/sound/](/exp/sound/) is made as it plays, by the browser\u2019s Web Audio, out of
looped noise (white, pink and brown, six seconds each) and a few oscillators. Nothing is recorded. Times
are in seconds; \u201cat random\u201d means a Poisson process at the rate given. There is no key and no tempo
except where a layer says so.

| layer | made of | rule |
|---|---|---|
| Rain | pink noise, high-passed at 500 Hz and low-passed at 7 kHz; drops | 28 drops a second, each a burst of white noise 12\u201350 ms long through a band-pass at 1.8\u20136.5 kHz, panned anywhere |
| Wind | brown noise through a band-pass (Q 1.1), and a low bed under 220 Hz | every 1.2\u20133 s the band\u2019s centre glides to 260\u2013950 Hz and its level to 25\u2013100% |
| Surf | brown noise low-passed, with pink noise round 900 Hz | one wave every 7\u201312 s: the level and the cut-off rise (to 1.1\u20131.7 kHz) for about two-fifths of the wave, then ebb |
| Brook | pink noise through three narrow band-passes (Q 7) | each band jumps to a new centre, 700\u20133400 Hz, nine times a second |
| Hearth | brown noise under 260 Hz; crackles | 7 crackles a second, 3\u201312 ms of high-passed noise, one in twelve a loud pop |
| Crickets | three sine voices at 4300, 4750 and 5200 Hz | each chirps three 30 ms pulses, 45 ms apart, every 0.45\u20130.8 s, left, centre and right |
| Birds | sine sweeps | a phrase every 3\u201310 s: two to five notes of 50\u2013120 ms, each rising by a tenth to a half from 2.3\u20134.2 kHz |
| Thunder | brown noise under 140 Hz | a roll every 25\u201380 s, 5\u20139 s long: swells for an eighth, rumbles three times, falls away |
| Bowl | four partials of 110 Hz (A2) at 1, 2.76, 5.4 and 8.93, each beating against a twin 0.35\u20131 Hz higher | struck every 18\u201340 s; the upper partials die first |
| Clock | two band-passed clicks, tick at 2.9 kHz, tock at 2.1 kHz, over a soft knock at 500 Hz | one beat a second: tempo 60 |
| Bed | pink noise in ten octave bands, 31 Hz to 16 kHz | each band has its own level, set by hand; Drift lets them wander by an eighth |
| Binaural | sines at 200 Hz (left) and 206 Hz (right) | a 6 Hz beat, heard only in headphones |

**Scenes** are mixes of these: Rainy study (rain 60, thunder 40, clock 18, bed 12), Night garden
(crickets 45, wind 30, bed 10), Seashore (surf 70, wind 25, birds 20), Hearth (fire 60, rain 25,
clock 12), Long Now (bowl 50, wind 35, clock 30), Deep focus (bed 50, binaural 30, brook 15).
**Drift** moves every level to between 55% and 130% of where it was set, every five seconds.
The code is [theme/sound.js](/assets/sound.js).
`;

function emit({ shell, write, index, projects = [] }) {
  const shorts = new Set(projects.map(p => p.short));
  const title = name => `${name} \u00b7 ${index.site.title}`;
  const href = (target, root) => (!target || (/^o\/[^/]+\//.test(target) && !shorts.has(target.split('/')[1])) ? '' : target.startsWith('#') ? target : root + target);
  const control = c => c.values.map((v, i) => `<button type="button" data-sx-set="${esc(c.key)}" data-sx-value="${esc(v)}" aria-pressed="false">${esc((c.labels || c.values)[i])}</button>`).join('')
    + (c.values.length < 3 && c.key !== 'cues' && !c.values.includes('off') ? `<button type="button" data-sx-set="${esc(c.key)}" data-sx-value="" aria-pressed="false">off</button>` : '');
  // A name links to its own page, else to its entry in the reader's Glossary, else carries its note in a hover.
  const glossary = index.posts.find(p => p.title === 'Glossary');
  const entries = new Map(((glossary && glossary.toc) || []).map(h => [h.text.toLowerCase(), h.id]));
  const named = ([, name, text, target, gloss], root, lane) => {
    const at = href(typeof target === 'string' ? target : '', root);
    const entry = entries.get((gloss || name).toLowerCase()) || entries.get(lane.toLowerCase());
    const to = at || (entry ? `${root}${glossary.url}#${entry}` : '');
    return to ? `<a href="${to}" title="${esc(text)}"${target === '#feedback' ? ' data-feedback-open' : ''}>${esc(name)}</a>` : `<span class="sx-def" title="${esc(text)}">${esc(name)}</span>`;
  };
  const isCtl = it => !!it[3] && typeof it[3] === 'object';
  // Snug: live things in one line, each setting on a line of its own, trials and ideas in a line apiece.
  const laneBody = (lane, root) => {
    const of = (state, ctl) => lane.items.filter(it => it[0] === state && isCtl(it) === ctl);
    const row = (label, items) => items.length ? `<p class="sx-row"><span class="sx-state ${label}">${label}</span> ${items.join(', ')}</p>` : '';
    const settings = lane.items.filter(isCtl).map(it => it[3].act
      ? `<button type="button" class="sx-btn" data-sx-act="${it[3].act}" title="${esc(it[2])}">${esc(it[1])}</button>`
      : `<p class="sx-row sx-set">${named(it, root, lane.name)} <span class="sx-ctl">${control(it[3])}</span></p>`);
    const acts = settings.filter(x => x.startsWith('<button'));
    return row('live', of('live', false).map(it => named(it, root, lane.name)))
      + (acts.length ? `<p class="sx-row">${acts.join(' ')}</p>` : '')
      + settings.filter(x => !x.startsWith('<button')).join('')
      + row('trying', [...of('trying', false), ...of('trying', true)].filter(it => !isCtl(it)).map(it => named(it, root, lane.name)))
      + row('ideas', of('idea', false).map(it => named(it, root, lane.name)));
  };
  const scripts = root => `<link rel="stylesheet" href="${root}assets/exp.css"><script src="${root}assets/exp.js" defer></script>`;

  // ---- the workboard ----
  write('exp/', shell('exp/', {
    title: title('Sensorium'),
    head: '<h1>Sensorium</h1><p class="lead">Control how you experience the Longest Now: colour, sound, light, font, serendipity, summary, a11y. <a href="#feedback" data-feedback-open>Suggestions welcome</a>.</p>',
    body: `<div id="sx-board" class="sx-lanes">${LANES.map(lane => `<section class="sx-card"><h2>${lane.href ? `<a href="${href(lane.href, '../')}">${esc(lane.name)}</a>` : esc(lane.name)}</h2><p class="q">${esc(lane.q)}</p>${laneBody(lane, '../')}</section>`).join('')}</div>
<p class="sx-out" id="sx-out" role="status"></p>
<p class="quiet">Whatever you choose here stays in this browser and follows you round the site; nothing is sent anywhere. <button type="button" class="sx-btn" data-sx-act="reset" title="Put every setting back as the site has it">Reset all</button> ${entries.has('reading the board') ? `<a href="../${glossary.url}#${entries.get('reading the board')}" title="Live: on the site now. Trying: being built. Ideas: not begun.">How to read the board</a>` : 'How to read the board'}</p>
${scripts('../')}`,
  }));

  // ---- Colour ----
  const now = Date.now();
  const swatches = (r, mode) => `<span class="sx-chips">${['--ln-1', '--ln-2', '--ln-3'].map(k => `<i style="background:${r[mode][k]}"></i>`).join('')}</span>`;
  write('exp/color/', shell('exp/color/', {
    title: title('Colour'),
    head: '<h1>Colour</h1><p class="lead">The logo has always worn three colours, a hue and the two either side of its opposite. A palette carries such a trio out into the page, to the underline of a link, the wash of selected words, the ring of focus, the counts in the Calendar, the rule beside a quotation.</p>',
    body: `<div class="sx-palettes" id="sx-palettes">${Palettes.PALETTES.map(p => { const r = Palettes.read(p.name, now); return `<button type="button" class="sx-pal" data-sx-set="palette" data-sx-value="${esc(p.name)}" aria-pressed="false" title="${esc(p.note)}"><span class="kind">${p.kind}</span><b>${esc(p.name)}</b>${swatches(r, 'light')}<span class="quiet">${esc(p.note.split(/[:.]/)[0])}</span></button>`; }).join('')}
<button type="button" class="sx-pal" data-sx-set="palette" data-sx-value="" aria-pressed="false" title="Links, selection and counts in the site\u2019s own ink and rule; the logo keeps the Almanac"><span class="kind">none</span><b>Ink only</b><span class="sx-chips"><i style="background:#111"></i><i style="background:#c9c9c2"></i><i style="background:#5f5f5a"></i></span><span class="quiet">As the site was</span></button></div>
<h2>The roles</h2>
<p>Each palette gives three colours; each small place on the page takes one of them, at the strength of ink, of a line, or of a faint wash. Choose a palette and the table shows what it does now, on this page; <a href="#" data-sx-sample>select these words</a> to see the wash, or press Tab to see the ring.</p>
<table class="sx-roles" id="sx-roles"><tbody>${Object.entries(Palettes.ROLES).map(([role, [n, strength]]) => `<tr><td><i style="background:var(${role}, var(--rule))"></i></td><td><code>${role}</code></td><td class="quiet">colour ${n}, as ${strength}</td></tr>`).join('')}</tbody></table>
<p class="quiet">Static palettes keep their hues; dynamic ones are read again every minute from what moves them: the Almanac\u2019s clock, your own hour, a tidal swell, the number of the page. All are worked in OKLCH, where equal steps look equal, through the Almanac\u2019s Gamut guard. Code: <code>theme/palettes.js</code>. Back to the <a href="../">workboard</a>, or on to <a href="../sound/">Sound</a>.</p>
${scripts('../../')}`,
  }));

  // ---- Sound ----
  write('exp/sound/', shell('exp/sound/', {
    title: title('Sound'),
    page: { tools: 'This page makes its sound with your browser\u2019s Web Audio, from noise and oscillators; nothing is fetched. The rules are written out in score.md.' },
    head: '<h1>Sound</h1><p class="lead">A room to read in. Every sound here is made as you listen, out of noise and a few pure tones; nothing is recorded or downloaded, so no two minutes are alike.</p>',
    body: `<div id="sound-board"><noscript><p>The sound needs JavaScript.</p></noscript></div>
<p class="quiet">After the generators of <a href="https://mynoise.net/">myNoise</a>, where Stéphane Pigeon splits each sound into ten bands with a slider apiece and lets them wander, and the open mixer of <a href="https://moodist.mvze.net/">Moodist</a>, with its layers, fades, sleep timer and mixes shared by address. Their recordings are theirs; these sounds are synthesised, in <code>theme/sound.js</code>. Back to the <a href="../">workboard</a>, or to <a href="../color/">Colour</a>.</p>
${scripts('../../')}`,
  }));
  // ---- Prefs: the same board, for a reader who sets things by address or by tool ----
  const md = new MarkdownIt({ html: true, linkify: true, typographer: true });
  write('exp/prefs/index.md', PREFS_MD);
  write('exp/prefs/', shell('exp/prefs/', {
    title: title('Prefs'),
    page: { tools: 'Plain text; the settings it describes are kept in the reader\u2019s browser.' },
    head: '<h1>Prefs</h1><p class="lead">The Sensorium, written for a reader who reads first and clicks seldom.</p>',
    body: `<div class="post">${md.render(PREFS_MD.replace(/^# .*\n+/, ''))}</div>\n<p class="quiet">Also as <a href="index.md">plain markdown</a>. Back to the <a href="../">workboard</a>.</p>`,
  }));
  write('exp/sound/score.md', SCORE_MD);
}

// Words for the top of a page: where it sits, when it changed, what it draws on, what the site prefers.
// The reader's own settings are added to it in the browser (theme/sensorium.js).
const SECTIONS = { archive: 'Archive', wiki: 'Wiki', w: 'Wiki', t: 'Tags', o: 'Projects', exp: 'Sensorium', changes: 'Changes', barn: 'Barn', find: 'Find', patterns: 'Patterns', trowel: 'Trowel', x: 'Exchange' };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function context(url, page = {}, root = '') {
  const crumbs = [`<a href="${root}">Home</a>`];
  const parts = url.split('/').filter(Boolean);
  if (page.type === 'post' && page.date) {
    const [y, m] = page.date.split('-');
    crumbs.push(`<a href="${root}archive/">Archive</a>`, `<a href="${root}archive/${y}/">${y}</a>`, `<a href="${root}archive/${y}/${m}/">${MONTH[m - 1]}</a>`);
  } else if (page.type === 'note') crumbs.push(`<a href="${root}wiki/">Wiki</a>`);
  else parts.slice(0, -1).forEach((part, i) => crumbs.push(`<a href="${root}${parts.slice(0, i + 1).join('/')}/">${esc(i === 0 && SECTIONS[part] || part)}</a>`));
  const here = page.title || (parts.length ? (parts.length === 1 && SECTIONS[parts[0]]) || parts[parts.length - 1].replace(/^./, c => c.toUpperCase()) : '');
  // The trail (and any note of tools) is there for every reader of the source, and shown on the page with context:show;
  // ".md · Settings" is always shown, centred: the twin where there is one, and the reader's settings in a hover.
  const trail = `<span class="sx-trail">${crumbs.join(' \u203a ')}${here ? ` \u203a ${esc(here)}` : ''}${page.tools ? ` (${esc(page.tools)})` : ''}<span class="sx-dot" aria-hidden="true">\u00b7</span></span>`;
  const twin = page.updated ? `<a class="twin-link" href="index.md" type="text/markdown" title="This page as plain markdown, last changed ${esc(page.updated)}: its twin, with the same paragraph numbers">.md</a><span class="sx-dot" aria-hidden="true">\u00b7</span>` : '';
  return `<p id="sx-context" class="sx-context">${trail}<span class="sx-bar">${twin}<span class="sx-now"></span></span></p>`;
}


// The bootstrap, inlined in every page's head: the reader's remembered settings (the Dials and the
// Sensorium), put on <html> before the first frame, so nothing is drawn once and then redrawn.
const BOOT = `(function(){try{var d=document.documentElement,l=localStorage,g=function(k){return l.getItem(k)};`
  + `var t=g('tln-theme');if(t&&t!='auto')d.setAttribute('data-theme',t);var z=g('tln-size');if(z&&z!='auto')d.setAttribute('data-size',z);`
  + `var y=g('tln-layout');if(y=='1'||y=='3')d.setAttribute('data-layout',y);var s=JSON.parse(g('tln-sense')||'{}');`
  + `['light','leading','wrap','context'].forEach(function(k){if(s[k])d.setAttribute('data-sx-'+k,s[k])});`
  + `var w={narrow:'28rem',wide:'36rem'}[s.measure];if(w)d.style.setProperty('--w-text',w);`
  + `var f={'Literata':"'Literata', Georgia, serif",'EB Garamond':"'EB Garamond', Garamond, Georgia, serif",'Atkinson Hyperlegible':"'Atkinson Hyperlegible', system-ui, sans-serif",'Plex Mono':"'IBM Plex Mono', ui-monospace, monospace"}[s.font];if(f)d.style.setProperty('--serif',f);`
  + `if(s.palette){var c=JSON.parse(g('tln-paint')||'{}'),k=t=='dark'||(t!='light'&&matchMedia('(prefers-color-scheme: dark)').matches),v=c[s.palette+(k?'/d':'/l')];`
  + `if(v){d.setAttribute('data-palette',s.palette.toLowerCase());for(var n in v)d.style.setProperty(n,v[n])}}}catch(e){}})();`;

// Colophon riddles: for each post, a word found once on the page, in one paragraph, told by its length and
// its ends. Only a hash of the answer is kept, so the page's source keeps the secret as well as its face.
const crypto = require('crypto');
const seal = (id, word) => crypto.createHash('sha256').update(`${id}:${word.toLowerCase()}`).digest('hex').slice(0, 16);
function riddle(html, id) {
  const paras = [...String(html).matchAll(/<p id="p(\d+)"[^>]*>([\s\S]*?)<\/p>/g)].map(m => [+m[1], m[2].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')]);
  const seen = new Map();
  const lower = new Set();
  for (const [n, text] of paras) for (const w of text.match(/\b[A-Za-z]{7,14}\b/g) || []) { const k = w.toLowerCase(); seen.set(k, seen.has(k) ? null : n); if (w === k) lower.add(k); }
  // ordinary words before names, then an order fixed by the page's number
  const pool = [...seen].filter(([, n]) => n).sort((a, b) => (lower.has(b[0]) - lower.has(a[0])) || seal(id, a[0]).localeCompare(seal(id, b[0])));
  if (!pool.length) return '';
  const [word, p] = pool[0];
  return ` data-riddle='${JSON.stringify({ p, n: word.length, a: word[0], z: word[word.length - 1], h: seal(id, word) })}'`;
}

module.exports = { emit, context, riddle, seal, BOOT, LANES, ASSETS: ['palettes.js', 'sensorium.js', 'sensorium.css', 'sound.js', 'exp.js', 'exp.css'] };
