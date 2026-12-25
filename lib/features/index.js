'use strict';
// The feature registry. Every other file in this folder is one feature, found by name: to add a feature,
// add a file, and no shared list needs a line. All of these parts are optional:
//
//   order      when its pages, copy and after run, against other features (default 500; ties by file name)
//   boot       a script line set in every page's head
//   above      (url, page, root) => html set at the top of every page's heading
//   nav        [{ at, html(site, root) }]      sidebar links, in order of `at`
//   styles     [{ at, file }]                  stylesheets from theme/, in every head
//   scripts    [{ at, file, defer }]           scripts from theme/, at the foot of every page
//   assets     ['name']                        files from theme/ copied to assets/
//   load       (dir, { drafts }) => data       kept as site.data.<file name>
//   pages      (site)                          writes its own pages with site.shell and site.write
//   copy       ({ dir, home, folder, data, gate })     puts files beside the pages, in both copies of the site
//   after      ({ dir, result, folder, drafts })       runs once a copy is whole
//   open, close (dir)                          before and after a whole build
//   commands   { name({ dir, build }, flags, ...args) } with `usage` lines for tln
const fs = require('fs');

const all = fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'index.js').sort()
  .map(f => ({ name: f.slice(0, -3), order: 500, ...require(`./${f}`) }))
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

const gather = key => all.flatMap(f => f[key] || []);
const byAt = key => gather(key).sort((a, b) => a.at - b.at);
const slot = { boot: gather('boot'), above: gather('above'), nav: byAt('nav'), styles: byAt('styles'), scripts: byAt('scripts'), assets: [...new Set(gather('assets'))] };

const commands = Object.assign({}, ...all.map(f => f.commands || {}));
const usage = gather('usage');

const run = (hook, arg) => { for (const f of all) if (f[hook]) f[hook](arg); };
const load = (dir, opts = {}) => Object.fromEntries(all.filter(f => f.load).map(f => [f.name, f.load(dir, opts)]));

module.exports = { all, slot, commands, usage, run, load };
