'use strict';
// Native flavour: wraps the core's fragments in templates.
//
// It reads only the index and the fragments, so another renderer can replace this file.
// Every page has the same parts (sidebar, head, body, context, talk); the stylesheet decides
// where they sit. Machinery such as page numbers and points is kept off the page.
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');
const { esc, slugify, clip, splitAlias } = require('./core');
const anchors = require('./anchors');
const patterns = require('../theme/patterns');
const projects = require('./projects');
const sensorium = require('./sensorium');
const puzzleTable = require('./puzzle-table');
const barn = require('./barn');
const yearLines = require('./years');
const Almanac = require('../theme/almanac');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// A paper is a background colour (in the stylesheet) with a faint pattern (drawn at build time).
// A page may name any of them; otherwise its number picks one of the site's defaults, so that neighbours differ but nothing is random.
const PAPERS = Object.keys(patterns.PAPERS), DEFAULTS = patterns.DEFAULTS;
const paperOf = page => (PAPERS.includes(page.paper) ? page.paper : page.id ? DEFAULTS[Number(page.id) % DEFAULTS.length] : '');

// What the change log calls each kind of event, in the words a reader would use.
const EVENTS = {
  new: 'published', draft: 'drafted', edit: 'edited', 'llm-edit': 'tended by an LLM', rename: 'renamed', update: 'updated', adopt: 'imported',
  comment: 'comment', 'comment-edit': 'comment corrected', 'comment-delete': 'comment removed',
};

const niceDate = iso => {
  const [year, month, dayOfMonth] = iso.slice(0, 10).split('-');
  return `${Number(dayOfMonth)} ${MONTHS[month - 1]} ${year}`;
};
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const rootOf = url => '../'.repeat(url.split('/').filter(Boolean).length);
const commentMarkdown = new MarkdownIt({ html: false, linkify: true, typographer: true });

// options.service: where the service lives relative to the site root ('' normally, '../' for the drafts preview).
function emit({ index, fragments }, out, theme, options = {}) {
  const byId = new Map(index.posts.map(p => [p.id, p]));
  const about = byId.get(String(index.site.about || ''));
  const glossary = index.posts.find(p => p.type === 'note' && p.slug === 'glossary');
  const posts = index.posts.filter(p => p.type === 'post');
  // The Front page: an ordinary note (site.json "home": its number) whose text opens the homepage, so the admin edits it like any page.
  const front = byId.get(String(index.site.home || ''));
  const notes = index.posts.filter(p => p.type === 'note' && p !== front).sort((a, b) => a.title.localeCompare(b.title));
  const years = Object.keys(index.archives).sort().reverse();
  const everyId = index.posts.map(p => p.id);
  const service = options.service || '';

  // Images may live on another host (site.json: "media": "https://..."), which keeps the repository small.
  const mediaAt = root => (index.site.media ? index.site.media.replace(/\/*$/, '/') : `${root}media/`);
  const fill = (html, root) => html.split('{{ROOT}}media/').join(mediaAt(root)).split('{{ROOT}}').join(root);

  // ---- small pieces used by several pages ----

  const link = (p, root) => `<a class="wl" data-id="${p.id}" href="${root}${p.url}">${esc(p.title)}</a>`;
  const tagLink = (tag, root) => `<a href="${root}t/${slugify(tag)}/">${esc(tag)}</a>`;
  const list = (items, empty = 'None.') => items.length
    ? `<ul class="plain">${items.map(item => `<li>${item}</li>`).join('')}</ul>`
    : `<p class="quiet">${empty}</p>`;
  const box = (title, html, id = '') => html ? `<section class="box"${id ? ` id="${id}"` : ''}><h2>${title}</h2>${html}</section>` : '';

  const changeLine = (change, root) => {
    const who = change.by ? ` by ${esc(change.by)}` : '';
    const what = change.kind === 'comment' ? `comment${who}` : `${EVENTS[change.kind] || change.kind}${who}`;
    return `${link(byId.get(String(change.id)), root)} <span class="ctx">${what}, ${niceDate(change.t)}</span>`;
  };

  // Site updates (content/updates/): what changed about the site itself, a day at a time. Links in them that
  // begin with / mean the site root. Shown among the changes, the newest first.
  const updateMarkdown = new MarkdownIt({ html: false, linkify: true, typographer: true });
  const rooted = (html, root) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${root}`);
  const updates = index.updates || [];
  const updateLine = (u, root, full) => {
    const summary = rooted(updateMarkdown.renderInline(u.summary || 'The site changed.'), root);
    const head = `<span class="kind" title="Something about the site itself changed">Site update</span> <a class="ctx" href="${root}changes/#update-${u.t}">${niceDate(u.t)}</a>: ${summary}`;
    return full && u.body
      ? `${head} <details class="update-more"><summary title="What changed, with links">more</summary>${rooted(updateMarkdown.render(u.body), root)}</details>`
      : head;
  };
  // Changes and site updates in one stream, the newest first.
  const changeStream = (n, root, full) => [...index.changes.map(c => ({ t: c.t, html: changeLine(c, root) + (full && c.note ? ` <span class="ctx">(${esc(c.note)})</span>` : '') })),
    ...updates.map(u => ({ t: u.t + 'T23:59:59Z', html: updateLine(u, root, full), cls: 'site-update', id: `update-${u.t}` }))]
    .sort((a, b) => b.t.localeCompare(a.t)).slice(0, n);
  const streamList = items => items.length
    ? `<ul class="plain changes">${items.map(item => `<li${item.cls ? ` class="${item.cls}"` : ''}${item.id ? ` id="${item.id}"` : ''}>${item.html}</li>`).join('')}</ul>`
    : '<p class="quiet">Nothing yet.</p>';

  const popups = (ids, root) => Object.fromEntries([...new Set(ids)].filter(id => byId.has(id)).map(id => {
    const p = byId.get(id);
    return [id, { title: p.title, date: p.type === 'post' ? niceDate(p.date) : 'Note', excerpt: p.excerpt, href: root + p.url }];
  }));

  const monthsOf = year => Object.keys(index.archives[year]).sort().reverse();
  const yearCount = year => monthsOf(year).reduce((n, month) => n + index.archives[year][month].length, 0);
  // The Calendar: each year with its count, and under it each month with its count, one line apiece.
  // In the side column only the year being read is open, so the list fits without scrolling; the rest open with a click.
  const calendar = (root, open = 'all') => `<div class="calendar">${years.map((year, y) => `<details class="cal-year${y % 3 === 2 ? ' band' : ''}"${open === 'all' || open === year ? ' open' : ''}>`
    + `<summary><a href="${root}archive/${year}/">${year}</a> <span class="n">${yearCount(year)}</span></summary><ul>`
    + monthsOf(year).map((month, m) => `<li${m % 3 === 2 ? ' class="band"' : ''}><a href="${root}archive/${year}/${month}/">${MONTHS[month - 1]}</a> <span class="n">${index.archives[year][month].length}</span></li>`).join('')
    + '</ul></details>').join('')}</div>`;

  // ---- the frame every page shares ----

  function shell(url, { title, head, body, context = '', talk = '', ids = [], page = {} }) {
    const root = rootOf(url);
    const paper = paperOf(page);
    const banner = page.banner ? `${mediaAt(root)}${esc(page.banner)}` : paper ? `${root}assets/paper-${paper}.svg` : '';
    const backdrop = (banner ? `<div class="bg-banner" style="background-image:url('${banner}')"></div>` : '')
      + (page.side ? `<div class="bg-side" style="background-image:url('${mediaAt(root)}${esc(page.side)}')"></div>` : '');
    return `<!DOCTYPE html>
<html lang="en"${page.layout ? ` data-page-layout="${esc(page.layout)}"` : ''}${service ? ` data-service="${service}"` : ''}${index.site.tally ? ` data-tally="${esc(index.site.tally)}"` : ''}${index.site.gate && !service ? ` data-gate="${esc(index.site.gate)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<script>${sensorium.BOOT}</script>
${page.id && page.updated ? `<meta name="last-modified" content="${page.updated}">
<link rel="alternate" type="text/markdown" href="index.md" title="This page as plain markdown">
` : ''}<link rel="index" type="text/plain" href="${root}llms.txt" title="A map of the site for language models">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=IBM+Plex+Mono&display=optional" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/style.css">
<link rel="stylesheet" href="${root}assets/curator.css">
<link rel="stylesheet" href="${root}assets/trowel.css">
<link rel="stylesheet" href="${root}assets/sensorium.css">
<style id="almanac">:root{${Almanac.cssVars(Almanac.almanac())}}</style>
<script src="${root}assets/almanac.js"></script>
</head>
<body class="${paper ? `paper-${paper}` : ''}">
<div id="bg">${backdrop}</div>
<div id="page">
<nav id="sidebar" aria-label="Site">
<a class="logo" href="${root}" title="${esc(index.site.title)}: home"><span class="monogram">LN</span><span class="site-title" role="img" aria-label="${esc(index.site.title)}"></span></a>
<ul>
<li><a class="find" href="${root}find/" data-curator-open title="Find anything on the site: press / or \u2318K on any page">Find <kbd>/</kbd></a></li>
<li><a href="${root}archive/">Archive</a></li>
<li><a href="${root}wiki/">Wiki</a></li>
${glossary ? `<li><a href="${root}${glossary.url}" title="The words this site uses for its own parts">Glossary</a></li>` : ''}
<li data-members-only${index.site.projects === 'public' ? '' : ' hidden'}><a href="${root}o/">Projects</a></li>
<li><a href="${root}changes/">Recent Changes</a></li>
<li><a class="cat-flap" href="${root}puzzles/" title="Today\u2019s puzzle: the Longest Meow">Puzzles <img src="${root}assets/meow.svg" width="73" height="18" alt=""></a></li>
<li><a href="${root}find/" data-random title="A door at random: any post or note in the archive">Random <span class="dice">\ud83c\udfb2</span></a></li>
<li><a href="${root}exp/" title="Experiments with how the site feels: colour, sound, light, type, flow, chance, company">Sensorium</a></li>
<li><a href="${root}elements/" title="The site\u2019s raw materials: its patterns and its tags">Elements</a></li>
${about ? `<li><a href="${root}${about.url}">About</a></li>` : ''}
</ul>
<div id="account" class="box"></div>
<div class="controls dials" role="group" aria-label="Dials">
<button id="theme-toggle" class="dial" type="button" data-value="auto" title="Theme: auto, light or dark">Theme</button><button id="layout-toggle" class="dial" type="button" data-value="auto" title="Columns: how the page is arranged">Columns</button><button id="size-toggle" class="dial" type="button" data-value="normal" title="Text: its size, two points either way">Text</button>
</div>
<p class="proto"><a id="feedback-open" href="#feedback" title="Tell us what you think, without leaving the page"><span class="sc">Feedback</span> welcome!</a></p>
</nav>
<main id="main">
<header class="head">${sensorium.context(url, page, root)}${page.draft ? '<p class="notice">A draft. Anyone signed in can read it, and it is not yet part of the public site.</p>' : ''}${head}</header>
<div class="body">
${body}
</div>
<aside class="context">${context}</aside>
${talk}
</main>
</div>
<div id="popup" hidden></div>
<script type="application/json" id="popup-data">${JSON.stringify(popups(ids, root)).replace(/</g, '\\u003c')}</script>
<script src="${root}assets/sensorium.js"></script>
<script src="${root}assets/nym.js"></script>
<script src="${root}assets/site.js"></script>
<script src="${root}assets/curator.js" defer></script>
<script src="${root}assets/pagekit.js" defer></script>
<script src="${root}assets/trowel.js" defer></script>
<script src="${root}assets/tally.js" defer></script>
<script src="${root}assets/feedback.js" defer></script>
<script src="${root}assets/suggest.js" defer></script>
<script src="${root}assets/quill.js" defer></script>
</body>
</html>
`;
  }

  function write(rel, html) {
    const file = path.join(out, rel === '' || rel.endsWith('/') ? rel + 'index.html' : rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
  }

  // ---- one page or note ----

  // Pilcrows: every paragraph of a page gets its own address, #p1, #p2 and on, for citing a spot.
  const pilcrows = html => { let n = 0; return html.replace(/<p>/g, () => `<p id="p${++n}">`); };

  function headOf(p, root) {
    const [year, month] = p.date.split('-');
    const dates = p.type === 'post'
      ? `<a href="${root}archive/${year}/${month}/" title="Everything from this month">${niceDate(p.date)}</a>${p.updated > p.date ? `\u2013${niceDate(p.updated)}` : ''}`
      : `${niceDate(p.date)}\u2013${niceDate(p.updated)}`;
    return `<h1>${esc(p.title)}</h1>
<p class="tags">${p.tags.length ? `${p.tags.map(tag => tagLink(tag, root)).join(', ')} <span class="sep">\u00b7</span> ` : ''}<a class="service-link edit-link" href="${root}${service}edit/${p.url}">edit this page</a></p>
${p.description ? `<p class="lead">${esc(p.description)}</p>` : ''}
<p class="meta">${p.type === 'post' && p.author ? `<span class="by">by ${esc(p.author)}</span> <span class="sep">\u00b7</span> ` : ''}${dates} <span class="sep">\u00b7</span> <a href="#backlinks">backlinks</a> <span class="sep">\u00b7</span> <a href="#comments">${count(p.approved.length, 'comment')}</a></p>
${p.toc.length >= 3 ? `<p class="toc-top"><span class="quiet">Contents:</span> ${p.toc.map(h => `<a href="#${h.id}">${esc(h.text)}</a>`).join(' <span class="sep">\u00b7</span> ')}</p>` : ''}`;
  }

  // Suggestions (theme/suggest.js) read the page's markdown from the repository; only essays and wiki pages take them.
  function suggestable(p) {
    const repo = index.site.repo, src = p.source || '';
    if (!repo || !index.site.gate || service || !/^content\/(blog|garden)\/.+\.md$/.test(src)) return '';
    const raw = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(index.site.branch || 'main')}/${src.split('/').map(encodeURIComponent).join('/')}`;
    return ` data-source="${esc(src)}" data-src="${esc(raw)}"`;
  }

  // Former names that now lead here, by rename or by a fold ("Old title#Section"): one backlink line each,
  // "redirected <date>". The date is the page's last update, which a rename or a fold sets. Bare numbers and
  // slug-only spellings of a name already listed are left out; the old addresses all still work.
  function redirectsTo(p, root) {
    const seen = new Set();
    return p.aliases.map(splitAlias).filter(a => a.name && !/^\d+$/.test(a.name))
      .sort((x, y) => Number(/\s|[A-Z]/.test(y.name)) - Number(/\s|[A-Z]/.test(x.name)))
      .filter(a => { const k = slugify(a.name); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(a => `<a href="${root}${p.url}${a.section ? `#${p.id}-${slugify(a.section)}` : ''}">${esc(a.name)}</a> <span class="ctx">redirected ${niceDate(p.updated)}</span>`);
  }

  function contextOf(p, root) {
    return [
      box('Contents', p.toc.length > 1 ? `<ol class="toc">${p.toc.map(h => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol>` : ''),
      box('Backlinks', list([...p.backlinks.map(b =>
        `${link(byId.get(b.from), root)} <span class="ctx">${b.embed ? 'transcludes this page' : esc(clip(b.context, 220))}</span>`), ...redirectsTo(p, root)], 'Nothing links here yet.'), 'backlinks'),
      box('Related changes', p.related.length ? list(p.related.map(change => changeLine(change, root))) : ''),
      box(`<span title="${p.llm === 'open' ? 'Open to LLM gardeners, except where marked \u270d' : 'Kept by hand, and closed to LLM edits'}">This page</span>`, `<p class="facts"><a href="${root}id/${p.id}/" title="An address that will follow this page through any change of title">Permanent link</a></p>`),
    ].join('\n');
  }

  // Comments in the talk column. One that is tied to words on the page quotes them, and links to where they are marked.
  function talkOf(p, placed) {
    const comments = p.approved.map(c => {
      const quoted = c.anchor && c.anchor.exact
        ? `<p class="quoted">${placed.has(c.id) ? `<a href="#a-${esc(c.id)}">` : ''}\u201c${esc(c.anchor.exact)}\u201d${placed.has(c.id) ? '</a>' : ''}</p>` : '';
      return `<li class="comment" id="c-${esc(c.id)}">
<div class="comment-meta"><span class="author">${esc(c.author)}</span> <span class="sep">\u00b7</span> ${niceDate(c.date)}</div>
${quoted}${commentMarkdown.render(c.body)}</li>`;
    }).join('\n');
    const form = p.comments !== 'open' ? '<p class="quiet">Comments are closed on this page.</p>' : `<form id="comment-form" data-post="${p.id}" novalidate>
<p class="on" hidden></p>
<label class="who">Name <input name="author" maxlength="60" autocomplete="name"></label>
<label class="hp" aria-hidden="true">Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label>
<label title="No account is needed. A comment appears once someone has read it.">Comment <textarea name="body" maxlength="5000" rows="4" placeholder="Select words in the text first to comment on them in particular"></textarea></label>
<div class="puzzle">
<p class="ask"></p>
<div class="pz" role="img" aria-label="A small picture puzzle"></div>
<p class="typed" hidden><input name="answer" autocomplete="off" aria-label="Your answer, then Enter"><span class="mark" aria-hidden="true"></span></p>
<p class="swap"><button type="button" class="another">\u21bb another</button> <button type="button" class="words" title="A question in words instead">in words</button></p>
</div>
<button type="submit" disabled>Send for review</button>
<p class="result" role="status"></p>
</form>`;
    return `<section class="talk" id="comments"><h2>Comments</h2>
${p.approved.length ? `<ol class="comments">${comments}</ol>` : '<p class="quiet">None yet.</p>'}
${form}</section>`;
  }

  for (const p of index.posts) {
    const root = rootOf(p.url);
    const marked = anchors.mark(pilcrows(fill(fragments[p.id], root)), p.approved);
    write(p.url, shell(p.url, {
      title: `${p.title} \u00b7 ${index.site.title}`, page: p,
      ids: [...p.links, ...p.backlinks.map(b => b.from), ...p.related.map(change => String(change.id))],
      head: headOf(p, root),
      body: `<article class="post type-${p.type}" data-id="${p.id}"${suggestable(p)}>\n${marked.html}\n${p.type === 'post' ? sensorium.riddle(marked.html, p) : ''}</article>`,
      context: contextOf(p, root),
      talk: talkOf(p, marked.placed),
    }));
  }

  // ---- redirects: former names, permanent links, old-site paths ----

  // A script carries the reader's #p5 along to the new address, which a plain refresh would drop.
  for (const r of index.redirects) {
    const to = rootOf(r.from) + r.to;
    write(r.from, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Moved</title>
<script>location.replace(${JSON.stringify(to).replace(/</g, '\\u003c')}${to.includes('#') ? '' : ' + location.hash'})</script>
<noscript><meta http-equiv="refresh" content="0; url=${to}" data-kind="${r.kind}"></noscript>
<link rel="canonical" href="${to}"></head>
<body><p>This page has moved to <a href="${to}">${esc(r.id ? byId.get(r.id).title : r.to)}</a>.</p></body></html>
`);
  }

  // ---- home ----

  // Garden pick: 25 wiki pages at random. The build deals them with the day's date as the seed (so readers
  // without scripts, and tests, see a fixed set); a few lines of script deal a fresh 25 on every visit.
  const GARDEN_PICK = 25;
  function gardenPick(pool) {
    let seed = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const dealt = pool.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const items = dealt.map((p, i) => `<li${i < GARDEN_PICK ? '' : ' hidden'}>${link(p, '')}</li>`).join('');
    return `<ul class="plain garden-pick">${items}</ul><script>(function(){var u=document.currentScript.previousElementSibling,l=[].slice.call(u.children);for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=l[i];l[i]=l[j];l[j]=t;}l.forEach(function(li,k){li.hidden=k>=${GARDEN_PICK};u.appendChild(li);});})();</script>`;
  }

  const stats = `<p class="facts">${[count(index.totals.pages, 'page'), count(index.totals.comments, 'comment')].map(x => `<span class="nw">${x}</span>`).join(' <span class="sep">\u00b7</span> ')}</p><div class="tally" hidden></div>`;
  const recent = streamList(changeStream(6, '', false));
  write('', shell('', {
    title: index.site.title, ids: everyId, page: { paper: PAPERS[0] },
    head: `<h1>${esc(index.site.title)}</h1><p class="lead">${esc(index.site.tagline)}</p>`,
    body: `${front ? `<article class="post front-page type-note" data-id="${front.id}"${suggestable(front)}>
${fill(fragments[front.id], '')}
</article>` : `<p>What follows is a scale model of the rebuilt blog, put together so that its joints can be inspected before anything real is trusted to it. There is a folder of plain files on one side and a set of still pages on the other, with very little in between. ${about ? `The curious may begin with ${link(about, '')}, and the impatient may` : 'One may'} read <a href="archive/${years[0]}/">the whole of ${years[0]}</a> on a single page.</p>`}
<div class="columns">
<section><h2>Blog</h2>${list(posts.slice(0, 17).map(p => `${link(p, '')} <span class="ctx">${p.date.slice(0, 4)}</span>`))}<p class="more"><a href="archive/">Everything, by year and month</a></p></section>
<section><h2>Garden</h2>${gardenPick(notes)}<p class="more"><a href="wiki/">All ${notes.length} wiki pages</a></p></section>
</div>`,
    context: box('Recent changes', `${recent}<p class="more"><a href="changes/">All changes</a></p>`, 'recent') + box('The site', stats),
  }));

  // ---- archive: an index, then a page per year and per month, all made of the same fragments ----

  const stream = (ids, root) => ids.map(id => {
    const p = byId.get(id);
    return `<article class="post stream type-post" data-id="${p.id}">
<h2 class="stream-title"><a href="${root}${p.url}">${esc(p.title)}</a></h2>
<p class="meta">${p.author ? `by ${esc(p.author)} <span class="sep">\u00b7</span> ` : ''}${niceDate(p.date)} <span class="sep">\u00b7</span> <a href="${root}${p.url}#comments">${count(p.approved.length, 'comment')}</a></p>
${fill(fragments[p.id], root)}
</article>`;
  }).join('\n');

  // ---- the page a host shows for an address it does not have (GitHub Pages serves /404.html) ----
  // It is served at whatever depth was asked for, so its links are anchored to the site root.
  write('404.html', shell('', {
    title: `Not here \u00b7 ${index.site.title}`,
    head: '<h1>Nothing at this address</h1><p class="lead">The page may have moved, or never existed.</p>',
    body: `<p>Try <a href="archive/">the archive</a>, <a href="t/">the tags</a> or <a href="wiki/">the wiki</a>. An address from the old blog at blogs.harvard.edu usually works here with the same path; if one does not, the old copy is still at <a href="https://archive.blogs.harvard.edu/sj/">archive.blogs.harvard.edu</a>.</p>
<div id="curator-suggest" data-from-path></div>`,
  }).replace('<head>', '<head>\n<base href="/">'));

  // A section's bare address has no page of its own: it goes to the front page.
  for (const bare of ['e/', 'w/']) write(bare, '<!DOCTYPE html>\n<meta charset="utf-8">\n<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0; url=../">\n<title>Redirecting</title>\n');

  write('archive/', shell('archive/', {
    title: `Archive \u00b7 ${index.site.title}`,
    head: '<h1>Archive</h1><p class="lead">Each year, and each month within it, is a single long page with its posts set down in full.</p>',
    body: calendar('../'),
  }));

  // The little nav steps through the Quiet years too (lib/years.js), though the Calendar does not mention them.
  const lines = options.years || {};
  const quietYears = yearLines.quiet(lines, years);
  const walk = [...years, ...quietYears].sort().reverse();
  const pagerOf = year => {
    const older = walk[walk.indexOf(year) + 1], newer = walk[walk.indexOf(year) - 1];
    return `<p class="pager"><span>${older ? `<a href="../${older}/">\u2190 ${older}</a>` : ''}</span><span>${newer ? `<a href="../${newer}/">${newer} \u2192</a>` : ''}</span></p>`;
  };
  for (const year of quietYears) {
    const { line, picture, still, alt } = lines[year], media = mediaAt('../../');
    write(`archive/${year}/`, shell(`archive/${year}/`, {
      title: `${year} \u00b7 ${index.site.title}`,
      head: `<h1>${year}</h1><p class="lead">${esc(line || '')}</p>`,
      body: `${pagerOf(year)}
<picture class="quiet-year">${still ? `<source media="(prefers-reduced-motion: reduce)" srcset="${media}${esc(still)}">` : ''}<img src="${media}${esc(picture)}" width="640" height="360" alt="${esc(alt || '')}"></picture>`,
      context: box('Archive', calendar('../../', year)),
    }));
  }

  years.forEach(year => {
    const ids = monthsOf(year).flatMap(month => index.archives[year][month]);
    const pager = pagerOf(year);
    write(`archive/${year}/`, shell(`archive/${year}/`, {
      title: `${year} \u00b7 ${index.site.title}`, ids: ids.flatMap(id => byId.get(id).links),
      head: `<h1>${year}</h1><p class="lead">${esc(yearLines.lineOf(lines, year, ids.map(id => byId.get(id))))}</p>`,
      body: pager + monthsOf(year).map(month =>
        `<p class="month"><a href="${month}/">${MONTHS[month - 1]} ${year}</a></p>\n${stream(index.archives[year][month], '../../')}`).join('\n') + pager,
      context: box('Archive', calendar('../../', year)),
    }));
    for (const month of monthsOf(year)) {
      const monthIds = index.archives[year][month];
      write(`archive/${year}/${month}/`, shell(`archive/${year}/${month}/`, {
        title: `${MONTHS[month - 1]} ${year} \u00b7 ${index.site.title}`, ids: monthIds.flatMap(id => byId.get(id).links),
        head: `<h1>${MONTHS[month - 1]} ${year}</h1><p class="lead">${count(monthIds.length, 'post')} <span class="sep">\u00b7</span> <a href="../">all of ${year}</a></p>`,
        body: stream(monthIds, '../../../'),
        context: box('Archive', calendar('../../../', year)),
      }));
    }
  });

  // ---- tags: an index, and a page for each ----

  const tagNames = Object.keys(index.tags).sort((a, b) => a.localeCompare(b));
  const cloud = root => list(tagNames.map(tag => `${tagLink(tag, root)} <span class="ctx">${index.tags[tag].length}</span>`));
  write('t/', shell('t/', {
    title: `Tags \u00b7 ${index.site.title}`,
    head: '<h1>Tags</h1><p class="lead">Every tag in use, each with a page listing what carries it.</p>',
    body: `<div class="tag-columns">${cloud('../')}</div>`,
  }));
  for (const tag of tagNames) {
    const tagged = index.tags[tag].map(id => byId.get(id));
    const datedLine = p => `${link(p, '../../')} <span class="ctx">${niceDate(p.date)}</span>`;
    write(`t/${slugify(tag)}/`, shell(`t/${slugify(tag)}/`, {
      title: `${tag} \u00b7 ${index.site.title}`, ids: index.tags[tag],
      head: `<h1>${esc(tag)}</h1><p class="lead">${count(tagged.length, 'page')} carrying this tag</p>`,
      body: `<h2>Posts</h2>${list(tagged.filter(p => p.type === 'post').map(datedLine))}<h2>Notes</h2>${list(tagged.filter(p => p.type === 'note').map(p => link(p, '../../')))}`,
      context: box('All tags', cloud('../../')),
    }));
  }

  // ---- wiki: the garden's own index ----

  const mostLinked = [...index.posts].sort((a, b) => b.backlinks.length - a.backlinks.length).slice(0, 5);
  write('wiki/', shell('wiki/', {
    title: `Wiki \u00b7 ${index.site.title}`, ids: everyId,
    head: '<h1>Wiki</h1><p class="lead">The garden: pages without dates, which are never quite finished, and which anyone who has given a name may tend.</p>',
    body: `<p>${index.site.repo && !service ? '<a href="../trowel/?new">Start a new page</a>' : `<a class="service-link" href="../${service}new">Start a new page</a>`} <span class="sep">\u00b7</span> <a href="../patterns/">Make a background pattern</a></p>
<h2>Notes</h2>${list(notes.map(p => `${link(p, '../')} <span class="ctx">${count(p.backlinks.length, 'backlink')}, last tended ${niceDate(p.updated)}</span>`))}
<h2>Most linked</h2>${list(mostLinked.map(p => `${link(p, '../')} <span class="ctx">${p.backlinks.length}</span>`))}
<h2>Wanted pages</h2>${list(Object.entries(index.missing).map(([name, from]) =>
    `<span class="wl-missing">${esc(name)}</span> <span class="ctx">wanted by ${from.map(id => link(byId.get(id), '../')).join(', ')}</span>`))}
<h2>Former addresses</h2>${list(index.redirects.filter(r => r.kind === 'former-name').map(r =>
    `<a href="../${r.from}"><code>/${esc(r.from)}</code></a> <span class="ctx">now ${esc(byId.get(r.id).title)}</span>`))}`,
  }));

  // ---- changes ----

  const visited = [...index.posts].filter(p => p.visits).sort((a, b) => b.visits - a.visits).slice(0, 5);
  write('changes/', shell('changes/', {
    title: `Recent changes \u00b7 ${index.site.title}`, ids: everyId,
    head: '<h1>Recent changes</h1><p class="lead">Whatever has lately been written, renamed, imported, tended or said, the newest first; and, once a day when there was any, a <span class="kind">site update</span> on what changed about the site itself.</p>',
    body: streamList(changeStream(400, '../', true)),
    context: box('The site', stats) + box('Most visited', list(visited.map(p => `${link(p, '../')} <span class="ctx">${p.visits}</span>`), 'No visits counted yet.')),
  }));

  // ---- the pattern maker: a small tool for drawing a page's backdrop ----

  write('patterns/', shell('patterns/', {
    title: `Patterns \u00b7 ${index.site.title}`,
    head: '<h1>Patterns</h1><p class="lead">Backdrop textures for pages and sections</p>',
    body: `<div id="pattern-tool">
<div class="pattern-preview"><div class="pattern-art"></div><p class="pattern-sample">A title set over the pattern</p></div>
<form class="pattern-controls">
<label>Kind <select name="kind">${patterns.kinds.map(kind => `<option>${kind}</option>`).join('')}</select></label>
<label>Paper <select name="paper">${PAPERS.map(paper => `<option>${paper}</option>`).join('')}</select></label>
<label>Seed <input name="seed" type="number" min="0" max="999999" value="7"> <button type="button" class="reseed">Another</button></label>
<label>Density <input name="density" type="range" min="0.4" max="2" step="0.1" value="1"></label>
<label>Sway <input name="sway" type="range" min="0" max="2" step="0.1" value="1"></label>
<label>Weight <input name="weight" type="range" min="0.5" max="3" step="0.1" value="1.2"></label>
</form>
<p class="pattern-how"></p>
<p><button type="button" class="pattern-copy">Copy the drawing</button> <button type="button" class="pattern-save" hidden>Keep it in the site\u2019s media</button> <span class="pattern-status quiet" role="status"></span></p>
</div>
<p class="quiet">Site defaults are ${DEFAULTS.map((paper, i) => `${i === DEFAULTS.length - 1 ? 'and ' : ''}${paper} ${patterns.PAPERS[paper].kind} ${patterns.PAPERS[paper].seed}`).join(', ')}.</p>
<script src="../assets/patterns.js"></script>
<script src="../assets/pattern-tool.js"></script>`,
  }));

  // ---- Elements: the site's raw materials on one page, its Patterns first and its Tags below ----
  // /patterns/ (the maker) and /t/ (tags) stay at their own addresses.

  write('elements/', shell('elements/', {
    title: `Elements \u00b7 ${index.site.title}`,
    head: '<h1>Elements</h1><p class="lead">What the site is made from: the faint papers its pages are printed on, and the tags that sort them.</p>',
    body: `<h2 id="patterns">Patterns</h2>
<ul class="plain element-papers">${PAPERS.map(paper => `<li><span class="element-swatch paper-${paper}" style="background-image:url('../assets/paper-${paper}.svg')"></span><b>${esc(paper)}</b> <span class="ctx">${esc(patterns.PAPERS[paper].kind)}, seed ${esc(patterns.PAPERS[paper].seed)}</span></li>`).join('')}</ul>
<p class="more"><a href="../patterns/">Draw a new one in the pattern maker</a></p>
<h2 id="tags">Tags</h2>
<div class="tag-columns">${cloud('../')}</div>
<p class="more"><a href="../t/">Every tag, each with its page</a></p>`,
  }));

  // ---- projects: the showcase at /o/ (lib/projects.js) ----

  projects.emit(options.projects || [], { shell, write, box, list, index });

  // ---- the Sensorium: the workboard at /exp/, with Colour and Sound (lib/sensorium.js) ----

  sensorium.emit({ shell, write, index, projects: options.projects || [] });

  // ---- the Puzzle table at /puzzles/ (lib/puzzle-table.js) ----

  puzzleTable.emit({ shell, write, box, list, index });

  // ---- the Barn: files dropped in, served at /barn/ as they came (lib/barn.js) ----

  barn.emit(options.barn || { root: '', files: [] }, { shell, write, index });

  // ---- find: the finder's own page, for readers without scripts and for links of the form find/?q=words ----

  write('find/', shell('find/', {
    title: `Find \u00b7 ${index.site.title}`,
    head: '<h1>Find</h1><p class="lead">Anything on the site, by title, tag or a phrase from the text. Press <kbd>/</kbd> or <kbd>\u2318K</kbd> on any page to search from there.</p>',
    body: `<form class="find-form" action="https://duckduckgo.com/" method="get" data-curator-form>
<input type="hidden" name="sites" value="longestnow.org">
<label>Search for <input type="search" name="q" autocomplete="off"></label> <button type="submit">Find</button>
</form>
<p class="quiet">Without scripts this asks a web search engine, limited to this site. With them, the finder answers here, from the site\u2019s own catalogue.</p>
<h2>Places</h2>${list([['Archive', 'archive/'], ['Wiki', 'wiki/'], ['Tags', 't/'], ['Puzzles', 'puzzles/'], ['Recent changes', 'changes/']].map(([name, url]) => `<a href="../${url}">${name}</a>`))}`,
  }));

  // ---- the Trowel desk: where the site's admin signs in and edits pages on the live site (theme/trowel.js) ----

  const repo = index.site.repo || '';
  write('trowel/', shell('trowel/', {
    title: `Trowel \u00b7 ${index.site.title}`,
    head: '<h1>Trowel</h1><p class="lead">The admin\u2019s editor. Sign in once with a GitHub key; each save is a commit, recorded in the Ledger.</p>',
    body: repo
      ? `<div id="trowel-desk" data-repo="${esc(repo)}" data-branch="${esc(index.site.branch || 'main')}"><noscript><p>The Trowel needs JavaScript.</p></noscript></div>`
      : '<p class="quiet">The Trowel needs the site\u2019s repository: set "repo" in site.json, such as "owner/name".</p>',
  }));

  // ---- assets, and the contract another renderer would read ----

  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  for (const file of ['lnserifmono.woff2', 'ln-words.svg', 'nym.js', 'nyms.json', 'site.js', 'patterns.js', 'pattern-tool.js', 'curator.js', 'curator.css', 'projects.css', 'tally.js', 'feedback.js', 'suggest.js', 'quill.js', 'almanac.js', 'pagekit.js', 'trowel.js', 'trowel.css', 'lock.js', ...sensorium.ASSETS, ...puzzleTable.ASSETS]) fs.copyFileSync(path.join(theme, file), path.join(out, 'assets', file));
  // The logo's lettering goes inside the stylesheet: fetched on its own it arrived a moment after the square.
  const words = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(theme, 'ln-words.svg')).toString('base64');
  write('assets/style.css', fs.readFileSync(path.join(theme, 'style.css'), 'utf8').split("url('ln-words.svg')").join(`url('${words}')`));
  for (const paper of PAPERS) write(`assets/paper-${paper}.svg`, patterns.make(patterns.PAPERS[paper]).svg);
  write('site-index.json', JSON.stringify(index, null, 1));
  for (const [id, html] of Object.entries(fragments)) write(`fragments/${id}.html`, html);
}

module.exports = { emit, PAPERS, paperOf };
