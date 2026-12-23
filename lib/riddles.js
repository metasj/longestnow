'use strict';
// Colophon riddles: one to a post, kept in its source for those who read pages as source rather than as print.
// It is an HTML comment at the foot of the article (and of its markdown twin); the page itself never shows it.
//
// The answer is a word the post uses only once. The riddle asks for it slantwise: its bones (the vowels gone),
// its letters shelved in order, its letters walked along the alphabet by the post's own month, or its mirror,
// and it names the paragraph in a numeral of its own. Only a hash of the answer is kept, so a guess can be
// checked by anyone, and the secret is kept by the source as well as by the page.
//
// Each riddle is written once, from the post's own words, and kept in content/riddles.json beside a hash of
// those words: it changes only when the post does. An entry marked "kept": true (written by hand, or by a model
// asked to do better) stays as it is, whatever the post becomes.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const seal = (id, word) => sha(`${id}:${String(word).toLowerCase()}`).slice(0, 16);
const pick = (id, what, n) => parseInt(sha(`${id}:${what}`).slice(0, 8), 16) % n;

let cache = null, file = null, dirty = false;
function open(dir) {
  file = path.join(dir, 'content', 'riddles.json'); dirty = false;
  try { cache = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { cache = {}; }
}
function save() {
  if (!file || !dirty || !fs.existsSync(path.dirname(file))) return;
  const keys = Object.keys(cache).sort((a, b) => a - b);
  fs.writeFileSync(file, `{\n${keys.map(k => `${JSON.stringify(k)}: ${JSON.stringify(cache[k])}`).join(',\n')}\n}\n`);
  dirty = false;
}

const paragraphs = html => [...String(html).matchAll(/<p id="p(\d+)"[^>]*>([\s\S]*?)<\/p>/g)]
  .map(m => [+m[1], m[2].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')]);

const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = n => ROMAN.reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
function numeral(id, n) {
  const k = n < 2 ? 0 : pick(id, 'numeral', 3);
  if (k === 0) return `\u00b6 ${roman(n)}`;
  if (k === 1) return `the paragraph numbered ${n.toString(2)} in base two`;
  const a = 1 + pick(id, 'split', n - 1);
  return `\u00b6 ${a} + ${n - a}`;
}

const VOWELS = /[aeiou]/g;
const walk = (w, k) => w.replace(/[a-z]/g, c => String.fromCharCode(97 + (c.charCodeAt(0) - 97 + k) % 26));
const KINDS = {
  bones: (w, at, v) => [
    `Its vowels have flown south for the winter and left the bones behind: ${w.replace(VOWELS, '').toUpperCase()}. The word walks once through ${at}.`,
    `A word of ${w.length} letters whose vowels slipped out for tea: ${w.replace(VOWELS, '').toUpperCase()}. Find the cup it left in ${at}.`,
  ][v],
  shelf: (w, at, v) => [
    `A tidy librarian has shelved its letters in order: ${[...w].sort().join('').toUpperCase()}. Take them down again; ${at} reads them in their own order.`,
    `Its ${w.length} letters, sorted like a card catalogue: ${[...w].sort().join('').toUpperCase()}. ${at.replace(/^t/, 'T')} keeps the unsorted original.`,
  ][v],
  walk: (w, at, v, month) => [
    `Each letter has walked forward as many steps as the number of the month this post was written in (z wraps round to a): ${walk(w, month).toUpperCase()}. Walk them home; they live in ${at}.`,
    `Shifted, Caesar-fashion, by this post\u2019s month: ${walk(w, month).toUpperCase()}. Unshift it, and look in ${at}.`,
  ][v],
  mirror: (w, at, v) => [
    `Seen in a mirror, its vowels fogged over: ${[...w].reverse().join('').replace(VOWELS, '\u00b7').toUpperCase()}. Turn round and find it in ${at}.`,
    `Backwards, with the vowels breathed out: ${[...w].reverse().join('').replace(VOWELS, '\u00b7').toUpperCase()}. It stands once, the right way round, in ${at}.`,
  ][v],
};

// Write a riddle for a post from its rendered text: { t, p, q, h } or null when no word fits.
function write(html, p) {
  const id = String(p.id);
  const paras = paragraphs(html);
  const seen = new Map(), lower = new Set();
  for (const [n, text] of paras) for (const w of text.match(/\b[A-Za-z]{7,14}\b/g) || []) {
    const k = w.toLowerCase(); seen.set(k, seen.has(k) ? null : n); if (w === k) lower.add(k);
  }
  // ordinary words before names, then an order fixed by the post's number
  const pool = [...seen].filter(([, n]) => n).sort((a, b) => (lower.has(b[0]) - lower.has(a[0])) || seal(id, a[0]).localeCompare(seal(id, b[0])));
  if (!pool.length) return null;
  const [word, at] = pool[0];
  const month = +String(p.date || '').split('-')[1] || 1;
  const names = Object.keys(KINDS).filter(k => !(k === 'bones' && word.replace(VOWELS, '').length < 4));
  const kind = names[pick(id, 'kind', names.length)];
  return { t: textHash(html), p: at, k: kind, q: KINDS[kind](word, numeral(id, at), pick(id, 'verse', 2), month), h: seal(id, word) };
}
const textHash = html => sha(paragraphs(html).map(([, t]) => t.replace(/\s+/g, ' ').trim()).join('\n')).slice(0, 12);

// The comment for a post's page: written once and kept, unless the post's words have changed since.
function riddle(html, p) {
  const id = String(p.id);
  let r = cache && cache[id];
  if (!r || (!r.kept && r.t !== textHash(html))) {
    r = write(html, p);
    if (cache) { if (r) cache[id] = r; else delete cache[id]; dirty = true; }
  }
  if (!r) return '';
  const safe = s => String(s).replace(/--+/g, '\u2013').replace(/>/g, '\u203a');
  return `<!-- Colophon riddle, for readers of the source.\n     ${safe(r.q)}\n     Check a guess: the first 16 hex of sha256("${id}:" + the word in lower case) are ${r.h}. -->`;
}

module.exports = { riddle, write, seal, open, save, textHash };
