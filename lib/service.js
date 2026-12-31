'use strict';
// The one running process. It takes comments, edits, accounts and visits, and turns each into files.
// Readers never depend on it: whatever it changes is rebuilt into static pages, and if it stops,
// the site still reads; only the forms go quiet.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadVault, readJson, paths, urlOf, esc } = require('./core');
const { openAccounts, capabilities, can, POINTS } = require('./accounts');
const puzzles = require('./puzzles');
const ops = require('./ops');
const views = require('./views');
const anchors = require('./anchors');
const patterns = require('../theme/patterns');
const tally = require('./tally');
const feedback = require('./feedback');

const HTML = 'text/html; charset=utf-8';
const TYPES = { '.html': HTML, '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

// An error the visitor should see, with the HTTP status that fits it.
const refuse = (status, message) => Object.assign(new Error(message), { status });

// What may this person do to this page? Edit it directly, only suggest, or nothing until they have a name.
function editRights(user, page) {
  if (!user) return 'none';
  const named = page.editors.includes(user.name) || page.author === user.name;
  if (named || can(user, 'write-posts')) return 'direct';
  if (page.type === 'note' && !page.editors.length && can(user, 'edit-wiki')) return 'direct';
  return 'suggest';
}

function createService({ dir, out, preview, build, passMinMs = 3000 }) {
  const { data } = paths(dir);
  fs.mkdirSync(data, { recursive: true });
  const secretFile = path.join(data, 'secret');
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(24).toString('hex'), { mode: 0o600 });
  const secret = fs.readFileSync(secretFile, 'utf8');

  const users = openAccounts(dir);
  const spentPasses = new Set();   // a puzzle pass buys one comment
  const misses = new Map();        // wrong clicks per puzzle; three and it is void
  const lastCounted = new Map();   // per account, when a page view last earned a point

  // ---- who is asking ----

  const sign = text => crypto.createHmac('sha256', secret).update(text).digest('hex').slice(0, 32);

  function whoIs(req) {
    const cookie = (req.headers.cookie || '').match(/(?:^|;\s*)tln=([^.;]+)\.([0-9a-f]+)/);
    return cookie && sign(cookie[1]) === cookie[2] ? users.get(cookie[1]) : undefined;
  }

  function signIn(res, name) {
    const id = name.toLowerCase();
    res.setHeader('set-cookie', `tln=${id}.${sign(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`);
    users.signedIn(name);
  }

  // What the page script is told about the visitor. Points are deliberately not in it.
  function describe(user) {
    if (!user) return null;
    const abilities = capabilities(user);
    const vault = abilities.includes('queue') ? loadVault(dir) : null;
    const waiting = vault ? [...Object.values(vault.comments).flat(), ...Object.values(vault.suggestions).flat()].filter(item => item.status === 'pending').length : 0;
    return { name: user.name, can: abilities, waiting };
  }

  // ---- plumbing ----

  function send(res, status, body, type = 'application/json') {
    res.writeHead(status, { 'content-type': type });
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  }

  const redirect = (res, location) => { res.writeHead(303, { location }); res.end(); };

  function readBody(req, limit = 300000) {
    return new Promise((resolve, reject) => {
      let text = '';
      req.on('data', chunk => { text += chunk; if (text.length > limit) { reject(refuse(413, 'too large')); req.destroy(); } });
      req.on('end', () => resolve(text));
      req.on('error', reject);
    });
  }

  const readForm = async req => new URLSearchParams(await readBody(req));

  function serveFile(res, root, pathname) {
    let file = path.join(root, path.normalize(decodeURIComponent(pathname)));
    const inside = file === root || file.startsWith(root + path.sep); // never a sibling folder that merely shares the prefix
    if (!inside || !fs.existsSync(file)) throw refuse(404, 'There is no page at this address.');
    if (fs.statSync(file).isDirectory()) {
      if (!pathname.endsWith('/')) { res.writeHead(301, { location: pathname + '/' }); return res.end(); }
      file = path.join(file, 'index.html');
      if (!fs.existsSync(file)) throw refuse(404, 'There is no page at this address.');
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }

  // ---- calls made by the page script (JSON in, JSON out) ----

  const api = {
    // Once per page view: count the visit, and say who the visitor is and what puzzle they would face.
    visit(req, res, body) {
      const user = whoIs(req);
      if (/^\d+$/.test(String(body.id || ''))) {
        const file = path.join(data, 'visits.json');
        const visits = readJson(file, {});
        visits[body.id] = (visits[body.id] || 0) + 1;
        fs.writeFileSync(file, JSON.stringify(visits));
        if (user && Date.now() - (lastCounted.get(user.name) || 0) > 10000) {
          lastCounted.set(user.name, Date.now());
          users.award(user.name, POINTS.visit);
          users.seen(user.name);
        }
      }
      return { user: describe(user && users.get(user.name)), challenge: puzzles.deal(secret) };
    },

    // The Tally, for when the site runs on its own service: the same counters the Tally Worker keeps.
    // Behind Cloudflare the country arrives as a header; otherwise it is not known.
    tally(req, res, body) {
      return tally.hit(tally.fileStore(path.join(data, 'tally.json')), body,
        { country: req.headers['cf-ipcountry'], agent: req.headers['user-agent'] || '' });
    },

    // Feedback from the sidebar link: kept in data/feedback.jsonl with the page, the time and any name given.
    feedback(req, res, body) {
      fs.appendFileSync(path.join(data, 'feedback.jsonl'), JSON.stringify(feedback.clean(body)) + '\n');
      return { ok: true };
    },

    // A fresh puzzle on request: another picture, or the typed-word kind for readers who cannot see pictures.
    challenge(req, res, body) {
      return { challenge: puzzles.deal(secret, { kind: body.kind === 'word' ? 'word' : undefined }) };
    },

    // An author keeps a pattern they have made. Only its settings are accepted; the drawing is made again here.
    pattern(req, res, body) {
      const user = whoIs(req);
      if (!can(user, 'edit-wiki')) throw refuse(403, 'saving a pattern takes an account');
      const made = patterns.make(body);
      const media = path.join(paths(dir).content, 'media');
      fs.mkdirSync(media, { recursive: true });
      fs.writeFileSync(path.join(media, made.name), made.svg);
      build();
      return { name: made.name };
    },

    // An answer to a puzzle: a click, or a typed word. Right: a pass. Wrong: a fresh puzzle after three tries.
    puzzle(req, res, body) {
      const tries = misses.get(body.token) || 0;
      if (tries >= 3) return { pass: null, challenge: puzzles.deal(secret) };
      const { verdict, pass } = puzzles.judge(secret, body);
      if (verdict === 'ok') return { pass };
      misses.set(body.token, tries + 1);
      const spent = verdict !== 'miss' || tries + 1 >= 3;
      return { pass: null, challenge: spent ? puzzles.deal(secret) : null };
    },

    // One door for joining and for signing in: a new name makes an account, a known one needs its password.
    account(req, res, body) {
      const name = String(body.name || '').trim(), password = String(body.password || '');
      if (users.get(name)) {
        if (!users.verify(name, password)) throw refuse(403, 'that name is taken; if it is yours, give its password');
      } else {
        users.create(name, { password });
      }
      signIn(res, name);
      return { user: describe(users.get(name)) };
    },

    logout(req, res) {
      res.setHeader('set-cookie', 'tln=; Path=/; Max-Age=0');
      return { user: null };
    },

    comment(req, res, body) {
      const user = whoIs(req);
      if (body.website) return { status: 'held' }; // the honeypot field: accept and quietly drop
      const page = loadVault(dir).posts.find(p => p.id === String(body.post) && p.status === 'published' && p.comments === 'open');
      if (!page) throw refuse(400, 'comments are closed here');
      const author = user ? user.name : String(body.author || '').trim();
      const text = String(body.body || '').trim();
      if (!author || !text || text.length > 5000) throw refuse(400, 'a name and a comment are both needed');

      if (!user) { // members skip the puzzle; strangers show a pass
        const verdict = puzzles.checkPass(secret, body.pass, Date.now(), { minMs: passMinMs });
        if (verdict !== 'ok') throw refuse(400, `puzzle: ${verdict}`);
        if (spentPasses.has(body.pass)) throw refuse(400, 'that puzzle was already used; solve a fresh one');
        spentPasses.add(body.pass);
      }

      const publishNow = can(user, 'moderate');
      ops.addItem(dir, 'comments', page.id, { author, body: text, via: 'form', status: publishNow ? 'approved' : 'pending', anchor: anchors.clean(body.anchor) });
      if (user) users.award(user.name, POINTS.comment);
      if (publishNow) {
        ops.log(dir, { id: page.id, kind: 'comment', by: author });
        build();
      }
      return { status: publishNow ? 'published' : 'held', user: describe(user && users.get(user.name)) };
    },
  };

  // ---- pages for signed-in people ----

  // A site with a repository (site.json "repo") is written in one way only, through the Gatehouse's editor, which commits
  // to GitHub: then a page made on this computer's preview is in the repository too, and every editor finds it.
  // Without one (the tests' sample site, or a site kept only on disk) the service's own forms write here.
  const writesToRepo = () => !!readJson(path.join(dir, 'site.json'), {}).repo;

  function queueAction(user, form) {
    const what = form.get('what'), post = form.get('post'), id = form.get('id'), action = form.get('action');
    const moderator = can(user, 'moderate');
    if (what === 'comments' && action === 'approve') {
      const comment = ops.setItem(dir, what, post, id, { status: 'approved', body: form.get('body') });
      ops.log(dir, { id: post, kind: 'comment', by: comment.author, note: `approved by ${user.name}` });
    } else if (what === 'comments' && action === 'spam') {
      ops.setItem(dir, what, post, id, { status: 'spam' });
    } else if (what === 'comments' && action === 'save' && moderator) {
      ops.setItem(dir, what, post, id, { body: form.get('body'), edited_by: user.name });
      ops.log(dir, { id: post, kind: 'comment-edit', by: user.name });
    } else if (what === 'comments' && action === 'delete' && moderator) {
      ops.removeItem(dir, what, post, id);
      ops.log(dir, { id: post, kind: 'comment-delete', by: user.name });
    } else if (what === 'suggestions' && action === 'apply') {
      ops.applySuggestion(dir, post, id, user.name);
    } else if (what === 'suggestions' && action === 'reject') {
      ops.setItem(dir, what, post, id, { status: 'rejected' });
    } else {
      throw refuse(400, 'That action is not available.');
    }
  }

  // Save from the edit page: text, then title (which moves the address), then publication.
  function saveEdit(user, page, form) {
    const body = (form.get('body') || '').replace(/\r\n/g, '\n');
    const title = (form.get('title') || '').trim();
    const note = (form.get('summary') || '').slice(0, 120);
    if (!body.trim()) throw new Error('An empty page cannot be saved.');
    if (body.trim() !== page.body.trim()) ops.saveBody(dir, page.id, body, { by: user.name, base: form.get('base'), note });
    if (title && title !== page.title) ops.rename(dir, page.id, { title, by: user.name });
    if (form.get('action') === 'publish') ops.publish(dir, page.id, { by: user.name });
    build();
    const saved = loadVault(dir).posts.find(p => p.id === page.id);
    return (saved.status === 'published' ? '/' : '/preview/') + urlOf(saved);
  }

  const pages = {
    async queue(req, res, url, user) {
      if (!can(user, 'queue')) throw refuse(403, 'The review queue is for reviewers.');
      if (req.method === 'POST') {
        queueAction(user, await readForm(req));
        build();
        return redirect(res, '/queue');
      }
      send(res, 200, views.queue({ vault: loadVault(dir), user, mayModerate: can(user, 'moderate') }), HTML);
    },

    async new(req, res, url, user) {
      if (writesToRepo()) return redirect(res, '/gatehouse/?new');
      if (!can(user, 'edit-wiki')) throw refuse(403, 'Starting a page takes an account. Give a name in the box at the side of any page.');
      const mayWritePosts = can(user, 'write-posts');
      if (req.method !== 'POST') return send(res, 200, views.newPage({ mayWritePosts }), HTML);
      const form = await readForm(req);
      const type = form.get('type') === 'post' && mayWritePosts ? 'post' : 'note';
      try {
        const made = ops.create(dir, form.get('title'), { type, by: user.name });
        build();
        redirect(res, '/edit/' + urlOf(loadVault(dir).posts.find(p => p.id === made.id)));
      } catch (err) {
        send(res, 400, views.newPage({ mayWritePosts, error: err.message, title: form.get('title') || '' }), HTML);
      }
    },

    async edit(req, res, url, user) {
      if (writesToRepo()) return redirect(res, '/gatehouse/?url=' + encodeURIComponent(url.pathname.replace(/^\/edit\//, '')));
      const page = loadVault(dir).posts.find(p => '/edit/' + urlOf(p) === url.pathname);
      if (!page) throw refuse(404, 'There is no page at this address to edit.');
      const rights = editRights(user, page);
      if (page.status !== 'published' && rights !== 'direct' && !can(user, 'see-drafts')) throw refuse(404, 'There is no page at this address to edit.');
      if (req.method !== 'POST') return send(res, 200, views.editPage({ page, user, rights }), HTML);
      if (rights === 'none') throw refuse(401, 'Editing takes a name. Give one in the box at the side of any page.');

      const form = await readForm(req);
      if (rights === 'direct') {
        try { return redirect(res, saveEdit(user, page, form)); }
        catch (err) { return send(res, 409, views.editPage({ page, user, rights, error: err.message }), HTML); }
      }
      if (!(form.get('body') || '').trim()) throw refuse(400, 'An empty page cannot be suggested.');
      ops.addItem(dir, 'suggestions', page.id, { author: user.name, body: form.get('body'), summary: (form.get('summary') || '').slice(0, 120), butler: 'unparsed' });
      send(res, 200, views.message('Sent for review', `Thank you. Your suggested change to <a href="/${urlOf(page)}">${esc(page.title)}</a> is waiting in the review queue.`), HTML);
    },

    async drafts(req, res, url, user) {
      if (writesToRepo()) return redirect(res, '/gatehouse/?drafts');
      if (!can(user, 'see-drafts')) throw refuse(403, 'Drafts are for editors.');
      send(res, 200, views.drafts({ pages: loadVault(dir).posts.filter(p => p.status !== 'published') }), HTML);
    },

    // The same site, built with drafts included, shown only to editors.
    async preview(req, res, url, user) {
      if (!can(user, 'see-drafts')) throw refuse(403, 'Drafts are for editors.');
      serveFile(res, preview, url.pathname.replace(/^\/preview/, '') || '/');
    },

    async people(req, res, url, user) {
      if (!can(user, 'people')) throw refuse(403, 'This page is for the site’s maintainers.');
      send(res, 200, views.people({ users: users.list(), showLogins: url.searchParams.has('logins') }), HTML);
    },

    async account(req, res, url, user) {
      if (!user) throw refuse(401, 'Sign in first, with the box at the side of any page.');
      let error = '';
      if (req.method === 'POST') {
        const password = (await readForm(req)).get('password') || '';
        if (password.length < 6) error = 'Use at least six characters.';
        else users.setPassword(user.name, password);
      }
      const fresh = users.get(user.name);
      send(res, error ? 400 : 200, views.account({ user: fresh, abilities: capabilities(fresh), error }), HTML);
    },
  };

  // ---- the server: API calls, then pages for members, then plain files ----

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const isApi = url.pathname.startsWith('/api/');
    try {
      if (isApi) {
        const name = url.pathname.slice(5), call = api[name];
        if (!call || req.method !== 'POST') throw refuse(404, 'no such call');
        // One account: on a site with a repository, people are the Gatehouse's (moderators) or readers with nyms,
        // the same here as on the live site. The service's own names, sign-in and comment box stay silent, so
        // the page script finds no service and uses the Gatehouse, exactly as longestnow.org does.
        if (writesToRepo() && ['visit', 'account', 'logout', 'comment', 'challenge', 'puzzle'].includes(name)) throw refuse(404, 'this site signs in at the Gatehouse');
        return send(res, 200, await call(req, res, JSON.parse((await readBody(req)) || '{}')));
      }
      const section = url.pathname.split('/')[1];
      if (Object.hasOwn(pages, section)) return await pages[section](req, res, url, whoIs(req));
      serveFile(res, out, url.pathname);
    } catch (err) {
      const status = err.status || (err instanceof SyntaxError ? 400 : 500);
      if (isApi) send(res, status, { error: err.message });
      else send(res, status, views.message('Not available', esc(err.message)), HTML);
    }
  });
}

module.exports = { createService, editRights };
