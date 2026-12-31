'use strict';
// The service, driven over HTTP exactly as a browser would drive it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { createService } = require('../lib/service');
const { openAccounts } = require('../lib/accounts');
const puzzles = require('../lib/puzzles');
const { previewOf } = require('../bin/tln');
const { site, make, read, exists } = require('./helpers');

// Start the real service on a spare port against a throwaway site. `as()` is a browser with its own cookie jar.
async function start(t, options = {}) {
  const dir = site();
  make(dir);
  const server = createService({ dir, out: path.join(dir, 'out'), preview: previewOf(dir), build: () => make(dir), passMinMs: 0, ...options });
  await new Promise(resolve => server.listen(0, resolve));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  const secret = () => read(dir, 'data/secret');

  function as() {
    let cookie = '';
    const go = async (url, init = {}) => {
      const res = await fetch(base + url, { redirect: 'manual', ...init, headers: { ...init.headers, cookie } });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return res;
    };
    const api = async (name, body) => {
      const res = await go(`/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
      return { http: res.status, ...(await res.json()) };
    };
    const form = (url, fields) => go(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });
    const text = async url => (await go(url)).text();
    // Solve whatever puzzle is dealt, the way a person would: look, click once, receive a pass.
    const solve = async () => {
      const { challenge } = await api('visit', {});
      const answer = await findAnswer(challenge);
      return (await api('puzzle', { token: challenge.token, ...answer })).pass;
    };
    // The test has no eyes, so it tries a grid of clicks against the sealed answer directly.
    const findAnswer = async challenge => {
      for (let x = 6; x < puzzles.WIDTH; x += 8) for (let y = 6; y < puzzles.HEIGHT; y += 8) {
        if (puzzles.judge(secret(), { token: challenge.token, x, y }).verdict === 'ok') return { x, y };
      }
      throw new Error(`no answer found for a ${challenge.kind} puzzle`);
    };
    return { go, api, form, text, solve, findAnswer };
  }

  const users = openAccounts(dir);
  // A named person with roles, already signed in.
  const member = async (name, roles = []) => {
    users.create(name, { password: `${name} password`, roles });
    const browser = as();
    await browser.api('account', { name, password: `${name} password` });
    return browser;
  };
  return { dir, as, member, users, html: address => read(dir, 'out', address, 'index.html') };
}

test('a visitor comments with one click: held, not shown, and a pass buys exactly one comment', async t => {
  const s = await start(t), visitor = s.as();
  assert.strictEqual((await visitor.api('comment', { post: '9004', author: 'Ann', body: 'no puzzle at all' })).error, 'puzzle: invalid');
  assert.strictEqual((await visitor.api('comment', { post: '9004', author: 'Ann', body: 'forged', pass: '1.2.3' })).error, 'puzzle: invalid');
  const pass = await visitor.solve();
  assert.strictEqual((await visitor.api('comment', { post: '9004', author: 'Ann', body: 'First real comment.', pass })).status, 'held');
  assert.match((await visitor.api('comment', { post: '9004', author: 'Ann', body: 'again', pass })).error, /already used/);
  assert.ok(!s.html('e/comments-held-and-baked').includes('First real comment.'));
  assert.match((await visitor.api('comment', { post: '9006', author: 'Ann', body: 'closed page', pass: await visitor.solve() })).error, /closed/);
  assert.strictEqual((await visitor.api('comment', { post: '9004', author: 'Bot', body: 'spam', website: 'http://x' })).http, 200, 'the honeypot swallows quietly');
  assert.strictEqual(fs.readdirSync(path.join(s.dir, 'content/comments/9004')).length, 4, 'three samples plus exactly one new file');
});

test('a wrong click earns nothing; after three the puzzle is replaced; a click is never rejected as malformed', async t => {
  const s = await start(t), visitor = s.as();
  const { challenge } = await visitor.api('visit', {});
  const answer = await visitor.findAnswer(challenge);
  const far = { x: (answer.x + 120) % 240, y: answer.y };
  const first = await visitor.api('puzzle', { token: challenge.token, ...far });
  assert.deepStrictEqual([first.http, first.pass, first.challenge], [200, null, null]);
  await visitor.api('puzzle', { token: challenge.token, ...far });
  const third = await visitor.api('puzzle', { token: challenge.token, ...far });
  assert.ok(third.pass === null && third.challenge.token !== challenge.token, 'a fresh puzzle is dealt');
  assert.strictEqual((await visitor.api('puzzle', { token: challenge.token, ...answer })).pass, null, 'the spent puzzle no longer pays');
  for (const junk of [{}, { token: 'x' }, { token: challenge.token, x: 'a', y: [] }]) assert.strictEqual((await visitor.api('puzzle', junk)).http, 200);
});

test('with the default timing, a comment sent the instant the puzzle was dealt is refused as too fast', async t => {
  const s = await start(t, { passMinMs: 3000 }), visitor = s.as();
  assert.strictEqual((await visitor.api('comment', { post: '9004', author: 'Ann', body: 'hi', pass: await visitor.solve() })).error, 'puzzle: too fast');
});

test('a name is an account; points accrue out of sight; the page script is never told them', async t => {
  const s = await start(t), ann = s.as();
  assert.strictEqual((await ann.api('visit', { id: '9001' })).user, null);
  const joined = await ann.api('account', { name: 'ann' });
  assert.deepStrictEqual(joined.user, { name: 'ann', can: ['see-drafts', 'edit-wiki'], waiting: 0 });
  assert.strictEqual(s.users.get('ann').points, 10);
  await ann.form('/account', { password: 'correct horse' });
  await ann.form('/account', { password: 'another one' });
  assert.strictEqual(s.users.get('ann').points, 13, 'only the first password earns anything');
  assert.strictEqual((await ann.form('/account', { password: 'short' })).status, 400);
  const comment = await ann.api('comment', { post: '9004', body: 'Members skip the puzzle.' });
  assert.strictEqual(comment.status, 'held');
  await ann.api('visit', { id: '9001' });
  await ann.api('visit', { id: '9001' });
  assert.strictEqual(s.users.get('ann').points, 17, 'page views are throttled');
  assert.strictEqual(JSON.parse(read(s.dir, 'data/visits.json'))['9001'], 3);
  assert.ok(!read(s.dir, 'data/users.json').includes('correct horse'), 'passwords are stored hashed');
  assert.match(await ann.text('/account'), /<p class="quiet">Points: 17<\/p>/, 'the tally is there for its owner, with no explanation');
});

test('names: a taken name needs its password; odd names are refused; a forged cookie is nobody', async t => {
  const s = await start(t), ann = s.as(), other = s.as();
  await ann.api('account', { name: 'ann', password: 'correct horse' });
  assert.strictEqual((await other.api('account', { name: 'Ann' })).http, 403);
  assert.strictEqual((await other.api('account', { name: 'ann', password: 'wrong' })).http, 403);
  assert.strictEqual((await other.api('account', { name: 'ann', password: 'correct horse' })).user.name, 'ann');
  for (const name of ['x', '../etc', 'a b']) assert.match((await s.as().api('account', { name })).error, /2 to 24/);
  await other.api('logout');
  assert.strictEqual((await other.api('visit', {})).user, null);
  const forged = await ann.go('/api/visit', { method: 'POST', headers: { cookie: 'tln=ann.0000', 'content-type': 'application/json' }, body: '{}' });
  assert.ok(forged.ok);
  const stranger = await fetch(new URL('/api/visit', forged.url), { method: 'POST', headers: { cookie: 'tln=ann.0000' }, body: '{}' });
  assert.strictEqual((await stranger.json()).user, null);
});

test('wiki pages are edited on the web by anyone with a name; the title is a field, and renaming moves the address', async t => {
  const s = await start(t), ann = s.as();
  assert.match(await ann.text('/edit/w/mulch/'), /Editing takes a name/);
  await ann.api('account', { name: 'ann' });
  const editor = await ann.text('/edit/w/mulch/');
  assert.doesNotMatch(editor.replace(/<[^>]+>/g, ' '), /9007/, 'the edit page never shows the page number');
  const base = editor.match(/name="base" value="(\w+)"/)[1];
  const body = editor.match(/<textarea name="body"[^>]*>([\s\S]*?)<\/textarea>/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&') + '\nA line from Ann.\n';

  const saved = await ann.form('/edit/w/mulch/', { base, title: 'Mulch', body, summary: 'added a line' });
  assert.deepStrictEqual([saved.status, saved.headers.get('location')], [303, '/w/mulch/']);
  assert.ok(s.html('w/mulch').includes('A line from Ann.'));
  assert.doesNotMatch(s.html('changes'), /edited by ann/, 'edits go to the Ledger, not to recent changes');
  assert.match(read(s.dir, 'content/ledger.jsonl'), /"kind":"edit","by":"ann","via":"local"/);
  assert.strictEqual((await ann.form('/edit/w/mulch/', { base, title: 'Mulch', body: 'a stale write' })).status, 409, 'an edit against an old copy is refused');

  const renamed = await ann.form('/edit/w/mulch/', { title: 'Compost', body: body });
  assert.strictEqual(renamed.headers.get('location'), '/w/compost/');
  assert.match(s.html('w/mulch'), /url=\.\.\/\.\.\/w\/compost\//, 'the old address redirects');
  assert.ok(read(s.dir, 'content/blog/Hello again.md').includes('[[Compost]]'));
  assert.strictEqual((await ann.go('/edit/w/mulch/')).status, 404);
  assert.strictEqual((await ann.go('/edit/w/compost/')).status, 200);
});

test('posts on the web: an author drafts, editors can read the draft, strangers cannot, publishing makes it public', async t => {
  const s = await start(t), author = await s.member('sj', ['author']), ann = s.as(), stranger = s.as();
  await ann.api('account', { name: 'ann' });

  assert.strictEqual((await stranger.go('/new')).status, 403);
  assert.doesNotMatch(await ann.text('/new'), /A blog post/, 'without the author role, only wiki pages are on offer');
  const made = await author.form('/new', { title: 'A post begun in the browser', type: 'post' });
  assert.strictEqual(made.headers.get('location'), '/edit/e/a-post-begun-in-the-browser/');
  await author.form('/edit/e/a-post-begun-in-the-browser/', { title: 'A post begun in the browser', body: 'Only a draft so far.\n', action: 'save' });

  assert.ok(!exists(s.dir, 'out/e/a-post-begun-in-the-browser'), 'a draft is not on the public site');
  assert.strictEqual((await stranger.go('/e/a-post-begun-in-the-browser/')).status, 404);
  assert.strictEqual((await stranger.go('/preview/e/a-post-begun-in-the-browser/')).status, 403);
  assert.strictEqual((await stranger.go('/drafts')).status, 403);
  assert.strictEqual((await stranger.go('/edit/e/a-post-begun-in-the-browser/')).status, 404);
  assert.match(await ann.text('/drafts'), /A post begun in the browser/, 'anyone with the editor flag sees the drafts list');
  assert.match(await ann.text('/preview/e/a-post-begun-in-the-browser/'), /Only a draft so far\.[\s\S]*|A draft\. Anyone signed in/);

  const published = await author.form('/edit/e/a-post-begun-in-the-browser/', { title: 'A post, finished', body: 'Now it is done.\n', action: 'publish' });
  assert.strictEqual(published.headers.get('location'), '/e/a-post-finished/');
  assert.ok(s.html('e/a-post-finished').includes('Now it is done.'));
  assert.match(s.html('changes'), /A post, finished<\/a> <span class="ctx">published by sj/);
  assert.doesNotMatch(await ann.text('/drafts'), /A post/);

  const wiki = await ann.form('/new', { title: 'A page anyone may start', type: 'post' });
  assert.strictEqual(wiki.headers.get('location'), '/edit/w/a-page-anyone-may-start/', 'asking for a post without the role yields a wiki page');
  assert.ok(exists(s.dir, 'out/w/a-page-anyone-may-start/index.html'), 'and it is live at once');
  assert.strictEqual((await ann.form('/new', { title: 'Mulch', type: 'note' })).status, 400);
});

test('an edit to a dated post by someone who is not its author becomes a suggestion; a reviewer applies it from a diff', async t => {
  const s = await start(t), ann = s.as(), reviewer = await s.member('rev', ['reviewer']), author = await s.member('bob', ['author']);
  await ann.api('account', { name: 'ann' });

  await ann.form('/edit/e/hello-again/', { body: 'A better first post.\n', summary: 'tightened' });
  assert.ok(!s.html('e/hello-again').includes('A better first post.'));
  assert.match(read(s.dir, 'content/suggestions/9001', fs.readdirSync(path.join(s.dir, 'content/suggestions/9001'))[0]), /butler: unparsed/);
  s.users.award('ann', -5);
  await ann.form('/edit/w/mulch/', { body: 'An edit from below the threshold.\n' });
  assert.ok(!s.html('w/mulch').includes('below the threshold'), 'without the editor flag a wiki edit waits too');

  assert.strictEqual((await ann.go('/queue')).status, 403);
  assert.strictEqual((await s.as().go('/queue')).status, 403);
  assert.strictEqual((await reviewer.api('visit', {})).user.waiting, 3, 'a reviewer is told how much is waiting');
  const queue = await reviewer.text('/queue');
  assert.match(queue, /Suggested edits \(2\)/);
  assert.match(queue, /\+ A better first post\./);
  const id = fs.readdirSync(path.join(s.dir, 'content/suggestions/9001'))[0].slice(0, -3);
  assert.strictEqual((await ann.form('/queue/act', { what: 'suggestions', post: '9001', id, action: 'apply' })).status, 403);
  assert.strictEqual((await reviewer.form('/queue/act', { what: 'suggestions', post: '9001', id, action: 'apply' })).status, 303);
  assert.ok(s.html('e/hello-again').includes('A better first post.'));
  assert.match(await reviewer.text('/queue'), /Suggested edits \(1\)/);

  await author.form('/edit/e/hello-again/', { title: 'Hello again', body: 'An author writes directly.\n' });
  assert.ok(s.html('e/hello-again').includes('An author writes directly.'));
  assert.strictEqual((await author.go('/queue')).status, 403, 'writing posts and working the queue are separate roles');
});

test('every published comment appears in recent changes, whether it was approved or came from a reviewer', async t => {
  const s = await start(t), maintainer = await s.member('sj', ['admin']), visitor = s.as();
  const changes = () => s.html('changes');

  await maintainer.api('comment', { post: '9005', body: 'First remark from the maintainer.' });
  await maintainer.api('comment', { post: '9005', body: 'Second remark from the maintainer.' });
  assert.ok(s.html('e/editing-together').includes('Second remark from the maintainer.'), 'a reviewer’s own comment publishes at once');
  assert.strictEqual(changes().match(/Editing together<\/a> <span class="ctx">comment by sj/g).length, 2, 'and both are in the change log');

  await visitor.api('comment', { post: '9005', author: 'Guest', body: 'Held at first.', pass: await visitor.solve() });
  assert.doesNotMatch(changes(), /comment by Guest/, 'a held comment is not announced');
  const id = fs.readdirSync(path.join(s.dir, 'content/comments/9005')).map(f => f.slice(0, -3)).find(f => read(s.dir, 'content/comments/9005', f + '.md').includes('Held at first.'));
  await maintainer.form('/queue/act', { what: 'comments', post: '9005', id, action: 'approve', body: 'Held at first.' });
  assert.match(changes(), /Editing together<\/a> <span class="ctx">comment by Guest/);
});

test('reviewers approve, correct and delete comments, including published ones; spam stays out', async t => {
  const s = await start(t), reviewer = await s.member('sj', ['admin']), visitor = s.as();
  const waiting = '20261121T090000-d4e5f6', published = '20261120T181500-a1b2c3';
  const html = () => s.html('e/comments-held-and-baked');

  await reviewer.form('/queue/act', { what: 'comments', post: '9004', id: waiting, action: 'approve', body: 'Approved with a corrected typo.' });
  assert.ok(html().includes('Approved with a corrected typo.') && !html().includes('still waiting'));
  await reviewer.form('/queue/act', { what: 'comments', post: '9004', id: published, action: 'save', body: 'Edited after publication.' });
  assert.ok(html().includes('Edited after publication.') && !html().includes('It was approved'));
  await reviewer.form('/queue/act', { what: 'comments', post: '9004', id: published, action: 'delete' });
  assert.ok(!html().includes('Edited after publication.'));
  assert.strictEqual((await reviewer.form('/queue/act', { what: 'comments', post: '../..', id: 'x', action: 'delete' })).status, 500);
  assert.strictEqual((await reviewer.form('/queue/act', { what: 'comments', post: '9004', id: waiting, action: 'promote' })).status, 400);

  await visitor.api('comment', { post: '9004', author: 'Spammer', body: 'buy now', pass: await visitor.solve() });
  const id = fs.readdirSync(path.join(s.dir, 'content/comments/9004')).map(f => f.slice(0, -3)).find(f => read(s.dir, 'content/comments/9004', f + '.md').includes('buy now'));
  await reviewer.form('/queue/act', { what: 'comments', post: '9004', id, action: 'spam' });
  assert.ok(!html().includes('buy now'));
  assert.match(read(s.dir, 'content/comments/9004', id + '.md'), /status: spam/);
});

test('maintainers can see who has lately joined, and switch to who has lately signed in', async t => {
  const s = await start(t), admin = await s.member('sj', ['admin']), ann = s.as();
  await ann.api('account', { name: 'ann' });
  await ann.api('visit', { id: '9001' });
  assert.strictEqual((await ann.go('/people')).status, 403);
  assert.strictEqual((await s.as().go('/people')).status, 403);
  const joined = await admin.text('/people');
  assert.ok(joined.indexOf('<td>ann</td>') < joined.indexOf('<td>sj</td>'), 'newest account first');
  assert.match(joined, /Show recent sign-ins/);
  assert.doesNotMatch(joined, /Last sign-in/);
  const logins = await admin.text('/people?logins=1');
  assert.match(logins, /<th>Last sign-in<\/th><th>Last seen<\/th>/);
  assert.match(logins, /<td>ann<\/td><td>2\d{3}-[\d: -]+<\/td>\s*<td>2\d{3}-/, 'a sign-in time is recorded when a name is given');
  assert.doesNotMatch(joined + logins, /salt|hash/, 'nothing secret is listed');
});

test('plain files are served from the built site; unknown and escaping paths are refused', async t => {
  const s = await start(t), visitor = s.as();
  assert.strictEqual((await visitor.go('/e/hello-again/')).status, 200);
  assert.strictEqual((await visitor.go('/e/hello-again')).status, 301);
  assert.strictEqual((await visitor.go('/assets/style.css')).headers.get('content-type'), 'text/css');
  assert.match(await visitor.text('/agents.md'), /Notes for agents/);
  assert.strictEqual((await visitor.go('/nope/')).status, 404);
  assert.strictEqual((await visitor.go('/%2e%2e/%2e%2e/etc/passwd')).status, 404);
  assert.strictEqual((await visitor.go('/..%2fdata%2fusers.json')).status, 404, 'an encoded climb out of the site is refused');
  assert.strictEqual((await visitor.go('/preview/..%2f..%2fdata%2fusers.json')).status, 403, 'and the preview asks who you are before anything else');
  assert.strictEqual((await visitor.api('nonsense')).http, 404);
  assert.match(await visitor.text('/id/9007/'), /url=\.\.\/\.\.\/w\/mulch\//);
});

test('a comment may be tied to words, a puzzle may be asked for in words, and a member may keep a pattern', async t => {
  const s = await start(t), ann = s.as();
  const asked = await ann.api('challenge', { kind: 'word' });
  assert.strictEqual(asked.challenge.kind, 'word');
  assert.match(asked.challenge.ask, /type the/);
  assert.notStrictEqual((await ann.api('challenge', {})).challenge.kind, 'word');
  assert.strictEqual((await ann.api('pattern', { kind: 'waves', seed: 5 })).http, 403, 'a stranger may not write to the media folder');

  await ann.api('account', { name: 'ann' });
  const anchor = { exact: 'one click in the right place', prefix: 'is shown, and ', suffix: ' answers it', junk: 'dropped' };
  assert.strictEqual((await ann.api('comment', { post: '9004', body: 'Which place?', anchor })).status, 'held');
  const dirOf = path.join(s.dir, 'content/comments/9004');
  const saved = fs.readdirSync(dirOf).map(f => read(dirOf, f)).find(text => text.includes('Which place?'));
  assert.match(saved, /exact: one click in the right place/);
  assert.doesNotMatch(saved, /junk/);

  const kept = await ann.api('pattern', { kind: 'strata', seed: 12, weight: 2 });
  assert.match(kept.name, /^strata-12.*\.svg$/);
  assert.match(read(s.dir, 'content/media', kept.name), /^<svg /);
});

test('the tests do not read the working content folder', () => {
  // Checked without writing into the working folder: a test site is a fresh copy of test/sample, in
  // the temporary folder, holding exactly the sample's files.
  const walk = (root, rel = '') => fs.readdirSync(path.join(root, rel), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(root, path.join(rel, e.name)) : [path.join(rel, e.name)]).sort();
  const dir = site();
  assert.ok(dir.startsWith(os.tmpdir()), 'a test site lives in the temporary folder');
  assert.deepStrictEqual(walk(path.join(dir, 'content')), walk(path.join(__dirname, 'sample', 'content')));
  assert.strictEqual(fs.readdirSync(path.join(dir, 'content/comments/9004')).length, 3);
});
test('making a page and writing its first text is one entry in the change log, and the first save asks for no summary', async t => {
  const s = await start(t), ann = s.as();
  await ann.api('account', { name: 'ann' });
  await ann.form('/new', { title: 'A fresh note', type: 'note' });
  assert.doesNotMatch(await ann.text('/edit/w/a-fresh-note/'), /What changed/);
  await ann.form('/edit/w/a-fresh-note/', { body: 'Its first words.\n' });
  const entries = () => read(s.dir, 'data/changes.jsonl').trim().split('\n').map(JSON.parse).filter(e => e.by === 'ann').map(e => e.kind);
  assert.deepStrictEqual(entries(), ['new']);
  assert.match(await ann.text('/edit/w/a-fresh-note/'), /What changed/);
  await ann.form('/edit/w/a-fresh-note/', { body: 'Its second words.\n', summary: 'reworded' });
  // The edit goes to the Ledger, which is committed with the pages, and not to the recent-changes log.
  assert.deepStrictEqual(entries(), ['new']);
  const ledger = read(s.dir, 'content/ledger.jsonl').trim().split('\n').map(JSON.parse);
  assert.deepStrictEqual(ledger.map(e => [e.kind, e.by, e.via, e.note, e.file, e.added, e.removed]),
    [['edit', 'ann', 'local', 'reworded', 'content/garden/A fresh note.md', 1, 1]]);
});

test('a site with a repository is written only through the Trowel: the service sends Write, Edit and Drafts there', async t => {
  const s = await start(t), ann = s.as();
  await ann.api('account', { name: 'ann' });
  fs.writeFileSync(path.join(s.dir, 'site.json'), JSON.stringify({ ...JSON.parse(read(s.dir, 'site.json')), repo: 'metasj/longestnow' }));
  const go = async url => { const res = await ann.form(url, {}); return [res.status, res.headers.get('location')]; };
  assert.deepStrictEqual(await go('/new'), [303, '/gatehouse/?new']);
  assert.deepStrictEqual(await go('/edit/w/mulch/'), [303, '/gatehouse/?url=w%2Fmulch%2F']);
  assert.deepStrictEqual(await go('/drafts'), [303, '/gatehouse/?drafts']);
  assert.ok(!fs.existsSync(path.join(s.dir, 'content/garden/Anything.md')));
});

test('one account: on a site with a repository the service offers no names or sign-in of its own', async t => {
  const s = await start(t), bob = s.as();
  fs.writeFileSync(path.join(s.dir, 'site.json'), JSON.stringify({ ...JSON.parse(read(s.dir, 'site.json')), repo: 'metasj/longestnow' }));
  for (const call of ['visit', 'account', 'comment', 'challenge']) assert.strictEqual((await bob.api(call, { name: 'bob' })).http, 404, call);
  assert.ok(!openAccounts(s.dir).get('bob'), 'no account was made');
});
