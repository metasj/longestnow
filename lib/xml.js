'use strict';
// What the Feed and the Sitemap share: the site's public address, and text made safe for XML.
const path = require('path');
const { esc, readJson } = require('./core');

// "url" in site.json, without its closing slash; '' when the site has no public address yet.
const baseOf = dir => String(readJson(path.join(dir, 'site.json'), {}).url || '').replace(/\/+$/, '');
// Characters XML cannot carry at all, escaped or not (old posts hold a few).
const clean = s => String(s).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
const xml = s => esc(clean(s));

module.exports = { baseOf, xml };
