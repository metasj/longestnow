#!/usr/bin/env node
'use strict';
// Remake the essay selector (lib/random.js): weigh every post again by its comments and backlinks, and keep
// the list in content/essay-selector.json. Meant for every few months; the build uses whatever is there.
const path = require('path');
const { buildIndex } = require('../lib/core');
const random = require('../lib/random');
const dir = process.argv[2] || path.join(__dirname, '..');
const sel = random.pass(buildIndex(dir).index);
random.store(dir, sel);
const counts = Object.values(sel.weights).reduce((m, w) => (m[w] = (m[w] || 0) + 1, m), {});
console.log(`essay selector: ${Object.keys(sel.weights).length} posts, ${sel.essay_selector.length} entries; posts by weight ${JSON.stringify(counts)}`);
