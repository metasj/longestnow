'use strict';
// The Front page: a note named in site.json ("home") whose text opens the homepage, editable like any page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { site, make, read } = require('./helpers');

test('the homepage opens with the Front page note, which then stays out of the homepage garden list', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Front page.md'), '---\nid: 9900\ntitle: Front page\ntype: note\nstatus: published\ndate: 2026-12-23\n---\nWords the *admin* wrote, linking [[Mulch]].\n');
  const config = JSON.parse(read(dir, 'site.json'));
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...config, home: 9900 }));
  make(dir);
  const home = read(dir, 'out/index.html');
  assert.match(home, /<article class="post front-page type-note" data-id="9900"[^>]*>/);
  assert.match(home, /Words the <em>admin<\/em> wrote/);
  assert.doesNotMatch(home, /scale model of the rebuilt blog/);
  assert.doesNotMatch(home, /<a class="wl" data-id="9900"/, 'not listed again under Garden');
});

test('without a Front page the homepage keeps its built-in words', () => {
  const dir = site();
  make(dir);
  assert.match(read(dir, 'out/index.html'), /scale model of the rebuilt blog/);
});

test('the homepage lists the latest posts and a random pick of wiki pages, with every page dealt but only 25 shown', () => {
  const dir = site();
  make(dir);
  const home = read(dir, 'out/index.html');
  const pick = home.match(/<ul class="plain garden-pick">([\s\S]*?)<\/ul>/);
  assert.ok(pick, 'the garden pick is there');
  const shown = (pick[1].match(/<li>/g) || []).length, all = (pick[1].match(/<li/g) || []).length;
  assert.strictEqual(shown, Math.min(25, all));
  assert.match(home, /All \d+ wiki pages/);
  const blog = home.match(/<section><h2>Blog<\/h2>([\s\S]*?)<\/section>/)[1];
  assert.ok((blog.match(/<li>/g) || []).length <= 17);
  assert.match(blog, /<span class="ctx">\d{4}<\/span>/, 'only the year beside each post');
});
