'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const lock = require('../lib/lock');
const { site, make, read, exists } = require('./helpers');

test('a locked project reaches the repository sealed, and opens with its password only', async () => {
  const dir = site();
  const source = fs.mkdtempSync(path.join(os.tmpdir(), 'tln-private-'));
  fs.writeFileSync(path.join(source, 'index.md'), '---\ntitle: Secret garden\ntagline: Not for everyone\n---\n\nThe words inside. ![a dot](dot.png)\n');
  fs.writeFileSync(path.join(source, 'dot.png'), Buffer.from([137, 80, 78, 71]));
  await lock.lock(dir, source, { short: 'garden', password: 'correct horse' });

  const sealed = JSON.parse(read(dir, 'content', 'projects', 'garden', 'locked.json'));
  const header = read(dir, 'content', 'projects', 'garden', 'index.md');
  assert.doesNotMatch(JSON.stringify(sealed) + header, /words inside|Not for everyone/, 'nothing readable enters the repository');
  const page = await lock.open(sealed, 'correct horse');
  assert.match(page.html, /The words inside/);
  assert.match(page.html, /src="data:image\/png;base64,/, 'pictures are folded in');
  await assert.rejects(lock.open(sealed, 'wrong horse'));
  assert.strictEqual(lock.passwords(dir).garden, 'correct horse', 'kept for re-locking, in data/');
  await assert.rejects(lock.lock(dir, source, { short: 'other' }), /no password/);

  make(dir);
  const landing = read(dir, 'out', 'o', 'garden', 'index.html');
  assert.match(landing, /id="lock"/);
  assert.match(landing, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(landing, /<html lang="en" data-members-only/, 'its password is its gate, not signing in');
  assert.doesNotMatch(landing, /words inside/);
  assert.ok(exists(dir, 'out', 'o', 'garden', 'locked.json'));
});

test('a web folder is sealed file by file, under names that say nothing, beside a sealed manifest', async () => {
  const dir = site();
  const source = fs.mkdtempSync(path.join(os.tmpdir(), 'tln-site-'));
  fs.mkdirSync(path.join(source, 'art'));
  fs.writeFileSync(path.join(source, 'index.html'), '<title>Hidden Site</title><p>Inside</p>');
  fs.writeFileSync(path.join(source, 'art', 'chapter-one.png'), Buffer.from([1, 2, 3]));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tln-sealed-'));
  const r = await lock.lock(dir, source, { short: 'hidden', password: 'correct horse', out, base: 'https://bucket.example/hidden/' });
  assert.strictEqual(r.files, 2);
  const sealed = JSON.parse(read(dir, 'content', 'projects', 'hidden', 'locked.json'));
  assert.strictEqual(sealed.kind, 'site');
  assert.strictEqual(sealed.base, 'https://bucket.example/hidden/');
  assert.ok(!exists(dir, 'content', 'projects', 'hidden', 'sealed'), 'with --out, nothing sealed is put in the repository');
  const names = fs.readdirSync(out);
  assert.ok(names.every(n => /^[0-9a-f]{32}$/.test(n)), 'no file names leak');
  const opened = await lock.openSite(sealed, 'correct horse', id => fs.readFileSync(path.join(out, id)));
  assert.strictEqual(opened.manifest.title, 'Hidden Site');
  assert.deepStrictEqual([...await opened.file('art/chapter-one.png')], [1, 2, 3]);
  await assert.rejects(lock.openSite(sealed, 'wrong horse', () => null));
  make(dir);
  assert.match(read(dir, 'out', 'o', 'hidden', 'index.html'), /data-kind="site"/);
  assert.ok(exists(dir, 'out', 'o', 'hidden', 'lock-sw.js'));
});
