#!/usr/bin/env node
'use strict';
// The Still, from the command line. See docs/still.md.
//   node bin/still.js brief "T-40 search paging" [paths] [--budget 3000]   a reading pack; no model
//   node bin/still.js run   [paths]     distil whatever changed, with Haiku through Claude Code
//   node bin/still.js plan  [paths]     write what waits as batch files, for a Haiku helper to answer
//   node bin/still.js take  <batch> <answers> [...]    check the answers and keep them
//   node bin/still.js stats [paths]     what is distilled, what waits, what passes whole
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../lib/still');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2), opt = {}, args = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else args.push(argv[i]); }
const cmd = args.shift();
const store = path.resolve(opt.store || process.env.STILL || path.join(ROOT, '..', 'still'));
const still = S.open(store);
const BATCH = Number(opt.batch || 60000);   // characters: about 15,000 tokens, well under Haiku's 100,000 price step
const DEFAULT = ['docs', 'AGENTS.md', 'lib', 'bin', 'theme', 'worker'].filter((p) => fs.existsSync(path.join(ROOT, p)));
const pick = (a) => (a.length ? a.map((p) => path.relative(ROOT, path.resolve(p))) : DEFAULT);

function batches(cells) {
  const out = []; let cur = [], n = 0;
  for (const c of cells) { if (cur.length && (n + c.text.length > BATCH || cur.length >= 30)) { out.push(cur); cur = []; n = 0; } cur.push(c); n += c.text.length; }
  if (cur.length) out.push(cur);
  return out;
}
function parse(s) { const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0) throw new Error('no JSON in the answer'); return JSON.parse(s.slice(a, b + 1)); }
function report(r) { console.log(`kept ${r.kept}, of them ${r.whole} whole; refused ${r.refused.length}`); for (const x of r.refused.slice(0, 8)) console.log(`  ${x.title}: ${x.why}`); }

function haiku(cells) {
  return new Promise((ok, no) => {
    const p = spawn('claude', ['-p', '--model', 'haiku', '--effort', 'low', '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--system-prompt', S.PROMPT, '--output-format', 'json'], { stdio: ['pipe', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; });
    p.on('error', (e) => no(e.code === 'ENOENT' ? new Error('Claude Code is not installed here (no `claude` command); use plan and take instead') : e));
    p.on('close', () => { try { const r = JSON.parse(out); if (r.is_error) throw new Error(r.result); ok(parse(r.result)); } catch (e) { no(e); } });
    p.stdin.end(JSON.stringify({ cells: cells.map((c, k) => ({ id: k + 1, title: c.title, text: c.text })) }));
  });
}

async function run(paths) {
  for (let level = 1; level <= 8; level++) {
    const { waiting } = S.survey(still, ROOT, paths);
    if (!waiting.length) return console.log('nothing waits');
    const bs = batches(waiting);
    console.log(`level ${level}: ${waiting.length} passages, about ${S.tokens(waiting.reduce((n, c) => n + c.text.length, 0))} tokens, ${bs.length} batches`);
    let i = 0;
    await Promise.all([0, 1, 2, 3].map(async () => { while (i < bs.length) { const b = bs[i++]; report(S.take(still, b, await haiku(b))); } }));
  }
}

(async () => {
  if (cmd === 'brief') {
    const ask = args.shift(); if (!ask) throw new Error('brief needs the task in quotes');
    const t = Date.now(), r = S.brief(still, ROOT, pick(args), ask, Number(opt.budget || 3000));
    console.log(r.text); console.error(`about ${r.spent} tokens, ${r.hits} sections matched, ${Date.now() - t} ms`);
  } else if (cmd === 'run') await run(pick(args));
  else if (cmd === 'plan') {
    const dir = path.resolve(opt.out || path.join(store, 'batches')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const { waiting } = S.survey(still, ROOT, pick(args)), bs = batches(waiting);
    fs.writeFileSync(path.join(dir, 'PROMPT.md'), S.PROMPT);
    bs.forEach((b, i) => fs.writeFileSync(path.join(dir, `batch-${String(i + 1).padStart(2, '0')}.json`), JSON.stringify({ cells: b.map((c, k) => ({ id: k + 1, hash: c.id, title: c.title, text: c.text })) }, null, 1)));
    console.log(`${waiting.length} passages wait, about ${S.tokens(waiting.reduce((n, c) => n + c.text.length, 0))} tokens, in ${bs.length} batches at ${dir}`);
  } else if (cmd === 'take') {
    for (let i = 0; i + 1 < args.length; i += 2) report(S.take(still, JSON.parse(fs.readFileSync(args[i], 'utf8')).cells.map((c) => ({ ...c, id: c.hash })), parse(fs.readFileSync(args[i + 1], 'utf8'))));
  } else if (cmd === 'stats') {
    const { files, dirs, waiting } = S.survey(still, ROOT, pick(args)), k = {}, whole = {}; let src = 0, out = 0, n = 0;
    for (const f of files) for (const s of f.parts) {
      n++; const c = still.get(s.hash), t = S.said(still, s.hash, s.text); if (t === null) continue;
      src += s.text.length; out += t.length; k[c && c.kind || 'short'] = (k[c && c.kind || 'short'] || 0) + 1;
      if (c && c.whole) { const w = c.whole.split(':')[0]; whole[w] = (whole[w] || 0) + 1; }
    }
    console.log(JSON.stringify({ files: files.length, folders: dirs.length, sections: n, waiting: waiting.length, tokens: S.tokens(src), distilled: S.tokens(out), kinds: k, whole }, null, 1));
  } else { console.log('usage: still brief "task" | run | plan | take <batch> <answers> | stats   (docs/still.md)'); process.exitCode = 1; }
})().catch((e) => { console.error('still: ' + e.message); process.exit(1); });
