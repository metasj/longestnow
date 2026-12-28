'use strict';
// The core and its file operations: what gets built, from what, and what a change does to it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildIndex } = require('../lib/core');
const ops = require('../lib/ops');
const { site, make, page, read, exists } = require('./helpers');

test('links resolve by title, slug, former name and number', () => {
  const dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Probe.md'), '---\nid: 9100\ndate: 2026-11-21\n---\n[[Mulch]] [[mulch]] [[9007]] [[Rename is a first-order task]] [[rename-is-a-first-order-task]]\n');
  const { index, fragments } = buildIndex(dir);
  assert.deepStrictEqual(page(index, 9100).links.sort(), ['9003', '9007']);
  assert.ok(!fragments['9100'].includes('wl-missing'));
  assert.strictEqual(page(index, 9100).type, 'note', 'files under garden/ are notes');
});

test('addresses: posts under /e/, notes under /w/, a permanent link, and the old site’s path', () => {
  const dir = site();
  const { index } = make(dir);
  assert.strictEqual(page(index, 9004).url, 'e/comments-held-and-baked/');
  assert.strictEqual(page(index, 9007).url, 'w/mulch/');
  for (const address of ['e/comments-held-and-baked', 'w/mulch', 'id/9007',
    'e/blogs-harvard-wrapped-an-ecosystem-snapshot-as-the-lights-go-out',
    'sj/2023/06/30/blogs-harvard-wrapped-an-ecosystem-snapshot-as-the-lights-go-out']) assert.ok(exists(dir, 'out', address, 'index.html'), address);
});

test('every internal link, image and background in the built site points at a real file', () => {
  const dir = site();
  make(dir);
  const out = path.join(dir, 'out');
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const answeredByService = ref => /(^|\/)(edit\/(e|w)\/|new$)/.test(ref);
  const broken = [];
  for (const file of walk(out).filter(f => f.endsWith('.html') && !f.includes(`${path.sep}fragments${path.sep}`))) {
    const html = fs.readFileSync(file, 'utf8');
    const refs = [...html.matchAll(/(?:href|src)="([^"#]*)(#[^"]*)?"|url\('([^']+)'\)/g)].map(m => m[1] ?? m[3]);
    for (const ref of refs) {
      if (!ref || /^[a-z]+:/i.test(ref) || answeredByService(ref)) continue;
      let target = ref.startsWith('/') ? path.join(out, ref) : path.resolve(path.dirname(file), ref);
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
      if (!target.startsWith(out) || !fs.existsSync(target)) broken.push(`${path.relative(out, file)} -> ${ref}`);
    }
    for (const m of html.matchAll(/content="0; url=([^"]+)"/g)) {
      if (!fs.existsSync(path.join(path.resolve(path.dirname(file), m[1]), 'index.html'))) broken.push(`${path.relative(out, file)} redirects to ${m[1]}`);
    }
  }
  assert.deepStrictEqual(broken, []);
});

test('machinery stays off the page: no page numbers and no points tally anywhere a reader looks', () => {
  const dir = site();
  make(dir);
  for (const address of ['e/renaming-is-cheap', 'w/mulch', 'archive/2026', 'wiki', 'changes', '']) {
    const html = read(dir, 'out', address, 'index.html');
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(visible, /\b9\d{3}\b/, `${address || 'home'} shows a page number`);
    assert.doesNotMatch(visible, /\b\d+\s+points\b/i, `${address || 'home'} shows a points tally`);
  }
  assert.match(read(dir, 'out/w/mulch/index.html'), /href="\.\.\/\.\.\/id\/9007\/"[^>]*>Permanent link</, 'the number survives only inside the permanent link');
});

test('rename keeps identity, redirects old addresses, rewrites links and renames the file', () => {
  const dir = site();
  const before = buildIndex(dir).index;
  const renamed = ops.rename(dir, 'w/mulch', { title: 'Compost' });
  assert.strictEqual(renamed.to.slug, 'compost');
  assert.ok(renamed.rewritten >= 1);
  const { index } = buildIndex(dir);
  assert.strictEqual(page(index, 9007).title, 'Compost');
  assert.ok(index.redirects.some(r => r.from === 'w/mulch/' && r.to === 'w/compost/'));
  assert.ok(index.redirects.some(r => r.from === 'id/9007/' && r.to === 'w/compost/'));
  assert.deepStrictEqual(page(index, 9007).backlinks.map(b => b.from), page(before, 9007).backlinks.map(b => b.from));
  assert.ok(read(dir, 'content/blog/Hello again.md').includes('[[Compost]]'));
  assert.ok(exists(dir, 'content/garden/Compost.md') && !exists(dir, 'content/garden/Mulch.md'));
  // Renames are recorded in the Ledger, not in recent changes.
  assert.ok(!index.changes.some(c => c.kind === 'rename'));
  assert.ok(require('../lib/ledger').read(dir).some(c => c.kind === 'rename' && c.id === '9007'));
});

test('rename twice keeps every former address; a taken address or title is refused', () => {
  const dir = site();
  ops.rename(dir, 'Mulch', { title: 'Compost' });
  ops.rename(dir, 'Compost', { title: 'Leaf litter' });
  const { index } = buildIndex(dir);
  for (const from of ['w/mulch/', 'w/compost/']) assert.ok(index.redirects.some(r => r.from === from && r.to === 'w/leaf-litter/'), from);
  assert.throws(() => ops.rename(dir, 'Leaf litter', { slug: 'flavours' }), /already in use/);
  assert.throws(() => ops.rename(dir, 'Leaf litter', { title: 'Flavours' }), /already/);
});

test('numbering: new pages from 9000, imports from 2000, never colliding', () => {
  assert.strictEqual(ops.nextId([]), '9000');
  assert.strictEqual(ops.nextId([{ id: '12' }, { id: '2004' }]), '9000');
  assert.strictEqual(ops.nextId([{ id: '9000' }, { id: '9017' }]), '9018');
  assert.strictEqual(ops.nextId([{ id: '9017' }], 2000), '2000');
  assert.strictEqual(ops.nextId([{ id: '2000' }, { id: '2311' }, { id: '9017' }], 2000), '2312');
});

test('a post starts as a draft: absent from the public site, present in the editors’ preview, public once published', () => {
  const dir = site();
  const made = ops.create(dir, 'Notes toward a first real post', { by: 'sj', body: 'Not ready. See [[Mulch]].\n' });
  assert.deepStrictEqual([made.id, made.status], ['9010', 'draft']);
  let { index } = make(dir);
  assert.ok(!page(index, 9010) && !exists(dir, 'out/e/notes-toward-a-first-real-post'));
  assert.ok(!read(dir, 'out/site-index.json').includes('Notes toward'), 'no trace of a draft in anything public');
  assert.ok(!page(index, 9007).backlinks.some(b => b.from === '9010'), 'a draft casts no backlinks in public');
  assert.match(read(dir, '.preview/e/notes-toward-a-first-real-post/index.html'), /A draft\. Anyone signed in can read it/);
  ops.publish(dir, 'Notes toward a first real post', { by: 'sj' });
  index = make(dir).index;
  assert.ok(page(index, 9010) && exists(dir, 'out/e/notes-toward-a-first-real-post/index.html'));
  assert.deepStrictEqual(index.changes.filter(c => String(c.id) === '9010').map(c => c.kind), ['new', 'draft']);
  assert.strictEqual(ops.create(dir, 'A garden page', { type: 'note' }).status, 'published', 'wiki pages are live at once');
  assert.throws(() => ops.create(dir, 'mulch', { type: 'note' }), /already exists/);
  assert.throws(() => ops.create(dir, '   '), /needs a title/);
});

test('duplicate numbers and duplicate addresses stop the build', () => {
  let dir = site();
  fs.writeFileSync(path.join(dir, 'content/blog/Dup.md'), '---\nid: 9001\n---\nx\n');
  assert.throws(() => buildIndex(dir), /duplicate id/);
  dir = site();
  fs.writeFileSync(path.join(dir, 'content/garden/Other.md'), '---\nid: 9200\nslug: mulch\n---\nx\n');
  assert.throws(() => buildIndex(dir), /duplicate address/);
});

test('adopt: a folder of plain markdown becomes pages that remember their source and notice when it moves on', () => {
  const dir = site(), src = fs.mkdtempSync(path.join(os.tmpdir(), 'src-'));
  fs.mkdirSync(path.join(src, 'sub'));
  fs.writeFileSync(path.join(src, 'On Overrated Ontologies.md'), 'No header at all. Links to [[Mulch]].\n');
  fs.writeFileSync(path.join(src, 'sub', 'x.md'), '---\ntags: "#wiki"\ndate: 2005-06-20\n---\n# Wiki platform proliferation\n\nBody.\n');
  fs.writeFileSync(path.join(src, 'Mulch.md'), 'clashes with an existing title\n');
  const got = ops.adopt(dir, src, { base: 2000, type: 'post' });
  assert.deepStrictEqual(got.map(g => g.id || g.skipped), ['a page with this title exists', '2001', '2002']);
  const { index } = buildIndex(dir);
  const adopted = index.posts.find(p => p.title === 'Wiki platform proliferation');
  assert.deepStrictEqual([adopted.date, adopted.tags, adopted.url], ['2005-06-20', ['wiki'], 'e/wiki-platform-proliferation/']);
  assert.ok(page(index, 9007).backlinks.some(b => b.from === '2001'));

  const state = () => Object.fromEntries(ops.checkSources(dir, src).map(s => [s.id, s.state]));
  assert.deepStrictEqual(state(), { 2001: 'up to date', 2002: 'up to date' });
  fs.appendFileSync(path.join(src, 'On Overrated Ontologies.md'), 'Upstream added a line.\n');
  assert.strictEqual(state()[2001], 'source changed: safe to refresh');
  ops.saveBody(dir, '2001', 'Edited here as well.\n', { by: 'sj' });
  assert.strictEqual(state()[2001], 'both changed: needs a three-way merge');
  fs.unlinkSync(path.join(src, 'sub', 'x.md'));
  assert.strictEqual(state()[2002], 'source gone');
});

test('pending comments are never rendered; approval bakes them in; markup in comments is inert', () => {
  const dir = site();
  const html = () => read(dir, 'out/e/comments-held-and-baked/index.html');
  const built = make(dir);
  assert.ok(html().includes('It was approved') && !html().includes('still waiting'));
  assert.strictEqual(page(built.index, 9004).pending, 1);
  ops.setItem(dir, 'comments', '9004', '20261121T090000-d4e5f6', { status: 'approved' });
  const id = ops.addItem(dir, 'comments', '9004', { author: '<b>x</b>', body: '<script>alert(1)</script> hello', status: 'approved' });
  make(dir);
  assert.ok(html().includes('still waiting') && !html().includes('<script>alert(1)') && !html().includes('<b>x</b>'));
  ops.removeItem(dir, 'comments', '9004', id);
  make(dir);
  assert.ok(!html().includes('hello</p>'));
  assert.throws(() => ops.setItem(dir, 'comments', '../..', 'x', {}), /bad id/);
});

test('month and year pages transclude the same text as the post page, and hand-written links survive the move', () => {
  const dir = site();
  const built = make(dir);
  for (const address of ['e/comments-held-and-baked', 'archive/2026/11', 'archive/2026']) {
    assert.ok(read(dir, 'out', address, 'index.html').includes('a field of arrows with one still point'), address);
  }
  assert.deepStrictEqual(Object.keys(built.index.archives).sort(), ['2023', '2026']);
  assert.ok(!read(dir, 'out/archive/2026/index.html').includes('Content model</h1>'), 'notes are not in the dated archive');
  assert.match(read(dir, 'out/archive/2026/index.html'), /href="\.\.\/\.\.\/archive\/2026\/11\/">November archive/);
  assert.match(read(dir, 'out/e/how-this-site-works/index.html'), /href="\.\.\/\.\.\/archive\/2026\/11\/">November archive/);
});

test('second build renders nothing; one edit re-renders one page; output is swapped whole', () => {
  const dir = site();
  make(dir);
  assert.strictEqual(buildIndex(dir).stats.rebuilt, 0);
  fs.appendFileSync(path.join(dir, 'content/garden/Mulch.md'), '\nOne more line.\n');
  assert.strictEqual(make(dir).stats.rebuilt, 1);
  assert.strictEqual(make(dir).stats.rebuilt, 0, 'the drafts preview keeps its own cache and does not disturb this one');
  assert.ok(!exists(dir, 'out.next') && !exists(dir, 'out.old'));
});

test('LLM edits: closed pages refuse, hand-kept sections must survive untouched, the rest is free', () => {
  const dir = site();
  const body = buildIndex(dir).vault.posts.find(p => p.id === '9007').body;
  assert.deepStrictEqual(ops.manualSections(body).map(s => s.heading), ["In the author's words"]);
  assert.throws(() => ops.saveBody(dir, 'Hello again', 'rewritten', { by: 'bot', agent: true }), /closed to LLM edits/);
  assert.throws(() => ops.saveBody(dir, 'Mulch', body.replace('exactly as it found them', 'more or less as it found them'), { by: 'bot', agent: true }), /hand-kept/);
  assert.throws(() => ops.saveBody(dir, 'Mulch', body.replace(/## In the author[\s\S]*?(?=## Loose)/, ''), { by: 'bot', agent: true }), /hand-kept/);
  ops.saveBody(dir, 'Mulch', body.replace('Whatever does not yet belong', 'Tidied by a gardener. Whatever does not yet belong'), { by: 'bot', agent: true });
  const { index, fragments } = buildIndex(dir);
  assert.ok(fragments['9007'].includes('Tidied by a gardener'));
  assert.ok(require('../lib/ledger').read(dir).some(c => c.kind === 'llm-edit' && c.by === 'bot' && c.via === 'agent'));
  ops.saveBody(dir, 'Mulch', 'A person may change anything.\n', { by: 'sj' });
  assert.throws(() => ops.saveBody(dir, 'Mulch', 'stale', { by: 'sj', base: 'not-the-current-hash' }), /changed since/);
});

test('no page still carries the old {human} mark, which no longer closes a section', () => {
  const root = path.join(__dirname, '..', 'content'), stale = [];
  for (const folder of ['blog', 'garden']) for (const name of fs.readdirSync(path.join(root, folder))) {
    if (name.endsWith('.md') && /^#{1,6}\s.*\{human\}\s*$/m.test(fs.readFileSync(path.join(root, folder, name), 'utf8'))) stale.push(name);
  }
  assert.deepStrictEqual(stale, [], 'write {manual} instead');
});

test('page options reach the page: paper, banner, side image, hand-kept mark, section links', () => {
  const dir = site();
  make(dir);
  const about = read(dir, 'out/e/how-this-site-works/index.html'), mulch = read(dir, 'out/w/mulch/index.html');
  assert.match(about, /<body class="paper-tide">/);
  assert.match(about, /class="bg-banner" style="background-image:url\('\.\.\/\.\.\/assets\/paper-tide\.svg'\)"/);
  assert.match(read(dir, 'out/assets/paper-tide.svg'), /^<svg /);
  assert.match(read(dir, 'out/e/hello-again/index.html'), /<body class="paper-(tide|loam|moss)">/, 'a page that names no paper is dealt one');
  assert.match(mulch, /class="manual"/);
  assert.ok(!mulch.includes('{manual}'));
  assert.match(about, /<a class="hlink" href="#9002-the-core"/);
  fs.writeFileSync(path.join(dir, 'content/garden/Odd.md'), '---\nid: 9300\npaper: neon\nbanner: mine.svg\nside: edge.svg\n---\nx\n');
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ ...JSON.parse(read(dir, 'site.json')), media: 'https://img.example.org/tln' }));
  make(dir);
  const odd = read(dir, 'out/w/odd/index.html');
  assert.match(odd, /<body class="paper-(tide|loam|moss)">/, 'an unknown paper falls back to one of the three');
  assert.match(odd, /bg-banner" style="background-image:url\('https:\/\/img\.example\.org\/tln\/mine\.svg'\)/, 'a banner of one\u2019s own replaces the pattern, and media may live on another host');
  assert.match(odd, /class="bg-side"/);
});

test('contents and backlink excerpts are clean text: no list markers, no hand-kept glyph, no brackets', () => {
  const { index } = buildIndex(site());
  assert.deepStrictEqual(page(index, 9007).toc.map(h => h.text), ['In the author’s words', 'Loose ends']);
  for (const p of index.posts) for (const b of p.backlinks) assert.doesNotMatch(b.context, /^[-*+]|^\d+\.\s|\[\[|\]\]/, `${p.title}: ${b.context}`);
});

test('the site carries its note to agents and a set of demonstration puzzles', () => {
  const dir = site();
  make(dir);
  assert.match(read(dir, 'out/agents.md'), /Notes for agents/);
  const samples = JSON.parse(read(dir, 'out/assets/puzzles.json'));
  assert.deepStrictEqual([...new Set(samples.map(s => s.kind))].sort(), ['cube', 'odd', 'peak', 'saddle', 'spark', 'word']);
});

test('diff shows what a suggestion changes', () => {
  assert.deepStrictEqual(ops.diff('a\nb\nc', 'a\nB\nc\nd'), ['- b', '+ B', '+ d']);
  assert.deepStrictEqual(ops.diff('same', 'same'), []);
});

test('every tag has a page listing what carries it, and a page links to its tags', () => {
  const dir = site();
  const { index } = make(dir);
  assert.deepStrictEqual(index.tags.comments, ['9004']);
  assert.match(read(dir, 'out/t/index.html'), /href="\.\.\/t\/collaboration\/">collaboration<\/a> <span class="ctx">2</)
  const design = read(dir, 'out/t/design/index.html');
  assert.match(design, /How this site works/);
  assert.match(design, /Flavours/);
  assert.doesNotMatch(design, /data-id="9004"/);
  assert.match(read(dir, 'out/e/comments-held-and-baked/index.html'), /<p class="tags">.*href="\.\.\/\.\.\/t\/comments\/">comments<\/a>/);
});

test('a comment tied to words marks them in the text and quotes them beside it', () => {
  const dir = site();
  make(dir);
  const html = read(dir, 'out/e/comments-held-and-baked/index.html');
  const marks = html.match(/<mark class="anchored"[^>]*>[^<]*<\/mark>/g);
  assert.strictEqual(marks.length, 1);
  assert.match(marks[0], /holding everything back removes the reward for spam/);
  const id = marks[0].match(/data-comment="([^"]+)"/)[1];
  assert.match(html, new RegExp(`id="c-${id}"[\\s\\S]*?<p class="quoted"><a href="#a-${id}">`));
  // If the words are later edited away, the comment stays and simply loses its place.
  const file = path.join(dir, 'content/blog/Comments, held and baked.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('holding everything back', 'holding it all back'));
  make(dir);
  const after = read(dir, 'out/e/comments-held-and-baked/index.html');
  assert.doesNotMatch(after, /<mark class="anchored"/);
  assert.match(after, /<p class="quoted">\u201cholding everything back/);
});

test('the pattern maker draws the same thing every time, and the site ships it', () => {
  const patterns = require('../theme/patterns');
  for (const kind of patterns.kinds) {
    const a = patterns.make({ kind, seed: 3 }), b = patterns.make({ kind, seed: 3 }), c = patterns.make({ kind, seed: 4 });
    assert.strictEqual(a.svg, b.svg);
    assert.notStrictEqual(a.svg, c.svg);
    assert.ok(a.svg.length < 60000, `${kind} is small enough to ship`);
  }
  assert.strictEqual(patterns.make({ kind: 'nonsense', seed: 'x', weight: 99 }).options.kind, patterns.kinds[0]);
  const dir = site();
  make(dir);
  assert.match(read(dir, 'out/patterns/index.html'), /id="pattern-tool"/);
  assert.deepStrictEqual(Object.values(patterns.PAPERS).map(p => p.kind), patterns.kinds, 'every kind has a default of its own');
  for (const paper of Object.keys(patterns.PAPERS)) {
    assert.ok(exists(dir, `out/assets/paper-${paper}.svg`));
    assert.ok(read(dir, 'out/assets/style.css').includes(`.paper-${paper} {`), `${paper} has a colour`);
  }
  assert.match(read(dir, 'out/patterns/index.html'), /<p class="lead">Backdrop textures for pages and sections<\/p>/);
  assert.match(read(dir, 'out/patterns/index.html'), /Site defaults are tide waves 7, loam strata 11, and moss rings 5\./);
  assert.ok(exists(dir, 'out/assets/patterns.js') && exists(dir, 'out/assets/pattern-tool.js'));
});

test('asterisks inside an inline code span render as emphasis', () => {
  const html = require('../lib/core').makeMarkdown().render('`57  Aria from *Orlando* by 2*3*4`');
  assert.match(html, /<code>57\s*Aria from <em>Orlando<\/em>/);
});

test('a page has one edit link, under its title; the "This page" box no longer repeats it', () => {
  const dir = site();
  make(dir);
  for (const url of ['w/mulch/', 'e/hello-again/']) {
    const html = read(dir, 'out', url, 'index.html');
    assert.strictEqual((html.match(/edit\/(e|w)\/[^"]*"/g) || []).length, 1, url);
    assert.match(html, /<p class="tags">[\s\S]*?class="service-link edit-link"/);
  }
});

test('every essay and wiki page says which it is, at its top', () => {
  const dir = site();
  make(dir);
  assert.match(read(dir, 'out/e/comments-held-and-baked/index.html'), /<p class="meta"><a class="kind" href="\.\.\/\.\.\/archive\/"[^>]*>Essay<\/a>/);
  assert.match(read(dir, 'out/w/mulch/index.html'), /<p class="meta"><a class="kind" href="\.\.\/\.\.\/wiki\/"[^>]*>Wiki page<\/a>/);
});
