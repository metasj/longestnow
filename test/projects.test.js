'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { site, make, read, exists } = require('./helpers');

// A throwaway site with two projects of its own: one with files, and one still a draft.
function withProjects() {
  const dir = site();
  const one = path.join(dir, 'content', 'projects', 'bagel');
  fs.mkdirSync(path.join(one, 'demo'), { recursive: true });
  fs.writeFileSync(path.join(one, 'index.md'), `---
title: Bagel slicer
tagline: A cutter.
poster: poster.png
demo: demo/index.html
links: [{ label: Code, href: "https://example.org/code" }]
images: [one.png]
related: [leopard, "https://example.org/elsewhere"]
---

## Context

Some *words*, and [a link to the root](/wiki/).[^aside]

[^aside]: An aside, for the margin.
`);
  for (const f of ['poster.png', 'one.png']) fs.writeFileSync(path.join(one, f), 'png');
  fs.writeFileSync(path.join(one, 'demo', 'index.html'), '<p>demo</p>');
  const two = path.join(dir, 'content', 'projects', 'leopard');
  fs.mkdirSync(two, { recursive: true });
  fs.writeFileSync(path.join(two, 'index.md'), '---\ntitle: Leopard\nstatus: draft\n---\nNot yet.\n');
  fs.mkdirSync(path.join(dir, 'content', 'projects', '_template'));
  fs.writeFileSync(path.join(dir, 'content', 'projects', '_template', 'index.md'), '---\ntitle: Template\n---\n');
  return dir;
}

test('projects get a showcase at /o/ and a landing page each, with their files beside it', () => {
  const dir = withProjects();
  const { index } = make(dir);
  assert.ok(!index.posts.some(p => p.title === 'Bagel slicer'), 'a project is not a blog page');
  const showcase = read(dir, 'out', 'o', 'index.html');
  assert.match(showcase, /href="\.\.\/o\/bagel\/"/);
  assert.doesNotMatch(showcase, /Leopard|Template/, 'drafts and folders that are not short names stay off');
  const landing = read(dir, 'out', 'o', 'bagel', 'index.html');
  assert.match(landing, /<iframe src="\.\.\/\.\.\/o\/bagel\/demo\/index\.html"/);
  assert.match(landing, /href="https:\/\/example\.org\/code"/);
  assert.match(landing, /href="\.\.\/\.\.\/wiki\/"/, 'a link from / is anchored to the site root');
  assert.match(landing, /assets\/projects\.css/);
  assert.match(landing, /<sup class="footnote-ref"><a href="#fn1" id="fnref1">/, 'footnotes are marked for the margin, as on posts');
  assert.match(landing, /<li id="fn1" class="footnote-item"><p>An aside, for the margin\./);
  assert.ok(exists(dir, 'out', 'o', 'bagel', 'poster.png') && exists(dir, 'out', 'o', 'bagel', 'demo', 'index.html'));
  assert.ok(!exists(dir, 'out', 'o', 'bagel', 'index.md'));
  assert.ok(!exists(dir, 'out', 'o', 'leopard'));
  assert.ok(exists(dir, '.preview', 'o', 'leopard', 'index.html'), 'the preview shows drafts');
  assert.match(read(dir, 'out', 'index.html'), /<li data-members-only hidden><a href="o\/">Projects</);
  // Until site.json opens them, the list is the admin's: others are sent from /o/ to the front page, no search engines.
  assert.match(showcase, /location\.replace\('\.\.\/'\)/, 'others are sent home');
  assert.doesNotMatch(showcase, /kept for|members-gate/);
  for (const bare of ['e', 'w']) assert.match(read(dir, 'out', bare, 'index.html'), /http-equiv="refresh" content="0; url=\.\.\/"/);
  assert.match(showcase, /<meta name="robots" content="noindex">/);
  // Each project's page is unlisted: open to anyone with the address, but kept from search engines,
  // and the links to the list and to other projects are the admin's.
  assert.doesNotMatch(landing, /<html lang="en" data-members-only|location\.replace\(/);
  assert.match(landing, /<meta name="robots" content="noindex">/);
  assert.match(landing, /<span data-members-only hidden><a href="\.\.\/\.\.\/o\/">Projects<\/a>/);
  assert.match(landing, /<div data-members-only hidden><section[^>]*>\s*<h2>Other projects/);
  assert.ok(!exists(dir, 'out', 'o', 'projects.json'));
  assert.ok(!JSON.parse(read(dir, 'out', 'search-index.json')).entries.some(e => String(e.u || '').startsWith('o/')), 'search leaves them out');
});

test('with "projects": "public" in site.json, projects are open to everyone', () => {
  const dir = withProjects();
  const site = JSON.parse(read(dir, 'site.json'));
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...site, projects: 'public' }));
  make(dir);
  const landing = read(dir, 'out', 'o', 'bagel', 'index.html');
  assert.doesNotMatch(landing, /<html lang="en" data-members-only|noindex|location\.replace\(/);
  assert.doesNotMatch(landing, /data-members-only hidden/, 'the list and its links are open too');
  assert.deepStrictEqual(JSON.parse(read(dir, 'out', 'o', 'projects.json')).map(p => p.short), ['bagel']);
  assert.match(read(dir, 'out', 'index.html'), /<li data-members-only><a href="o\/">Projects</);
});

test('a project with an address of its own is served there, and not under /o/', () => {
  const dir = withProjects();
  const file = path.join(dir, 'content', 'projects', 'bagel', 'index.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('title: Bagel slicer', 'title: Bagel slicer\naddress: bagels/'));
  make(dir);
  assert.match(read(dir, 'out', 'bagels', 'index.html'), /<h1>Bagel slicer<\/h1>/);
  assert.ok(exists(dir, 'out', 'bagels', 'demo', 'index.html'), 'its files move with it');
  assert.ok(!exists(dir, 'out', 'o', 'bagel'));
  assert.match(read(dir, 'out', 'o', 'index.html'), /href="\.\.\/bagels\/"/);
});

test('with the Gatehouse set, a project\'s own HTML pages carry the Quill for the admin', () => {
  const dir = withProjects();
  const conf = JSON.parse(read(dir, 'site.json'));
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...conf, gate: 'https://tally.example/gate/' }));
  make(dir);
  const demo = read(dir, 'out', 'o', 'bagel', 'demo', 'index.html');
  assert.match(demo, /<script src="\.\.\/\.\.\/\.\.\/assets\/quill\.js" data-gate="https:\/\/tally\.example\/gate\/" data-scope="content\/projects\/bagel\/" defer><\/script>/);
  assert.ok(exists(dir, 'out', 'assets', 'quill.js'));
  const bare = withProjects();
  make(bare);
  assert.doesNotMatch(read(bare, 'out', 'o', 'bagel', 'demo', 'index.html'), /quill/);
});

test('a finished project (public: true) is listed for search engines and agents, and marked PUBLIC', () => {
  const dir = withProjects();
  const file = path.join(dir, 'content', 'projects', 'bagel', 'index.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('title: Bagel slicer', 'title: Bagel slicer\npublic: true'));
  make(dir);
  const landing = read(dir, 'out', 'o', 'bagel', 'index.html');
  assert.doesNotMatch(landing, /noindex/);
  assert.match(landing, /<span class="sx-now"><\/span><span class="pub-badge"[^>]*>public<\/span>/);
  assert.match(landing, /<div data-members-only hidden><section[^>]*>\s*<h2>Other projects/, 'the list stays the admin\u2019s');
  assert.match(read(dir, 'out', 'o', 'index.html'), /location\.replace/);
  assert.match(read(dir, 'out', 'llms.txt'), /## Projects\n- \[Bagel slicer\]\(\/o\/bagel\/\): A cutter\./);
  assert.ok(JSON.parse(read(dir, 'out', 'search-index.json')).entries.some(e => e.u === 'o/bagel/'), 'search finds it');
});
