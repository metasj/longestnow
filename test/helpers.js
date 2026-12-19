'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { build } = require('../bin/tln');
const ROOT = path.join(__dirname, '..');
// The tests read a frozen sample of their own, never the working content folder, so that whatever
// is written or commented on the real site cannot change what they count.
const SAMPLE = path.join(__dirname, 'sample');

// A throwaway copy of the sample, so a test can rename, edit and delete freely.
function site() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tln-'));
  fs.cpSync(path.join(SAMPLE, 'content'), path.join(dir, 'content'), { recursive: true });
  fs.copyFileSync(path.join(SAMPLE, 'site.json'), path.join(dir, 'site.json'));
  return dir;
}
const make = dir => build(dir, path.join(dir, 'out'), { quiet: true });
const page = (index, id) => index.posts.find(p => p.id === String(id));
const read = (dir, ...rel) => fs.readFileSync(path.join(dir, ...rel), 'utf8');
const exists = (dir, ...rel) => fs.existsSync(path.join(dir, ...rel));
module.exports = { site, make, page, read, exists, ROOT };
