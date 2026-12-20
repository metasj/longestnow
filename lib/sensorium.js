'use strict';
// Sensorium: the workboard at /exp/, where we try out how it feels to be on the site, and its two
// first rooms, Colour (/exp/color/) and Sound (/exp/sound/). Seven lanes: colour, sound, light and
// shadow, font, line and flow, serendipity, sociality. Each lane holds experiments, marked
// live (on the site now), trying (being built) or idea (not yet begun); the live ones can be switched
// on from the board itself. A reader's choices are kept in their own browser (theme/sensorium.js);
// nothing is sent anywhere. To add or move an experiment, edit LANES below. Spec: docs/sensorium.md.
const { esc } = require('./core');
const Palettes = require('../theme/palettes');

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
];

function emit({ shell, write, index, projects = [] }) {
  const shorts = new Set(projects.map(p => p.short));
  const title = name => `${name} \u00b7 ${index.site.title}`;
  const href = (target, root) => (!target || (/^o\/[^/]+\//.test(target) && !shorts.has(target.split('/')[1])) ? '' : target.startsWith('#') ? target : root + target);
  const control = c => c.values.map((v, i) => `<button type="button" data-sx-set="${esc(c.key)}" data-sx-value="${esc(v)}" aria-pressed="false">${esc((c.labels || c.values)[i])}</button>`).join('')
    + (c.values.length < 3 && c.key !== 'cues' ? `<button type="button" data-sx-set="${esc(c.key)}" data-sx-value="" aria-pressed="false">off</button>` : '');
  const item = ([state, name, text, target], root) => {
    const ctl = target && typeof target === 'object' && target.values;
    const act = target && typeof target === 'object' && target.act;
    const label = act ? `<button type="button" class="sx-btn" data-sx-act="${act}">${esc(name)}</button>`
      : !ctl && href(target, root) ? `<a href="${href(target, root)}"${target === '#feedback' ? ' data-feedback-open' : ''}>${esc(name)}</a>` : esc(name);
    return `<li><span class="sx-state ${state}">${state}</span><span class="sx-name" title="${esc(text)}">${label}</span>${ctl ? `<span class="sx-ctl">${control(target)}</span>` : ''}</li>`;
  };
  const scripts = root => `<script src="${root}assets/exp.js" defer></script>`;

  // ---- the workboard ----
  write('exp/', shell('exp/', {
    title: title('Sensorium'),
    head: '<h1>Sensorium</h1><p class="lead">A workboard for how it feels to be here: the colour of the page, the sound in the room, where the light falls, whose hand the words are in, how the lines breathe, what you stumble on, and who else is about.</p>',
    body: `<div id="sx-board" class="sx-lanes">${LANES.map(lane => `<section class="sx-card"><h2>${lane.href ? `<a href="${href(lane.href, '../')}">${esc(lane.name)}</a>` : esc(lane.name)}</h2><p class="q">${esc(lane.q)}</p><ul>${lane.items.map(it => item(it, '../')).join('')}</ul></section>`).join('')}</div>
<p class="sx-out" id="sx-out" role="status"></p>
<p class="quiet">Whatever you choose here stays in this browser and follows you round the site; nothing is sent anywhere. <button type="button" class="sx-btn" data-sx-act="reset" title="Put every setting back as the site has it">Reset all</button> <span title="Live: on the site now. Trying: being built. Idea: not begun. Hover a name for what it is. Tell us what you would try, with the feedback note in the sidebar.">How to read the board</span></p>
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
    head: '<h1>Sound</h1><p class="lead">A room to read in. Every sound here is made as you listen, out of noise and a few pure tones; nothing is recorded or downloaded, so no two minutes are alike.</p>',
    body: `<div id="sound-board"><noscript><p>The sound needs JavaScript.</p></noscript></div>
<p class="quiet">After the generators of <a href="https://mynoise.net/">myNoise</a>, where Stéphane Pigeon splits each sound into ten bands with a slider apiece and lets them wander, and the open mixer of <a href="https://moodist.mvze.net/">Moodist</a>, with its layers, fades, sleep timer and mixes shared by address. Their recordings are theirs; these sounds are synthesised, in <code>theme/sound.js</code>. Back to the <a href="../">workboard</a>, or to <a href="../color/">Colour</a>.</p>
${scripts('../../')}`,
  }));
}

module.exports = { emit, LANES, ASSETS: ['palettes.js', 'sensorium.js', 'sensorium.css', 'sound.js', 'exp.js'] };
