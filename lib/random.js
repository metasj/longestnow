'use strict';
// Random: where the sidebar's die lands. One throw in five (a 1 or a 2 on a ten-sided die) opens a wiki page,
// all of them alike. The rest open an essay, drawn from the essay selector: a list of post numbers in which
// each post appears W times, its weight, and the weight grows with its conversation C, the approved comments
// and backlinks it has gathered:
//     C = 0  ->  W = 1          C in 1..4  ->  W = C + 2          C > 4  ->  W = ceil(5 + ln C)
// The selector is a one-time pass, kept in content/essay-selector.json and remade every few months with
// node bin/essay-selector.js. A post written since the last pass counts once. The browser fetches random.json.
const fs = require('fs');
const path = require('path');

const weight = c => (c <= 0 ? 1 : c <= 4 ? c + 2 : Math.ceil(5 + Math.log(c)));
const conversation = p => (p.approved || []).length + (p.backlinks || []).length;
const fileOf = dir => path.join(dir, 'content', 'essay-selector.json');
const essays = index => index.posts.filter(p => p.type === 'post' && !p.draft);

function pass(index, made = new Date().toISOString().slice(0, 10)) {
  const weights = {};
  for (const p of essays(index)) weights[p.id] = weight(conversation(p));
  const ids = Object.keys(weights).sort((a, b) => a - b);
  return { made, rule: 'W = 1 for C = 0; C + 2 for C in 1..4; ceil(5 + ln C) above, where C = approved comments + backlinks', weights, essay_selector: ids.flatMap(id => Array(weights[id]).fill(+id)) };
}

function store(dir, sel) {
  const { weights, essay_selector, ...rest } = sel;
  fs.writeFileSync(fileOf(dir), `{\n${Object.entries(rest).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n"weights": ${JSON.stringify(weights)},\n"essay_selector": ${JSON.stringify(essay_selector)}\n}\n`);
}

function load(dir, index) {
  try { return JSON.parse(fs.readFileSync(fileOf(dir), 'utf8')); } catch {}
  const sel = pass(index);   // the first build makes the pass, once
  if (fs.existsSync(path.dirname(fileOf(dir)))) store(dir, sel);
  return sel;
}

function write({ index }, folder, dir) {
  const live = new Map(essays(index).map(p => [String(p.id), p.url]));
  const sel = load(dir, index).essay_selector.filter(id => live.has(String(id)));
  const counted = new Set(sel.map(String));
  for (const id of live.keys()) if (!counted.has(id)) sel.push(+id);
  const wiki = index.posts.filter(p => p.type === 'note' && !p.draft).map(p => p.url);
  fs.writeFileSync(path.join(folder, 'random.json'), JSON.stringify({ wiki, posts: Object.fromEntries(live), essay_selector: sel }));
}

module.exports = { weight, conversation, pass, store, load, write };
