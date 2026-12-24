#!/usr/bin/env node
'use strict';
// Survey: a one-page profile of a corpus, made from its wrapper (names, sizes, dates, headers, columns)
// before anyone reads it. No model, nothing written. See docs/still.md, "Large corpora".
//   node bin/survey.js <folder | file.csv | file.jsonl | file.json | file.tgz | file.zip> [--sample 8] [--seed 1]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { execFileSync } = require('child_process');

const argv = process.argv.slice(2), opt = { sample: 8, seed: 1 }, args = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = Number(argv[++i]); else args.push(argv[i]); }
const src = args[0];
const say = (s = '') => console.log(s);
const size = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? Math.round(n / 1e3) + ' KB' : n + ' B');
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const top = (o, n = 8) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return e.slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ') + (e.length > n ? `, and ${e.length - n} more` : ''); };
let seed = opt.seed; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const TEXT = /\.(md|txt|html?|json|jsonl|csv|tsv|xml|tex|js|py|css|yml|yaml)$/i;

// Columns or header fields: how often filled, what they look like, whether they repeat.
function fields() {
  const F = {}; let rows = 0;
  const kind = (v) => (v === null || v === undefined || v === '' ? null : Array.isArray(v) ? 'list' : typeof v === 'object' ? 'object' : /^-?\d+(\.\d+)?$/.test(v) ? 'number' : /^\d{4}-\d\d(-\d\d)?/.test(v) ? 'date' : /^https?:/.test(v) ? 'address' : typeof v === 'boolean' || /^(true|false)$/i.test(v) ? 'yes/no' : 'text');
  return {
    add(o) { rows++; for (const [k, v] of Object.entries(o)) { const f = (F[k] = F[k] || { n: 0, kinds: {}, seen: new Map(), max: 0 }); const t = kind(v); if (!t) continue; f.n++; bump(f.kinds, t); const s = typeof v === 'object' ? JSON.stringify(v) : String(v); f.max = Math.max(f.max, s.length); if (f.seen.size < 5000 || f.seen.has(s)) f.seen.set(s, (f.seen.get(s) || 0) + 1); } },
    show() {
      say(`\n${rows} records, ${Object.keys(F).length} fields:`);
      for (const [k, f] of Object.entries(F).sort((a, b) => b[1].n - a[1].n).slice(0, 30)) {
        const many = f.seen.size >= 5000, uniq = f.seen.size === f.n, few = f.seen.size <= 12;
        const eg = few ? 'values: ' + top(Object.fromEntries([...f.seen].map(([a, b]) => [a.slice(0, 30), b])), 6) : 'e.g. ' + [...f.seen.keys()][0].replace(/\s+/g, ' ').slice(0, 60);
        say(`- ${k}: ${Math.floor((100 * f.n) / rows)}% filled, ${Object.keys(f.kinds).join('/')}, ${many ? 'over 5000' : f.seen.size} distinct${uniq ? ' (could be a key)' : ''}, longest ${f.max}; ${eg}`);
      }
    },
  };
}
function csv(line, sep) { const out = []; let c = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"' && line[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(c); c = ''; } else c += ch; } out.push(c); return { out, open: q }; }

function cost(chars) {
  const t = Math.ceil(chars / 4);
  say(`\nTo read it all: about ${t.toLocaleString('en')} tokens. ${t < 30000 ? 'Small enough to read, or to distil whole.' : t < 5e6 ? 'Do not read it in a thread: script it from the fields above, and distil only what rules cannot settle.' : 'Too large even for Haiku end to end: script it, and use a model only on a sample and on exceptions.'}`);
}

function listing(names) {   // [{name, size, date}]
  const ext = {}, by = {}, yr = {}, dir = {}; let total = 0;
  for (const f of names) { const e = path.extname(f.name).toLowerCase() || '(none)'; bump(ext, e); bump(by, e, f.size); total += f.size; if (f.date) bump(yr, f.date.slice(0, 4)); bump(dir, path.dirname(f.name).split('/').slice(0, 2).join('/')); }
  say(`${names.length} files, ${size(total)}`);
  say('Kinds: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([e, n]) => `${e} ${ext[e]} files ${size(n)}`).join(', '));
  say('Folders: ' + top(dir)); if (Object.keys(yr).length) say('File dates: ' + top(yr));
  const s = names.map((f) => f.size).sort((a, b) => a - b), at = (p) => size(s[Math.floor(p * (s.length - 1))] || 0);
  say(`Sizes: middle ${at(0.5)}, nine in ten under ${at(0.9)}, largest ${[...names].sort((a, b) => b.size - a.size).slice(0, 3).map((f) => `${f.name} (${size(f.size)})`).join(', ')}`);
}
// A spread sample: by size, so the odd ends are seen as well as the middle.
function spread(list, n) { const s = [...list].sort((a, b) => a.size - b.size); return Array.from({ length: Math.min(n, s.length) }, (_, i) => s[Math.min(s.length - 1, Math.floor((i + rnd()) * s.length / Math.min(n, s.length)))]); }

function folder(root) {
  const all = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'node_modules' || e.name === '.git') continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile()) { const st = fs.statSync(p); all.push({ name: path.relative(root, p), size: st.size, date: st.mtime.toISOString() }); } } })(root);
  listing(all);
  const hashes = {}, F = fields(), shapes = {}; let chars = 0, heads = 0, bad = [];
  for (const f of all) {
    if (!TEXT.test(f.name)) continue; chars += f.size; if (f.size > 5e6) continue;
    const t = fs.readFileSync(path.join(root, f.name), 'utf8'), h = crypto.createHash('md5').update(t).digest('hex'); (hashes[h] = hashes[h] || []).push(f.name);
    if (t.includes('\uFFFD')) bad.push(f.name);
    const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(t);
    if (m) { heads++; const o = {}; for (const l of m[1].split('\n')) { const k = /^([\w-]+):\s*(.*)$/.exec(l); if (k) o[k[1]] = k[2].replace(/^["']|["']$/g, ''); } F.add(o); }
    const body = m ? t.slice(m[0].length) : t;
    if (/<(p|div|span|br|table|a )/i.test(body)) bump(shapes, 'holds HTML'); if (/!\[|<img/i.test(body)) bump(shapes, 'holds pictures'); if (/&(amp|nbsp|#\d+|quot);/.test(body)) bump(shapes, 'holds entities'); if (/\r\n/.test(t)) bump(shapes, 'Windows line ends'); if (!body.trim()) bump(shapes, 'empty body'); if (/^\s*\|.*\|/m.test(body)) bump(shapes, 'holds tables');
  }
  const dup = Object.values(hashes).filter((x) => x.length > 1);
  if (heads) F.show();
  say(`\nTraits: ${top(shapes) || 'none noted'}; ${dup.length} sets of identical files${dup[0] ? ` (e.g. ${dup[0].slice(0, 2).join(' = ')})` : ''}; ${bad.length} files with broken characters${bad[0] ? ` (e.g. ${bad[0]})` : ''}`);
  say(`\nA spread sample to open first: ${spread(all.filter((f) => TEXT.test(f.name)), opt.sample).map((f) => `"${f.name}" (${size(f.size)})`).join(', ')}`);
  cost(chars);
}

async function lines(file, each) { let n = 0; for await (const l of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) { await each(l, n++); } }

(async () => {
  if (!src) { say('usage: node bin/survey.js <folder | .csv | .tsv | .jsonl | .json | .tgz | .zip>'); process.exitCode = 1; return; }
  const st = fs.statSync(src); say(`# Survey of ${path.basename(path.resolve(src))}\n`);
  if (st.isDirectory()) return folder(src);
  const e = src.toLowerCase(), F = fields();
  if (/\.(tgz|tar\.gz|tar|zip)$/.test(e)) {   // the table of contents only: nothing is unpacked
    const zip = e.endsWith('.zip'), out = execFileSync(zip ? 'unzip' : 'tar', zip ? ['-l', '--', path.resolve(src)] : ['-tvf', path.resolve(src)], { encoding: 'utf8', maxBuffer: 1 << 30 });
    const names = out.split('\n').map((l) => { const m = zip ? /^\s*(\d+)\s+([\d-]+)\s+[\d:]+\s+(.+[^/])$/.exec(l) : /^-\S+\s+\S+\s+(\d+)\s+(\S+)\s+\S+\s+(.+)$/.exec(l); return m && { size: +m[1], date: /^\d{4}/.test(m[2]) ? m[2] : m[2].replace(/(\d\d)-(\d\d)-(\d{4})/, '$3-$1-$2'), name: m[3] }; }).filter(Boolean);
    say(`An archive of ${size(st.size)}; read from its table of contents, not unpacked.`); return listing(names);
  }
  say(size(st.size)); const bad = []; const res = [];
  const keep = (o, n) => { F.add(o); if (res.length < 3) res.push(o); else if (rnd() < 3 / (n + 1)) res[Math.floor(rnd() * 3)] = o; };
  if (/\.(jsonl|ndjson)$/.test(e)) await lines(src, (l, n) => { if (!l.trim()) return; try { keep(JSON.parse(l), n); } catch { bad.push(n + 1); } });
  else if (/\.(csv|tsv)$/.test(e)) { const sep = e.endsWith('tsv') ? '\t' : ','; let head, held = ''; await lines(src, (l, n) => { const { out, open } = csv(held + l, sep); if (open) { held += l + '\n'; return; } held = ''; if (!head) { head = out; return; } if (out.length !== head.length) bad.push(n + 1); else keep(Object.fromEntries(head.map((k, i) => [k, out[i]])), n); }); if (held) bad.push('the end (an open quote)'); }
  else if (e.endsWith('.json')) { const j = JSON.parse(fs.readFileSync(src, 'utf8')); let list = Array.isArray(j) ? j : null; if (!list) { const k = Object.keys(j).find((x) => Array.isArray(j[x])); say('Top keys: ' + Object.keys(j).slice(0, 20).join(', ')); list = k ? j[k] : Object.values(j).filter((v) => v && typeof v === 'object'); if (k) say(`Records taken from "${k}"`); } list.forEach((o, n) => keep(o && typeof o === 'object' ? o : { value: o }, n)); }
  else { say('Plain text: distil it with bin/still.js'); return cost(st.size); }
  F.show(); if (bad.length) say(`\n${bad.length} lines do not parse, first at ${bad.slice(0, 5).join(', ')}`);
  say('\nThree records, drawn at random:'); for (const r of res) say('- ' + JSON.stringify(r).slice(0, 300)); cost(st.size);
})().catch((e) => { console.error('survey: ' + e.message); process.exit(1); });
