#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { buildIndex, paths } = require('../lib/core');
const { emit } = require('../lib/render');
const puzzles = require('../lib/puzzles');
const ops = require('../lib/ops');
const search = require('../lib/search');
const random = require('../lib/random');
const riddles = require('../lib/riddles');
const projects = require('../lib/projects');
const barn = require('../lib/barn');
const updates = require('../lib/updates');
const years = require('../lib/years');

const HOME = path.join(__dirname, '..');
const DIR = process.env.TLN_DIR || HOME;
const OUT = process.env.TLN_OUT || path.join(DIR, 'out');
const THEME = path.join(HOME, 'theme');

const previewOf = dir => path.join(dir, '.preview');

// Write a whole site into a fresh folder, then swap it into place, so no reader meets a half-written page.
function publishFolder(target, fill) {
  const next = target + '.next', old = target + '.old';
  fs.rmSync(next, { recursive: true, force: true });
  fs.mkdirSync(next, { recursive: true });
  fill(next);
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(target)) fs.renameSync(target, old);
  fs.renameSync(next, target);
  fs.rmSync(old, { recursive: true, force: true });
}

// Things every copy of the site carries besides its pages.
function extras(dir, folder, opts = {}) {
  projects.copyFiles(projects.load(dir, opts), folder, { gate: opts.gate });
  barn.copyFiles(barn.load(dir), folder);
  const media = path.join(paths(dir).content, 'media');
  if (fs.existsSync(media)) fs.cpSync(media, path.join(folder, 'media'), { recursive: true });
  // A handful of puzzles with their answers in the open, so the comment form can be tried where no service runs.
  const rnd = puzzles.seeded(2026);
  const samples = ['odd', 'peak', 'saddle', 'cube', 'spark', 'spark', 'peak', 'cube', 'odd', 'saddle', 'word', 'word', 'word', 'word', 'word', 'word'].map(kind => puzzles.sample(rnd, kind));
  fs.writeFileSync(path.join(folder, 'assets', 'puzzles.json'), JSON.stringify(samples));
  // The note to agents travels with the site, at /agents.md.
  for (const base of [dir, HOME]) {
    const agents = path.join(base, 'AGENTS.md');
    if (fs.existsSync(agents)) { fs.copyFileSync(agents, path.join(folder, 'agents.md')); break; }
  }
  // Doors: a markdown twin of every page, llms.txt and robots.txt (lib/doors.js).
  require('../lib/doors').write(dir, folder);
}

// The public site leaves drafts out. A second copy, with drafts in, is kept beside it for editors.
function build(dir = DIR, out = OUT, opts = {}) {
  const started = Date.now();
  const result = buildIndex(dir, opts);
  riddles.open(dir);   // Colophon riddles are written once and kept (lib/riddles.js)
  publishFolder(out, folder => { emit(result, folder, THEME, { projects: projects.load(dir), barn: barn.load(dir), years: years.load(dir) }); extras(dir, folder, { gate: result.index.site.gate }); search.write(result, folder, dir);
    // Drafts are not part of the public site, but the Trowel's Drafts list needs their names and files (the repository is public anyway).
    fs.writeFileSync(path.join(folder, 'drafts.json'), JSON.stringify(result.vault.posts.filter(p => p.status !== 'published').map(p => ({ id: p.id, title: p.title, type: p.type, date: String(p.date || '').slice(0, 10), source: `content/${p.file.split(path.sep).join('/')}` })))); random.write(result, folder, dir); });
  publishFolder(previewOf(dir), folder => {
    const preview = buildIndex(dir, { ...opts, drafts: true });
    emit(preview, folder, THEME, { service: '../', projects: projects.load(dir, { drafts: true }), barn: barn.load(dir), years: years.load(dir) }); extras(dir, folder, { drafts: true });
    search.write(preview, folder, dir); random.write(preview, folder, dir);
  });
  riddles.save();
  if (!opts.quiet) {
    const s = result.stats;
    console.log(`built ${s.pages} pages (${s.rebuilt} rendered, ${s.cached} from cache), ${result.index.redirects.length} redirects, ${Date.now() - started} ms`);
  }
  return result;
}

const USAGE = `usage:
  tln build [--no-cache]
  tln serve [--port 8080] [--admin <name>]            build, then serve; --admin makes that account an admin
  tln new "Title" [--type note]                      posts start as drafts; notes are live at once
  tln publish <page>
  tln rename <page> --title "New title" [--slug new-address]
  tln adopt <folder> [--base 2000] [--type post]     take in a folder of markdown, remembering its source
  tln sources <folder>                               which adopted pages have changed upstream, or here
  tln write <page> <file> --agent <name>             an LLM edit; hand-kept sections are enforced
  tln lock <folder> [--short name] [--password ...]  seal a private folder as a password-locked project
       [--title ...] [--out dir --base url]          a web folder (index.html): its sealed files elsewhere, e.g. R2
  tln barn [folder]                                  carry the barn folder (default ../barn) into content/barn, then build
  tln updates [--since 2026-12-18] [--until ...]     draft a site update for each day with commits a reader would notice
  tln years                                          give each archive year without a line one from its posts (content/years.json)
  tln user <name> [--roles admin,reviewer,author,editor] [--password ...]

  <page> may be a title, an address such as w/mulch, or a number.`;

function parseArgs(args) {
  const flags = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) flags._.push(args[i]);
    else if (args[i + 1] && !args[i + 1].startsWith('--')) flags[args[i].slice(2)] = args[++i];
    else flags[args[i].slice(2)] = true;
  }
  return flags;
}

const commands = {
  build: flags => build(DIR, OUT, { noCache: !!flags['no-cache'] }),

  // Builds, then serves. With --admin <name>, makes that account an admin first, and if it is new
  // prints a password for it once. This is the only step a first run needs after installing.
  serve(flags) {
    if (typeof flags.admin === 'string') {
      const users = require('../lib/accounts').openAccounts(DIR);
      if (!users.get(flags.admin)) {
        const password = require('crypto').randomBytes(9).toString('base64url');
        users.create(flags.admin, { password });
        console.log(`made the account "${flags.admin}" with the password ${password}  (shown once; change it on the account page)`);
      }
      users.setRoles(flags.admin, ['admin']);
    }
    build();
    const port = Number(flags.port || process.env.PORT || 8080);
    const { createService } = require('../lib/service');
    createService({ dir: DIR, out: OUT, preview: previewOf(DIR), build: () => build(DIR, OUT, { quiet: true }) })
      .listen(port, () => console.log(`http://localhost:${port}/`));
  },

  new(flags, title) {
    const made = ops.create(DIR, title, { type: flags.type });
    console.log(`${made.status === 'draft' ? 'drafted' : 'created'}: content/${made.file}`);
    build();
  },

  publish(flags, page) { ops.publish(DIR, page); build(); },

  rename(flags, page) {
    const r = ops.rename(DIR, page, { ...flags, via: 'cli' });
    console.log(`"${r.from.title}" is now "${r.to.title}" at /${r.to.slug}/; ${r.rewritten} link(s) rewritten`);
    build();
  },

  adopt(flags, folder) {
    for (const r of ops.adopt(DIR, folder, { base: Number(flags.base || 9000), type: flags.type })) {
      console.log(r.skipped ? `skipped "${r.title}": ${r.skipped}` : `adopted "${r.title}"`);
    }
    build();
  },

  sources(flags, folder) {
    for (const s of ops.checkSources(DIR, folder)) console.log(`${s.state.padEnd(38)} ${s.title}  (${s.source})`);
  },

  write(flags, page, file) {
    ops.saveBody(DIR, page, fs.readFileSync(file, 'utf8'), { by: flags.agent || 'cli', agent: !!flags.agent, via: flags.agent ? 'agent' : 'cli' });
    build();
  },

  // Seal a project from a private folder behind a password (lib/lock.js), then build.
  lock(flags, source) {
    if (!source) throw new Error('usage: tln lock <folder> [--short name] [--password ...]');
    return require('../lib/lock').lock(DIR, source, {
      short: typeof flags.short === 'string' ? flags.short : undefined,
      password: typeof flags.password === 'string' ? flags.password : undefined,
      title: typeof flags.title === 'string' ? flags.title : undefined,
      base: typeof flags.base === 'string' ? flags.base : undefined,
      out: typeof flags.out === 'string' ? flags.out : undefined,
    }).then(r => { console.log(`locked ${r.short} into ${path.relative(DIR, r.target)}${r.files ? ` (${r.files} files, ${Math.round(r.bytes / 1e6)} MB, in ${r.sealedDir}: ${r.sealed} sealed now, ${r.unchanged} unchanged, ${r.cleared} old ones cleared)` : ''}; the password is kept in data/locks.json`); build(); });
  },

  // The Barn: mirror the keeper's barn folder into content/barn/ (lib/barn.js), then build.
  barn(flags, from) {
    const r = barn.sync(DIR, from ? path.resolve(from) : undefined);
    console.log(`barn: ${r.files} files, ${r.copied} copied, ${r.removed} removed`);
    for (const l of r.left) console.log(`  left behind: ${l.path} (${l.why})`);
    build();
  },

  // Site updates: draft content/updates/<day>.md from the day's commits (lib/updates.js), for a person or agent to polish.
  updates(flags) {
    for (const d of updates.draft(DIR, { since: flags.since, until: flags.until })) console.log(`${d.written ? 'drafted' : 'kept   '} content/updates/${d.day}.md  (${d.commits} commit(s))`);
  },

  // Year lines: write down a line for each year that has none yet (lib/years.js), then build.
  years() {
    const added = years.keep(DIR, buildIndex(DIR).index);
    for (const a of added) console.log(`${a.year}: ${a.line}`);
    if (!added.length) console.log('every year has its line');
    build();
  },

  user(flags, name) {
    const users = require('../lib/accounts').openAccounts(DIR);
    const password = typeof flags.password === 'string' ? flags.password : undefined;
    if (!users.get(name)) users.create(name, { password });
    else if (password) users.setPassword(name, password);
    if (typeof flags.roles === 'string') users.setRoles(name, flags.roles.split(','));
    console.log(`${name}: roles ${users.get(name).roles.join(', ') || 'none'}`);
  },
};

if (require.main === module) {
  const flags = parseArgs(process.argv.slice(2));
  const [name, ...rest] = flags._;
  if (!commands[name]) console.log(USAGE);
  else {
    const fail = err => { console.error(`error: ${err.message}`); process.exit(1); };
    try { Promise.resolve(commands[name](flags, ...rest)).catch(fail); }
    catch (err) { fail(err); }
  }
}

module.exports = { build, previewOf, THEME };
