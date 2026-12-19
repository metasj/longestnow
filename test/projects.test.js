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

Some *words*, and [a link to the root](/wiki/).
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
  assert.ok(exists(dir, 'out', 'o', 'bagel', 'poster.png') && exists(dir, 'out', 'o', 'bagel', 'demo', 'index.html'));
  assert.ok(!exists(dir, 'out', 'o', 'bagel', 'index.md'));
  assert.ok(!exists(dir, 'out', 'o', 'leopard'));
  assert.ok(exists(dir, '.preview', 'o', 'leopard', 'index.html'), 'the preview shows drafts');
  assert.deepStrictEqual(JSON.parse(read(dir, 'out', 'o', 'projects.json')).map(p => p.short), ['bagel']);
  assert.match(read(dir, 'out', 'index.html'), /href="o\/">Projects</);
});
