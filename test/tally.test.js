'use strict';
// The Tally: what is counted, what is never kept, and the two places that keep count.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const tally = require('../lib/tally');
const { createService } = require('../lib/service');
const { previewOf } = require('../bin/tln');
const { site, make, read, exists } = require('./helpers');

const BROWSER = 'Mozilla/5.0 (Macintosh) Firefox/140.0';

// An in-memory store with the same shape as the Worker's D1 store.
function memory() {
  const all = {};
  return {
    all,
    add(pairs) { for (const [k, n] of pairs) all[k] = (all[k] || 0) + n; },
    read(keys) { return Object.fromEntries(Object.entries(all).filter(([k]) => keys.includes(k) || k.startsWith('c:'))); },
  };
}

test('a first page view is a visit and names a country; later views do not', async () => {
  const store = memory();
  await tally.hit(store, { path: '/e/mulch/', visit: true }, { country: 'de', agent: BROWSER });
  const t = await tally.hit(store, { path: '/e/mulch/', visit: false }, { country: 'DE', agent: BROWSER });
  assert.deepStrictEqual(t, { views: 2, visits: 1, page: 2, countries: [['DE', 1]] });
});

test('nothing that could tell one reader from another is written', async () => {
  const store = memory();
  await tally.hit(store, { path: '/', visit: true, ip: '203.0.113.9', who: 'x' }, { country: 'US', agent: BROWSER, ip: '203.0.113.9' });
  assert.deepStrictEqual(Object.keys(store.all).sort(), ['c:US', 'p:/', 'views', 'visits']);
  assert.ok(!JSON.stringify(store.all).includes('203.0.113'));
});

test('robots, opted-out readers and odd paths add nothing, but still see the Tally', async () => {
  const store = memory();
  await tally.hit(store, { path: '/', visit: true }, { country: 'FR', agent: BROWSER });
  for (const agent of ['Googlebot/2.1', 'curl/8.0', '']) await tally.hit(store, { path: '/', visit: true }, { country: 'FR', agent });
  const quiet = await tally.hit(store, { path: '/', visit: true, count: false }, { country: 'FR', agent: BROWSER });
  assert.deepStrictEqual(quiet, { views: 1, visits: 1, page: 1, countries: [['FR', 1]] });
  await tally.hit(store, { path: 'http://evil/../x', visit: false }, { agent: BROWSER });
  assert.ok(!Object.keys(store.all).some(k => k.includes('evil')));
});

test('unknown countries and Tor are counted as XX', () => {
  assert.strictEqual(tally.countryOf('T1'), 'XX');
  assert.strictEqual(tally.countryOf(undefined), 'XX');
  assert.strictEqual(tally.countryOf('gb'), 'GB');
});

test('the Worker counts only for the site’s own pages, and never reads the address', async () => {
  const { handle } = await import('../worker/tally/tally.mjs');
  const store = memory();
  const env = { ORIGINS: 'https://longestnow.org' };
  const ask = (origin, body) => {
    const request = new Request('https://tally.example/', { method: 'POST', body: JSON.stringify(body), headers: { origin, 'user-agent': BROWSER, 'cf-connecting-ip': '198.51.100.7' } });
    request.cf = { country: 'JP' };
    return handle(request, env, store);
  };
  const ours = await ask('https://longestnow.org', { path: '/', visit: true });
  assert.strictEqual(ours.headers.get('access-control-allow-origin'), 'https://longestnow.org');
  assert.deepStrictEqual(await ours.json(), { views: 1, visits: 1, page: 1, countries: [['JP', 1]] });
  const theirs = await ask('https://elsewhere.example', { path: '/', visit: true });
  assert.strictEqual(theirs.headers.get('access-control-allow-origin'), null);
  assert.strictEqual((await theirs.json()).views, 1, 'another origin may read, not add');
  assert.ok(!JSON.stringify(store.all).includes('198.51'));
  const read = await handle(new Request('https://tally.example/?path=/'), env, store);
  assert.strictEqual((await read.json()).page, 1);
});

test('the site’s own service keeps the same counters in data/tally.json', async t => {
  const dir = site();
  make(dir);
  const server = createService({ dir, out: path.join(dir, 'out'), preview: previewOf(dir), build: () => make(dir), passMinMs: 0 });
  await new Promise(resolve => server.listen(0, resolve));
  t.after(() => server.close());
  const post = body => fetch(`http://localhost:${server.address().port}/api/tally`, { method: 'POST', headers: { 'content-type': 'text/plain', 'user-agent': BROWSER, 'cf-ipcountry': 'BR' }, body: JSON.stringify(body) }).then(r => r.json());
  await post({ path: '/', visit: true });
  const t2 = await post({ path: '/', visit: false });
  assert.deepStrictEqual(t2, { views: 2, visits: 1, page: 2, countries: [['BR', 1]] });
  assert.deepStrictEqual(JSON.parse(read(dir, 'data/tally.json')), { views: 2, 'p:/': 2, visits: 1, 'c:BR': 1 });
});

test('every page counts; the home page shows the Tally in The site box; site.json says where the Worker is', () => {
  const dir = site();
  make(dir);
  assert.ok(exists(dir, 'out/assets/tally.js'));
  let home = read(dir, 'out/index.html');
  assert.ok(home.includes('<div class="tally" hidden></div>') && home.includes('assets/tally.js'));
  assert.ok(!home.includes('visits counted'), 'the old build-time count is gone');
  assert.ok(read(dir, 'out/archive/index.html').includes('assets/tally.js'));
  assert.ok(!home.includes('data-tally'));
  const config = JSON.parse(read(dir, 'site.json'));
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...config, tally: 'https://tally.example.workers.dev/' }));
  make(dir);
  assert.ok(read(dir, 'out/index.html').includes('data-tally="https://tally.example.workers.dev/"'));
});
