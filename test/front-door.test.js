'use strict';
// What greets a visitor at the door: light previews, the Floppy, the Feed and the Sitemap.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { site, make, read, exists } = require('./helpers');

const BASE = 'https://example.org';
function built() {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...JSON.parse(read(dir, 'site.json')), url: `${BASE}/` }));
  make(dir);
  return dir;
}
const dir = built();

test('a page carries previews for the links on it, and no others', () => {
  for (const rel of ['out/index.html', 'out/changes/index.html', 'out/wiki/index.html']) {
    const html = read(dir, rel);
    const data = JSON.parse(/<script type="application\/json" id="popup-data">(.*?)<\/script>/s.exec(html)[1]);
    const linked = new Set(Array.from(html.matchAll(/data-id="(\d+)"/g), m => m[1]));
    assert.ok(Object.keys(data).length, rel);
    for (const id of Object.keys(data)) assert.ok(linked.has(id), `${rel}: ${id}`);
  }
});

test('the Floppy sits at the root, and pages point to it', () => {
  for (const f of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png']) assert.ok(exists(dir, 'out', f), f);
  assert.match(read(dir, 'out/index.html'), /rel="icon" href="favicon\.svg"/);
});

test('the Feed lists essays in full, with whole addresses', () => {
  const feed = read(dir, 'out/feed.xml');
  assert.match(feed, /^<\?xml/);
  assert.match(feed, /<entry>/);
  assert.match(feed, /<id>https:\/\/example\.org\/id\/\d+\/<\/id>/);
  assert.ok(!feed.includes('{{ROOT}}'));
  assert.ok(!/(href|src)=&quot;(?![a-z]+:|\/\/)/.test(feed), 'a relative address in an entry');
  assert.match(read(dir, 'out/index.html'), /application\/atom\+xml" href="feed\.xml"/);
});

test('the Sitemap lists pages a visitor may find, and no redirects or tools', () => {
  const map = read(dir, 'out/sitemap.xml');
  assert.match(map, /<loc>https:\/\/example\.org\/<\/loc>/);
  assert.match(map, /<loc>https:\/\/example\.org\/e\/[^<]+<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/);
  const locs = Array.from(map.matchAll(/<loc>https:\/\/example\.org\/([^<]*)<\/loc>/g), m => m[1]);
  for (const rel of locs) {
    assert.ok(!/^(id|trowel|gatehouse|find|fragments)\//.test(rel), rel);
    const html = read(dir, 'out', decodeURI(rel), 'index.html');
    assert.ok(!/http-equiv="refresh"|content="noindex"/.test(html), rel);
  }
});

test('robots.txt and llms.txt tell agents where to look', () => {
  assert.match(read(dir, 'out/robots.txt'), /^Sitemap: https:\/\/example\.org\/sitemap\.xml$/m);
  assert.match(read(dir, 'out/llms.txt'), /\(\/feed\.xml\)/);
});
