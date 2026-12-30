'use strict';
// The frame every page shares. It names no feature: each one (lib/features/) puts its own entries into
// the slots here (boot, above, styles, scripts, nav), placed by their `at` numbers.
const Almanac = require('../theme/almanac');
const { esc } = require('./core');
const { paperOf, rootOf } = require('./words');

module.exports = function frame(site) {
  const { index, service, mediaAt, popups, features } = site;
  const { slot } = features;

  function shell(url, { title, head, body, context = '', talk = '', page = {} }) {
    const root = rootOf(url);
    const paper = paperOf(page);
    // Previews for the links this page actually holds, not for the whole site.
    const ids = Array.from(`${head}${body}${context}${talk}`.matchAll(/data-id="(\d+)"/g), m => m[1]);
    const banner = page.banner ? `${mediaAt(root)}${esc(page.banner)}` : paper ? `${root}assets/paper-${paper}.svg` : '';
    const backdrop = (banner ? `<div class="bg-banner" style="background-image:url('${banner}')"></div>` : '')
      + (page.side ? `<div class="bg-side" style="background-image:url('${mediaAt(root)}${esc(page.side)}')"></div>` : '');
    return `<!DOCTYPE html>
<html lang="en"${page.layout ? ` data-page-layout="${esc(page.layout)}"` : ''}${service ? ` data-service="${service}"` : ''}${index.site.tally ? ` data-tally="${esc(index.site.tally)}"` : ''}${index.site.gate && !service ? ` data-gate="${esc(index.site.gate)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${slot.boot.map(code => `<script>${code}</script>`).join('\n')}
${page.id && page.updated ? `<meta name="last-modified" content="${page.updated}">
<link rel="alternate" type="text/markdown" href="index.md" title="This page as plain markdown">
` : ''}<link rel="icon" href="${root}favicon.ico" sizes="32x32">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
${index.site.url ? `<link rel="alternate" type="application/atom+xml" href="${root}feed.xml" title="${esc(index.site.title)}">
` : ''}<link rel="index" type="text/plain" href="${root}llms.txt" title="A map of the site for language models">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=IBM+Plex+Mono&display=optional" rel="stylesheet">
${slot.styles.map(s => `<link rel="stylesheet" href="${root}assets/${s.file}">`).join('\n')}
<style id="almanac">:root{${Almanac.cssVars(Almanac.almanac())}}</style>
<script src="${root}assets/almanac.js"></script>
</head>
<body class="${paper ? `paper-${paper}` : ''}">
<div id="bg">${backdrop}</div>
<div id="page">
<nav id="sidebar" aria-label="Site">
<a class="logo" href="${root}" title="${esc(index.site.title)}: home"><span class="monogram">LN</span><span class="site-title" role="img" aria-label="${esc(index.site.title)}"></span></a>
<ul>
${slot.nav.map(entry => entry.html(site, root)).join('\n')}
</ul>
<div id="account" class="box"></div>
<div class="controls dials" role="group" aria-label="Dials">
<button id="theme-toggle" class="dial" type="button" data-value="auto" title="Theme: auto, light or dark">Theme</button><button id="layout-toggle" class="dial" type="button" data-value="auto" title="Columns: how the page is arranged">Columns</button><button id="size-toggle" class="dial" type="button" data-value="normal" title="Text: its size, two points either way">Text</button>
</div>
<p class="proto"><a id="feedback-open" href="#feedback" title="Tell us what you think, without leaving the page"><span class="sc">Feedback</span> welcome!</a></p>
</nav>
<main id="main">
<header class="head">${slot.above.map(fn => fn(url, page, root)).join('')}${page.draft ? '<p class="notice">A draft. Anyone signed in can read it, and it is not yet part of the public site.</p>' : ''}${head}</header>
<div class="body">
${body}
</div>
<aside class="context">${context}</aside>
${talk}
</main>
</div>
<div id="popup" hidden></div>
<script type="application/json" id="popup-data">${JSON.stringify(popups(ids, root)).replace(/</g, '\\u003c')}</script>
${slot.scripts.map(s => `<script src="${root}assets/${s.file}"${s.defer ? ' defer' : ''}></script>`).join('\n')}
</body>
</html>
`;
  }

  return shell;
};
