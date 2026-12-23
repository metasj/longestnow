#!/usr/bin/env node
'use strict';
// Builds theme/nyms.json, the words that nyms are dealt from (theme/nym.js; docs/glossary.md, "Nyms").
//
//   node bin/nym-words.js animals.csv plantlst.txt [theme/nyms.json]
//
// The two lists are SJ's choice (2026-12-22); save each from its address first:
//   animals  https://gist.github.com/EyeOfMidas/311e77b8b8c2f334fc8bdaf652c1f47f  ("id,name")
//   plants   https://plants.sc.egov.usda.gov/DocumentLibrary/Txt/plantlst.txt     (USDA PLANTS, "Common Name")
// Only names of a single word are kept; a hyphen or an apostrophe does not make two.
const fs = require('fs');

const PATTERNS = ['lacy', 'latticed', 'quatrefoil', 'argyle', 'checked', 'striped', 'zigzag', 'freckled', 'spotted', 'furry', 'fuzzy',
  'dappled', 'bright', 'dark', 'glowing', 'smoky', 'cloudy', 'bubbly', 'lustrous', 'firm', 'polished'];

// Left out, because a nym is dealt to someone who did not choose it: slurs and names of peoples (a breed
// called only "somali" reads as a person), words for persons, crude words and illnesses, and whole classes.
const OMIT = new Set(`human neanderthal insects mammals mongrel booby
  abyssinian balinese burmese havanese himalayan javanese maltese persian siamese siberian somali
  hottentot-bread kaffir-lily gypsyflower gypsywort judas-tree nigua niguita nigaki paleface
  indian-physic indian-tobacco indianbush indiangrass indianhemp indianpipe
  rape broomrape clitoria nipplefruit nipplewort titi nakedwood fagonbush blackbutt woollybutt bluedicks fatpork
  bastardcabbage bastardcedar bastardia bastardsage oldmaid oldwoman washerwoman vomitbush
  cancer-root cancerwort deathcamas`.split(/\s+/));

// One line of CSV with optional double quotes.
const cells = line => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]));

function names(csv, column) {
  const [head, ...rows] = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).map(cells);
  const at = head.indexOf(column);
  if (at < 0) throw new Error(`no column "${column}"`);
  const one = rows.map(r => (r[at] || '').trim().toLowerCase()).filter(n => /^\p{L}+(?:[-'’]\p{L}+)*$/u.test(n) && !OMIT.has(n));
  return [...new Set(one)].sort();
}

const wordsFrom = (animals, plants) => ({ patterns: PATTERNS, animals: names(animals, 'name'), plants: names(plants, 'Common Name') });

if (require.main === module) {
  const [animals, plants, to = 'theme/nyms.json'] = process.argv.slice(2);
  if (!animals || !plants) { console.error('node bin/nym-words.js animals.csv plantlst.txt [theme/nyms.json]'); process.exit(1); }
  const words = wordsFrom(fs.readFileSync(animals, 'utf8'), fs.readFileSync(plants, 'utf8'));
  fs.writeFileSync(to, JSON.stringify(words) + '\n');
  console.log(`${words.patterns.length} patterns, ${words.animals.length} animals, ${words.plants.length} plants`);
}

module.exports = { PATTERNS, OMIT, names, wordsFrom };
