#!/usr/bin/env node
'use strict';
// Tidy: the common cleaning jobs, as steps in a chain. It never writes over its source, and it says
// what it changed and what it could not. See docs/still.md, "Large corpora".
//   node bin/tidy.js text,entities,dates <in> <out> [--limit 20]
//     in and out: two folders of text files, or two .jsonl files, or .csv to .jsonl
//   Steps: text      Unicode NFC, Unix line ends, no trailing or odd spaces, no control characters
//          entities  &amp; and the like become the characters they stand for
//          tags      drop HTML tags, keep links and emphasis as markdown
//          dates     header or record fields named date, created, updated, published become YYYY-MM-DD
//          dedupe    leave out exact repeats (after the steps before it)
//   --limit n   try the first n only: look at the report, then run it on the rest
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', eacute: 'é' };
const DATE = /^(date|created|updated|published)(_at)?$/i;
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function iso(v) {   // null when it cannot be sure: 03/04/2012 could be either month
  let m; const p = (y, a, b) => (a >= 1 && a <= 12 && b >= 1 && b <= 31 ? `${y}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}` : null);
  if ((m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v))) return p(m[1], +m[2], +m[3]);
  if ((m = /^(?:\w+,? )?([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})/.exec(v))) return p(m[3], MON.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  if ((m = /^(?:\w+,? )?(\d{1,2}) ([A-Za-z]{3})[a-z]*\.?,? (\d{4})/.exec(v))) return p(m[3], MON.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v))) { if (+m[1] > 12) return p(m[3], +m[2], +m[1]); if (+m[2] > 12 || m[1] === m[2]) return p(m[3], +m[1], +m[2]); }
  return null;
}
const STEP = {
  text: (s) => s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b\ufeff]/g, '').replace(/[ \t]+$/gm, (m, at, all) => (/^ {2,}$/.test(m) && at && all[at - 1] !== '\n' ? '  ' : '')),
  entities: (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, k) => { if (k[0] !== '#') return Object.hasOwn(ENT, k) ? ENT[k] : m; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : m; }),
  tags: (s) => s.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)').replace(/<\/?(b|strong)>/gi, '**').replace(/<\/?(i|em)>/gi, '*').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/\n{3,}/g, '\n\n'),
};
function csvRows(t) { const rows = [[]]; let c = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"' && !c) q = true; else if (ch === ',') { rows.at(-1).push(c); c = ''; } else if (ch === '\n') { rows.at(-1).push(c.replace(/\r$/, '')); c = ''; rows.push([]); } else c += ch; } if (c || rows.at(-1).length) rows.at(-1).push(c); return rows.filter((r) => r.length > 1 || r[0]); }

function main(argv) {
  const opt = {}, args = []; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else args.push(argv[i]); }
  const [chain, src, dst] = args; if (!dst) throw new Error('usage: node bin/tidy.js text,entities,tags,dates,dedupe <in> <out> [--limit n]');
  const steps = chain.split(','); for (const s of steps) if (!STEP[s] && s !== 'dates' && s !== 'dedupe') throw new Error('no such step: ' + s);
  const a = path.resolve(src), b = path.resolve(dst); if (b === a || b.startsWith(a + path.sep) || a.startsWith(b + path.sep)) throw new Error('the output must be somewhere other than the source');
  if (fs.existsSync(b)) throw new Error(dst + ' already exists; name a new place');
  const count = {}, eg = {}, odd = [], seen = new Map(); let read = 0, wrote = 0;
  const note = (s, name, was, is) => { count[s] = (count[s] || 0) + 1; if (!eg[s]) { let i = 0; while (was[i] === is[i]) i++; eg[s] = `${name}: ${JSON.stringify(was.slice(Math.max(0, i - 20), i + 30))} became ${JSON.stringify(is.slice(Math.max(0, i - 20), i + 30))}`; } };
  const clean = (s, name) => { for (const k of steps) if (STEP[k]) { const t = STEP[k](s); if (t !== s) note(k, name, s, t); s = t; } return s; };
  const dated = (v, name) => { const d = iso(String(v)); if (!d) { odd.push({ name, why: 'unsure of the date', value: v }); return v; } if (d !== v) note('dates', name, String(v), d); return d; };
  const repeat = (s, name) => { if (!steps.includes('dedupe')) return false; const h = crypto.createHash('md5').update(s).digest('hex'); if (seen.has(h)) { count.dedupe = (count.dedupe || 0) + 1; odd.push({ name, why: 'repeats ' + seen.get(h) }); return true; } seen.set(h, name); return false; };
  const limit = Number(opt.limit || Infinity);

  if (fs.statSync(a).isDirectory()) {
    const list = fs.readdirSync(a, { recursive: true }).filter((f) => /\.(md|txt|html?)$/i.test(f)).sort();
    for (const f of list.slice(0, limit)) {
      read++; const raw = fs.readFileSync(path.join(a, f)), t = raw.toString('utf8'); if (t.includes('\uFFFD')) odd.push({ name: f, why: 'broken characters: not UTF-8, or damaged before now' });
      const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(t); let head = m ? m[0] : '', body = clean(t.slice(head.length), f);
      if (steps.includes('dates')) head = head.replace(/^(\w+):[ \t]*(["']?)([^"'\n]+)\2[ \t]*$/gm, (l, k, q, v) => (DATE.test(k) ? `${k}: ${q}${dated(v.trim(), f)}${q}` : l));
      if (repeat(body, f)) continue;
      const o = path.join(b, f); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, head + body); wrote++;
    }
  } else {
    const t = fs.readFileSync(a, 'utf8'); let rows;
    if (/\.csv$/i.test(a)) { const [head, ...r] = csvRows(t); rows = r.map((x, i) => { if (x.length !== head.length) { odd.push({ name: 'row ' + (i + 2), why: `${x.length} columns, not ${head.length}` }); return null; } return Object.fromEntries(head.map((k, j) => [k, x[j]])); }); } else rows = t.split('\n').map((l, i) => { if (!l.trim()) return undefined; try { return JSON.parse(l); } catch { odd.push({ name: 'line ' + (i + 1), why: 'does not parse' }); return null; } }).filter((x) => x !== undefined);
    const out = []; for (const [i, r] of rows.slice(0, limit).entries()) { read++; if (!r) continue; const name = 'record ' + (i + 1); for (const k of Object.keys(r)) if (typeof r[k] === 'string') { r[k] = clean(r[k], name); if (steps.includes('dates') && DATE.test(k) && r[k]) r[k] = dated(r[k], name); } const s = JSON.stringify(r); if (!repeat(s, name)) { out.push(s); wrote++; } }
    fs.mkdirSync(path.dirname(b), { recursive: true }); fs.writeFileSync(b, out.join('\n') + '\n');
  }
  console.log(`read ${read}, wrote ${wrote}`); for (const s of steps) console.log(`- ${s}: ${count[s] || 0} changed${eg[s] ? '; ' + eg[s] : ''}`);
  if (odd.length) { const f = b.replace(/\.\w+$/, '') + '.exceptions.jsonl'; fs.writeFileSync(f, odd.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(`${odd.length} exceptions, for Haiku or a person: ${f}`); }
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error('tidy: ' + e.message); process.exit(1); } }
module.exports = { iso, STEP, csvRows, main };
