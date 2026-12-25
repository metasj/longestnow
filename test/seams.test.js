'use strict';
// Seams: what the feature registry (lib/features/) promises the frame and the build.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { slot, all, commands } = require('../lib/features');

const theme = path.join(__dirname, '..', 'theme');

test('every asset a feature names is a file in theme/', () => {
  for (const file of slot.assets) assert.ok(fs.existsSync(path.join(theme, file)), file);
});

test('every stylesheet and script a feature puts on the pages is also copied there', () => {
  for (const { file } of [...slot.styles, ...slot.scripts]) assert.ok(file === 'style.css' || slot.assets.includes(file), file);
});

test('no two entries in one slot claim the same place', () => {
  for (const name of ['nav', 'styles', 'scripts']) {
    const at = slot[name].map(entry => entry.at);
    assert.strictEqual(new Set(at).size, at.length, `${name}: ${at.join(' ')}`);
  }
});

test('each command belongs to one feature', () => {
  assert.strictEqual(all.flatMap(f => Object.keys(f.commands || {})).length, Object.keys(commands).length);
});
