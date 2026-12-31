'use strict';
// The whole writing path, in a real browser, for an essay and for a wiki page:
//   sign in at the Gatehouse with the spare key -> Write (publish, and save as draft) -> refuse a second page of the same title ->
//   Drafts -> publish the draft -> build -> one edit link and the two-line sidebar -> edit a section in place
//   (twice, so the second edit starts from the first) -> edit the whole page -> a reader suggests a section
//   with a puzzle -> the admin publishes both from the queue -> build -> the reader's words are live ->
//   the owner invites a moderator -> the moderator makes a passkey, edits, signs out and in again, undoes the edit ->
//   the owner removes them.
//
// GitHub is played by an in-memory repository that starts as this folder's own files; the Gatehouse is the
// real Worker code (worker/tally/gate.mjs) over an in-memory store, its passkey tables in SQLite from schema.sql. Each "build" runs bin/tln.js on a copy of
// the site holding the repository's files, as the Pages build would.
//
//   node test/e2e/writing.e2e.js            (needs Playwright and Chrome; not part of npm test)
//   CHROME=/path/to/chrome PLAYWRIGHT=/path/to/playwright node test/e2e/writing.e2e.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const assert = require('assert');

const ROOT = path.join(__dirname, '..', '..');
const PW = process.env.PLAYWRIGHT || (() => { try { return require.resolve('playwright'); } catch { return path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright'); } })();
const { chromium } = require(PW);
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const TOKEN = 'github_pat_e2e_admin_token_0123456789';
const SECRET = 'e2e-gate-secret';
const PORT = Number(process.env.PORT || 8096);

// ---- the site, copied once; every build writes the repository's changed files into it ----

const SITE = fs.mkdtempSync(path.join(os.tmpdir(), 'tln-e2e-'));
for (const name of fs.readdirSync(ROOT)) {
  if (['out', 'out.next', 'out.old', '.preview', '.preview.next', '.preview.old', '.git', 'data', 'node_modules', '.cache'].includes(name)) continue;
  fs.cpSync(path.join(ROOT, name), path.join(SITE, name), { recursive: true });
}
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(SITE, 'node_modules'));
const siteJson = JSON.parse(fs.readFileSync(path.join(SITE, 'site.json'), 'utf8'));
const REPO = siteJson.repo, BRANCH = siteJson.branch || 'main', GATE = siteJson.gate;
assert.ok(REPO && GATE, 'site.json needs repo and gate');

// ---- GitHub: refs, commits, trees and files, enough for the Trowel ----

const changed = {};                         // path -> text, on top of the files on disk
const C0 = '0'.repeat(40);
let head = C0, n = 0;
const commits = { [C0]: { tree: 't0', parents: [], snapshot: {}, files: [], message: 'start', author: {} } }, trees = { t0: null }, log = [];
const fileAt = (p, at = changed) => (p in at ? at[p] : fs.existsSync(path.join(ROOT, p)) && fs.statSync(path.join(ROOT, p)).isFile() ? fs.readFileSync(path.join(ROOT, p), 'utf8') : null);
const blobSha = t => crypto.createHash('sha1').update(t).digest('hex');
function github(method, url, body, auth) {
  const u = new URL(url), p = decodeURIComponent(u.pathname);
  if (/\/installation$/.test(p)) return [200, { id: 7 }];
  if (/\/access_tokens$/.test(p)) return [201, { token: 'ghs_app' }];
  if (auth !== 'Bearer ' + TOKEN && auth !== 'Bearer ghs_app') return [401, { message: 'Bad credentials' }];
  const repo = '/repos/' + REPO;
  if (p === '/user') return [200, { login: 'metasj' }];
  if (p === repo) return [200, { permissions: { push: true } }];
  if (p === repo + '/git/ref/heads/' + BRANCH) return [200, { object: { sha: head } }];
  if (p.startsWith(repo + '/contents/')) {
    const ref = u.searchParams.get('ref'), at = commits[ref] ? commits[ref].snapshot : changed;
    const file = p.slice((repo + '/contents/').length), text = fileAt(file, at);
    return text == null ? [404, { message: 'Not Found' }] : [200, { sha: blobSha(text), size: Buffer.byteLength(text), content: Buffer.from(text).toString('base64') }];
  }
  let m;
  if ((m = p.match(/\/git\/commits\/(\w+)$/))) return [200, { tree: { sha: commits[m[1]].tree } }];
  if (p === repo + '/commits') {
    const list = [];
    for (let c = head; c !== C0; c = commits[c].parents[0]) list.push({ sha: c, html_url: 'https://github.com/x/' + c, commit: { message: commits[c].message, author: commits[c].author } });
    return [200, list.slice(0, 10)];
  }
  if ((m = p.match(/\/commits\/([0-9a-f]{40})$/))) return [200, { parents: commits[m[1]].parents.map(sha => ({ sha })), files: commits[m[1]].files }];
  if (p === repo + '/git/trees' && method === 'POST') { const t = 't' + (++n); trees[t] = body; return [201, { sha: t }]; }
  if (p === repo + '/git/commits' && method === 'POST') { const c = (++n).toString(16).padStart(40, '0'); commits[c] = { ...body, author: { name: (body.author || {}).name || 'metasj', date: new Date().toISOString() } }; return [201, { sha: c, html_url: 'https://github.com/' + REPO + '/commit/' + c }]; }
  if (p === repo + '/git/refs/heads/' + BRANCH && method === 'PATCH') {
    if (commits[body.sha].parents[0] !== head) return [422, { message: 'Update is not a fast forward' }];
    head = body.sha;
    commits[head].files = trees[commits[head].tree].tree.map(f => ({ filename: f.path, status: f.sha === null ? 'removed' : fileAt(f.path) == null ? 'added' : 'modified' }));
    for (const f of trees[commits[head].tree].tree) changed[f.path] = f.sha === null ? null : f.content;
    commits[head].snapshot = { ...changed };
    log.push(commits[head].message.split('\n')[0]);
    return [200, {}];
  }
  return [404, { message: 'not in this test: ' + method + ' ' + p }];
}

// ---- the Gatehouse, the Worker's own code over memory ----

const store = (() => {
  const pending = [], suggest = [], spent = {};
  return {
    pending, suggest,
    counts: post => ({ all: pending.length + suggest.length, post: pending.concat(suggest).filter(c => c.post === post).length }),
    addSuggestion: x => { suggest.push({ ...x }); }, suggestions: () => suggest.map(x => ({ ...x })),
    add: c => { pending.push({ ...c }); }, amend: () => false, list: () => pending.map(c => ({ ...c })),
    remove: id => { for (const l of [pending, suggest]) { const i = l.findIndex(c => c.id === id); if (i >= 0) l.splice(i, 1); } },
    once: k => (k in spent ? false : (spent[k] = 1, true)), misses: k => spent[k] || 0, miss: k => { spent[k] = (spent[k] || 0) + 1; },
    prune: () => {}, feedback: () => [], dropFeedback: () => {},
  };
})();
const keyOf = s => crypto.createHash('sha256').update(s).digest();
function answerOf(token) {   // what the puzzle wants, read the way the Worker reads it
  const raw = Buffer.from(String(token), 'base64url');
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(SECRET), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString());
}
const ghFetch = async (url, init) => { const [status, body] = github(init.method || 'GET', url, init.body ? JSON.parse(init.body) : null, init.headers.authorization); return new Response(JSON.stringify(body), { status }); };
const APP_KEY = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs1', format: 'pem' });
const db = (() => {
  const { DatabaseSync } = require('node:sqlite');
  const sql = new DatabaseSync(':memory:');
  sql.exec(fs.readFileSync(path.join(ROOT, 'worker/tally/schema.sql'), 'utf8'));
  return { prepare(text) {
    const q = sql.prepare(text.replace(/\?(\d+)/g, ':p$1'));
    const named = a => (a.length ? [Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v]))] : []);
    const bound = a => ({ run: async () => ({ meta: { changes: Number(q.run(...named(a)).changes) } }), first: async () => q.get(...named(a)) || null, all: async () => ({ results: q.all(...named(a)) }) });
    return { bind: (...a) => bound(a), ...bound([]) };
  } };
})();
async function gatehouse(route) {
  const { gateRoute } = await import(path.join(ROOT, 'worker/tally/gate.mjs'));
  const { d1Keys } = await import(path.join(ROOT, 'worker/tally/keys.mjs'));
  const req = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST' };
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  // Playwright skips the preflight, so refuse here what the Worker's would (tally.mjs): the browser's "Failed to fetch".
  if ('x-github-api-version' in req.headers()) return route.abort();
  let body = req.postData() || '';
  // The reader in this test clicks anywhere on the puzzle; the click is moved onto the answer, as a careful reader's would be.
  if (/\/gate\/puzzle$/.test(req.url())) { const b = JSON.parse(body), a = answerOf(b.token); if (typeof a.text === 'string') b.text = a.text; else { b.x = a.x; b.y = a.y; } body = JSON.stringify(b); }
  const request = new Request(req.url(), { method: req.method(), headers: req.headers(), body: req.method() === 'GET' ? undefined : body });
  const reply = (status, b) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  const env = { GATE_SECRET: SECRET, REPO, PASS_MIN_MS: '0', GH_APP_ID: '1', GH_APP_KEY: APP_KEY, ORIGINS: `http://localhost:${PORT}` };
  const res = await gateRoute(request, env, reply, true, { store, keys: d1Keys(db), fetcher: ghFetch });
  return route.fulfill({ status: res.status, headers: { ...cors, 'content-type': 'application/json' }, body: await res.text() });
}

// ---- the build, and a server for what it made ----

function build() {
  for (const [p, text] of Object.entries(changed)) { fs.mkdirSync(path.dirname(path.join(SITE, p)), { recursive: true }); fs.writeFileSync(path.join(SITE, p), text); }
  execFileSync('node', [path.join(SITE, 'bin/tln.js'), 'build'], { cwd: SITE, env: { ...process.env, TLN_DIR: SITE, TLN_OUT: path.join(SITE, 'out') }, stdio: 'pipe' });
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/markdown' };
const server = http.createServer((req, res) => {
  let f = path.join(SITE, 'out', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

// ---- the walk ----

const BASE = `http://localhost:${PORT}/`;
const steps = [];
const step = (name, fn) => steps.push([name, fn]);
const say = text => console.log('  ' + text);

async function browserFor(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', e => { throw new Error('page error: ' + e.message); });
  await page.route('https://api.github.com/**', route => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const [status, body] = github(r.method(), r.url(), r.postData() ? JSON.parse(r.postData()) : null, r.headers().authorization);
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.route('https://raw.githubusercontent.com/**', route => {
    const file = decodeURIComponent(new URL(route.request().url()).pathname).split('/').slice(4).join('/'), text = fileAt(file);
    return route.fulfill({ status: text == null ? 404 : 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'text/plain', body: text || '404' });
  });
  await page.route(GATE.replace(/\/gate\/?$/, '') + '/**', route => (/\/gate\//.test(route.request().url()) ? gatehouse(route)
    : route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{}' })));
  await page.route(/^https:\/\/(?!api\.github|raw\.github)/, route => (route.request().url().startsWith(GATE.replace(/\/gate\/?$/, '')) ? route.fallback() : route.fulfill({ status: 404, body: '' })));
  return page;
}

const KINDS = [
  { type: 'post', label: 'Essay', title: 'Trowel walk essay', url: 'e/trowel-walk-essay/', status: 'published' },
  { type: 'note', label: 'Wiki page', title: 'Trowel walk note', url: 'w/trowel-walk-note/', status: 'draft' },
];
const BODY = 'The opening paragraph, as first written.\n\n## A second part\n\nThe second part, as first written.\n';

let admin, reader;

step('sign in at the Gatehouse with the spare key', async () => {
  await admin.goto(BASE + 'gatehouse/');
  await admin.click('#trowel-desk summary');
  await admin.fill('#trowel-desk input[name=token]', 'wrong');
  await admin.click('#trowel-desk details button');
  await admin.waitForFunction(() => /Not signed in/.test(document.querySelector('.trowel-signin [role=status]').textContent));
  await admin.fill('#trowel-desk input[name=token]', TOKEN);
  await admin.fill('#trowel-desk input[name=name]', 'SJ');
  await admin.click('#trowel-desk details button');
  await admin.waitForSelector('#trowel-desk a[href="?new"]');
});

for (const k of KINDS) {
  step(`write a new ${k.label.toLowerCase()} (${k.status === 'draft' ? 'save as draft' : 'publish'}), clicking twice`, async () => {
    await admin.goto(BASE + 'gatehouse/?new');
    await admin.fill('.trowel-writer input[name=title]', k.title);
    await admin.check(`.trowel-writer input[value=${k.type}]`);
    await admin.fill('.trowel-writer textarea', BODY);
    const button = `.trowel-writer button[value=${k.status}]`;
    await admin.click(button);
    await admin.click(button, { force: true }).catch(() => {});      // a second, impatient click
    await admin.waitForSelector('.trowel-done');
    const made = Object.keys(changed).filter(p => p.endsWith('/' + k.title + '.md'));
    assert.strictEqual(made.length, 1, 'exactly one file');
    assert.strictEqual(log.filter(m => m.includes(k.title)).length, 1, 'exactly one commit');
    assert.match(changed[made[0]], new RegExp(`type: ${k.type}\\nstatus: ${k.status}`));
    assert.match(changed['content/ledger.jsonl'].trim().split('\n').pop(), new RegExp(`"kind":"${k.status === 'draft' ? 'draft' : 'new'}"`));
  });
  step(`a second ${k.label.toLowerCase()} of the same title is refused, with a link to the first`, async () => {
    await admin.goto(BASE + 'gatehouse/?new');
    await admin.fill('.trowel-writer input[name=title]', k.title.toUpperCase());
    await admin.click('.trowel-writer button[value=published]');
    await admin.waitForFunction(() => /already exists/.test(document.querySelector('.trowel-writer [role=status]').textContent));
    assert.ok(await admin.locator('.trowel-writer [role=status] a').count(), 'a link to the page that exists');
  });
}

step('the draft is under Drafts before any build, and publishing it there works', async () => {
  await admin.goto(BASE + 'gatehouse/?drafts');
  await admin.waitForSelector('.trowel-drafts li a');
  await admin.click(`.trowel-drafts a:has-text("${KINDS[1].title}")`);
  await admin.waitForSelector('.trowel-editor button[value=publish]');
  await admin.click('.trowel-editor button[value=publish]');
  await admin.waitForSelector('.trowel-done');
  assert.match(changed['content/garden/Trowel walk note.md'], /status: published/);
});

step('build', async () => { build(); });

for (const k of KINDS) {
  step(`${k.label}: one edit link, and the sidebar reads "name · log out" over "write · drafts"`, async () => {
    await admin.goto(BASE + k.url);
    await admin.waitForSelector('#trowel-box');
    const links = await admin.locator('#main a', { hasText: /^edit this page$/i }).count();
    assert.strictEqual(links, 1, 'one edit link');
    const lines = await admin.locator('#trowel-box p').allTextContents();
    assert.deepStrictEqual(lines.slice(0, 2), ['SJ · log out', 'write · drafts']);
    assert.strictEqual(await admin.locator('#nym').count(), 0, 'one account: no nym beside it');
  });
  step(`${k.label}: edit the second section in place, then the first; each a commit, the second built on the first`, async () => {
    await admin.waitForSelector('#main .sg-pen');
    const pens = admin.locator('#main .sg-pen');
    assert.strictEqual(await pens.count(), 2);
    await pens.nth(1).click();
    await admin.fill('.sg-editor textarea', '## A second part\n\nThe second part, edited in place.');
    await admin.click('.sg-editor button[type=submit]');
    await admin.waitForSelector('.sg-sent');
    await pens.nth(0).click();
    await admin.fill('.sg-editor textarea', 'The opening paragraph, edited in place.');
    await admin.click('.sg-editor button[type=submit]');
    await admin.waitForFunction(() => document.querySelectorAll('.sg-sent').length === 2);
    const text = changed[`content/${k.type === 'post' ? 'blog' : 'garden'}/${k.title}.md`];
    assert.match(text, /The opening paragraph, edited in place\.\n\n## A second part\n\nThe second part, edited in place\.\n/);
    assert.match(text, /updated: \d{4}-\d\d-\d\d/);
    assert.strictEqual(log.filter(m => m.startsWith('Gatehouse: edit ' + k.title)).length, 2);
  });
  step(`${k.label}: edit the whole page from its edit link`, async () => {
    await admin.click('#main a:text-is("edit this page")');
    await admin.waitForSelector('.trowel-editor textarea[name=body]');
    const body = await admin.inputValue('.trowel-editor textarea[name=body]');
    assert.match(body, /edited in place/, 'the editor opens the newest text, not the built one');
    await admin.fill('.trowel-editor textarea[name=body]', body + '\nA last line, from the whole-page editor.\n');
    await admin.click('.trowel-editor button[value=save]');
    await admin.waitForSelector('.trowel-done');
  });
}

step('the admin comments under the account\'s name: no name box, no puzzle, committed at once', async () => {
  await admin.goto(BASE + KINDS[0].url);
  await admin.waitForSelector('#comment-form');
  assert.ok(await admin.locator('#comment-form .who').isHidden(), 'no name to give');
  assert.ok(await admin.locator('#comment-form .puzzle').isHidden(), 'no puzzle');
  await admin.fill('#comment-form textarea[name=body]', 'A comment from the admin, signed once.');
  await admin.click('#comment-form button[type=submit]');
  await admin.waitForFunction(() => /Published as a commit/.test(document.querySelector('#comment-form .result').textContent));
  const file = Object.keys(changed).find(p => /^content\/comments\/\d+\//.test(p) && changed[p].includes('signed once'));
  assert.ok(file, 'a comment file');
  assert.match(changed[file], /author: "SJ"\n/);
  assert.match(changed[file], /status: "approved"/);
});

step('build', async () => { build(); });

for (const k of KINDS) {
  step(`${k.label}: a reader suggests new text for a section, solving the puzzle`, async () => {
    await reader.goto(BASE + k.url);
    await reader.click('#main a:text-is("edit this page")');
    await reader.waitForSelector('#main .sg-pen');
    await reader.locator('#main .sg-pen').nth(1).click();
    const was = await reader.inputValue('.sg-editor textarea');
    assert.match(was, /The second part, edited in place\./, 'the reader starts from the published text');
    await reader.fill('.sg-editor textarea', was.replace('The second part, edited in place.', 'The second part, as a reader would have it.'));
    await reader.fill('.sg-editor input[name=author]', 'A Reader');
    await reader.waitForSelector('.sg-editor .pz svg, .sg-editor .pz img, .sg-editor .pz canvas');
    await reader.click('.sg-editor .pz', { position: { x: 5, y: 5 } });
    await reader.waitForFunction(() => !document.querySelector('.sg-editor button[type=submit]').disabled);
    await reader.click('.sg-editor button[type=submit]');
    await reader.waitForSelector('.sg-sent');
    assert.ok(store.suggest.some(x => x.author.startsWith('A Reader') && x.body.includes('as a reader would have it')));
  });
}

step('the admin publishes both suggestions from the queue with one press', async () => {
  await admin.goto(BASE + 'gatehouse/');
  await admin.waitForSelector('#queue .gq-item');
  assert.strictEqual(await admin.locator('#queue .gq-suggest').count(), 2);
  const before = log.length;
  const rows = admin.locator('#queue .gq-item');
  await rows.nth(0).locator('.gq-yes').click();
  assert.strictEqual(log.length, before, 'a mark alone writes nothing');
  assert.match(await admin.textContent('#queue .gq-bar'), /1 marked, 1 still to decide/);
  // Leaving by a link asks first; staying writes nothing.
  let asked = '';
  admin.once('dialog', d => { asked = d.message(); d.dismiss(); });
  await admin.click('#trowel-desk a[href="?new"]');
  assert.match(asked, /1 item is still waiting/);
  assert.strictEqual(log.length, before);
  await rows.nth(1).locator('.gq-yes').click();
  await admin.waitForFunction(() => /2 published/.test((document.querySelector('#queue .gq-applied') || {}).textContent));
  assert.strictEqual(log.length, before + 1, 'one commit for both');
  assert.strictEqual(store.suggest.length, 0, 'the Gatehouse forgot them');
  for (const k of KINDS) assert.match(changed[`content/${k.type === 'post' ? 'blog' : 'garden'}/${k.title}.md`], /as a reader would have it/);
});

step('build, and the readers\' words are on both live pages', async () => {
  build();
  for (const k of KINDS) {
    await reader.goto(BASE + k.url);
    assert.match(await reader.textContent('#main article'), /as a reader would have it/);
    assert.match(await reader.textContent('#main article'), /edited in place/);
    assert.match(await reader.textContent('#main article'), /A last line, from the whole-page editor/);
  }
  await reader.goto(BASE + KINDS[0].url);
  assert.match(await reader.textContent('#main'), /A comment from the admin, signed once/);
  const ledger = changed['content/ledger.jsonl'].trim().split('\n').map(l => JSON.parse(l)).filter(e => /Trowel walk/.test(e.title || '') || /Trowel walk/.test(e.file || ''));
  say('Ledger: ' + ledger.map(e => e.kind + '/' + e.via).join(', '));
});

let invite, modPage;
step('the owner invites a moderator from the desk', async () => {
  await admin.goto(BASE + 'gatehouse/');
  await admin.fill('.trowel-people input[aria-label="Name of the person to invite"]', 'Ada');
  await admin.click('.trowel-people button:has-text("Make an invitation")');
  invite = await admin.locator('.trowel-invite').getAttribute('href');
  assert.match(invite, /\/gatehouse\/#invite=[\w-]+$/);
});
step('the moderator makes a passkey and is signed in for 60 days', async () => {
  await modPage.goto(invite);
  await modPage.fill('.trowel-signin input[name=name]', 'Ada');
  await modPage.click('.trowel-signin button');
  await modPage.waitForSelector('#trowel-desk a[href="?new"]');
  assert.match(await modPage.textContent('.trowel-welcome'), /^Welcome Ada, you are writing to \S+\/longestnow\. sign out$/);
  assert.strictEqual(await modPage.textContent('#trowel-box strong'), 'Ada', 'the sidebar names the same account');
  await modPage.waitForSelector('.trowel-recent li button');
  await modPage.waitForSelector('.trowel-ledger li a');
  const key = await modPage.evaluate(() => JSON.parse(localStorage.getItem('tln-trowel')));
  assert.ok(key.token.startsWith('gk_') && Math.round((key.expires - Date.now()) / 864e5) === 60);
  assert.strictEqual(await modPage.locator('.trowel-people').count(), 0, 'a moderator does not invite');
});
step('the moderator edits a section: committed under their name, no GitHub token in sight', async () => {
  await modPage.goto(BASE + KINDS[0].url);
  await modPage.waitForSelector('#main .sg-pen');
  assert.match(await modPage.textContent('.sg-bar'), /Saving adds your change to a moderation queue/);
  await modPage.locator('#main .sg-pen').nth(0).click();
  await modPage.fill('.sg-editor textarea', 'The opening paragraph, mended by Ada.');
  await modPage.click('.sg-editor button[type=submit]');
  await modPage.waitForSelector('.sg-sent');
  assert.strictEqual(await modPage.textContent('.sg-sent'), 'Saved as a commit.');
  assert.strictEqual(commits[head].author.name, 'Ada');
  assert.match(changed[`content/blog/${KINDS[0].title}.md`], /mended by Ada/);
});
step('signing out and in again takes one press', async () => {
  await modPage.click('#trowel-box a:has-text("log out")');
  await modPage.waitForFunction(() => !localStorage.getItem('tln-trowel') && document.readyState === 'complete' && !document.getElementById('trowel-box'));
  await modPage.goto(BASE + 'gatehouse/');
  await modPage.click('.trowel-passkey');
  await modPage.waitForSelector('#trowel-desk a[href="?new"]');
});
step('Undo takes the edit back', async () => {
  await modPage.locator('.trowel-recent li').first().locator('button').click();
  await modPage.waitForFunction(() => /Undone|Not undone/.test(document.querySelector('.trowel-recent li button').textContent));
  assert.strictEqual(await modPage.textContent('.trowel-recent li button'), 'Undone', await modPage.textContent('.trowel-recent li'));
  assert.doesNotMatch(changed[`content/blog/${KINDS[0].title}.md`], /mended by Ada/);
});
step('the owner removes the moderator, whose session ends at once', async () => {
  await admin.goto(BASE + 'gatehouse/');
  const row = admin.locator('.trowel-people li', { hasText: 'Ada' });
  await row.locator('button').click();
  await row.locator('button').click();
  await admin.waitForFunction(() => /Nobody holds a passkey/.test(document.querySelector('.trowel-people').textContent));
  await modPage.goto(BASE + KINDS[0].url);
  await modPage.waitForFunction(() => /please sign in again/.test(document.querySelector('#main article').textContent));
  assert.strictEqual(await modPage.evaluate(() => localStorage.getItem('tln-trowel')), null, 'the dead session is forgotten');
  await modPage.goto(BASE + 'gatehouse/');
  await modPage.waitForSelector('.trowel-passkey');
});

// Three waiting comments, for leaving part way and for the five quiet minutes.
const waitingComments = () => {
  for (const k of [1, 2, 3]) {
    const c = { id: '20260101T00000' + k + '-abcdef', post: '9001', page: '/w/mulch/', author: 'Guest ' + k, body: 'Held comment ' + k + '.', t: '2026-01-01T00:00:0' + k + 'Z' };
    store.pending.push(c);
  }
};
const committed = text => Object.values(changed).some(t => t && t.includes(text));
step('leaving part way commits what was marked, after asking, and says so on the next page', async () => {
  waitingComments();
  await admin.goto(BASE + 'gatehouse/');
  await admin.locator('#queue .gq-item').first().waitFor();
  const before = log.length;
  await admin.locator('#queue .gq-item').nth(0).locator('.gq-yes').click();
  let asked = '';
  admin.once('dialog', d => { asked = d.message(); d.accept(); });
  await admin.click('#trowel-desk a[href="?new"]');
  await admin.waitForFunction(() => location.search === '?new');
  await admin.waitForSelector('#trowel-desk .gq-applied');
  assert.match(await admin.textContent('#trowel-desk .gq-applied'), /1 published/);
  assert.match(asked, /2 items are still waiting.*1 mark is committed first/);
  assert.strictEqual(log.length, before + 1);
  assert.ok(committed('Held comment 1.') && !committed('Held comment 2.'));
  assert.strictEqual(store.pending.length, 2);
});
step('five quiet minutes commit the marks', async () => {
  await admin.addInitScript(() => { window.tlnGateIdle = 1500; });
  await admin.goto(BASE + 'gatehouse/');
  await admin.locator('#queue .gq-item').first().waitFor();
  const before = log.length;
  await admin.locator('#queue .gq-item').nth(0).locator('.gq-yes').click();
  await admin.waitForFunction(() => /1 published/.test(document.querySelector('#queue .gq-applied').textContent));
  assert.strictEqual(log.length, before + 1);
  assert.strictEqual(store.pending.length, 1);
});
step('a tab closed before the commit is finished by the next signed-in page', async () => {
  waitingComments();
  await admin.addInitScript(() => { window.tlnGateIdle = 300000; });
  await admin.goto(BASE + 'gatehouse/');
  await admin.locator('#queue .gq-item').first().waitFor();
  const before = log.length;
  await admin.locator('#queue .gq-item').nth(0).locator('.gq-yes').click();
  assert.strictEqual(log.length, before);
  admin.once('dialog', d => d.accept());   // the browser's own "leave this page?"
  await admin.goto(BASE + KINDS[0].url);
  await admin.waitForSelector('#trowel-box .gq-applied');
  assert.match(await admin.textContent('#trowel-box .gq-applied'), /1 published/);
  assert.strictEqual(log.length, before + 1);
  store.pending.length = 0;
});

(async () => {
  build();
  await new Promise(r => server.listen(PORT, r));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  admin = await browserFor(await browser.newContext({ viewport: { width: 1280, height: 900 } }));
  reader = await browserFor(await browser.newContext({ viewport: { width: 1280, height: 900 } }));
  modPage = await browserFor(await browser.newContext({ viewport: { width: 1280, height: 900 } }));
  const cdp = await modPage.context().newCDPSession(modPage);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  let failed = 0;
  for (const [name, fn] of steps) {
    try { await fn(); console.log('ok   ' + name); }
    catch (err) {
      failed++; console.log('FAIL ' + name + '\n     ' + String(err.message).split('\n').slice(0, 6).join('\n     '));
      await (modPage.url().includes(PORT) ? modPage : admin).screenshot({ path: path.join(os.tmpdir(), 'tln-e2e-fail.png'), fullPage: true }).catch(() => {});
      break;
    }
  }
  console.log(failed ? `\n${failed} step failed (screenshot: ${path.join(os.tmpdir(), 'tln-e2e-fail.png')})` : `\nall ${steps.length} steps passed; commits: ${log.length}`);
  await browser.close(); server.close();
  fs.rmSync(SITE, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
})();
