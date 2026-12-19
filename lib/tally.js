'use strict';
// The Tally: how many visits the site has had, and from how many countries.
//
// One small rule shared by the two places that keep count: the site's own service (data/tally.json)
// and the Tally Worker (worker/tally/), which counts for the static site on GitHub Pages.
// Neither keeps an address, a cookie or any other way to tell one reader from another: a page view
// adds one to a few named counters, and that is all that is written.
//
//   views        every page view
//   visits       the first page view of a browsing session (the page script decides; see theme/tally.js)
//   c:US         visits from each country, by ISO code; XX where the country is not known
//   p:/e/slug/   views of each page, by its address within the site

const PATH = /^\/[A-Za-z0-9._~%\/-]{0,200}$/;
const BOT = /bot|crawl|spider|slurp|fetch|preview|scan|monitor|headless|lighthouse|curl|wget|python|httpclient/i;

// What the visitor's country is, as two capital letters, or XX. Cloudflare says T1 for Tor; that is XX too.
function countryOf(code) {
  const c = String(code || '').toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== 'T1' ? c : 'XX';
}

// Turn one request into the counters it should add to, or none at all.
function additions({ path, visit, count }, { country, agent } = {}) {
  if (count === false || BOT.test(agent || '') || !agent) return [];
  const add = [['views', 1]];
  if (typeof path === 'string' && PATH.test(path) && !path.includes('..')) add.push([`p:${path}`, 1]);
  if (visit) add.push(['visits', 1], [`c:${countryOf(country)}`, 1]);
  return add;
}

// The keys a reply needs: the totals, this page, and every country.
const wanted = path => ['views', 'visits', ...(typeof path === 'string' && PATH.test(path) ? [`p:${path}`] : [])];

// What the sidebar is told: totals, this page's views, and the countries, most visits first.
function summary(rows, path) {
  const get = k => Number(rows[k] || 0);
  const countries = Object.entries(rows).filter(([k]) => k.startsWith('c:'))
    .map(([k, n]) => [k.slice(2), Number(n)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { views: get('views'), visits: get('visits'), page: get(`p:${path}`), countries };
}

// A store is anything with add([[key, n], ...]) and read(keys) -> { key: n, ...every c:* key }.
// Both may return promises. This is the whole of a hit.
async function hit(store, body, request) {
  const add = additions(body || {}, request);
  if (add.length) await store.add(add);
  return summary(await store.read(wanted(body && body.path)), body && body.path);
}

// The service's store: one JSON file of counters.
function fileStore(file) {
  const fs = require('fs');
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return {}; } };
  return {
    add(pairs) {
      const all = load();
      for (const [k, n] of pairs) all[k] = (all[k] || 0) + n;
      fs.writeFileSync(file, JSON.stringify(all));
    },
    read(keys) {
      const all = load();
      return Object.fromEntries(Object.entries(all).filter(([k]) => keys.includes(k) || k.startsWith('c:')));
    },
  };
}

module.exports = { hit, additions, summary, wanted, countryOf, fileStore, PATH, BOT };
