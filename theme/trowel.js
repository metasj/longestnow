// The Gatehouse's editor: moderators edit the live, static site. (The file keeps its first name, trowel.js.)
//
// GitHub Pages serves only files, so signing in happens at the Gatehouse (the Worker, worker/tally/keys.mjs).
// A moderator signs in at /gatehouse/ with a passkey; the Gatehouse holds the one key to the repository and
// makes each save a commit under content/. The spare key is a GitHub fine-grained token, kept in the browser
// and sent to api.github.com. Either way a save changes the page's markdown and appends a line to the Ledger
// (content/ledger.jsonl), and the usual Pages build republishes the site about a minute later.
//
// Parts, named for the glossary (docs/glossary.md), all under "Gatehouse":
//   the key      the stored sign-in: a 60-day session (or the token), the name, the repository
//   the desk     the page at /gatehouse/: sign in, open a page, edit, save, undo, moderate
//   the mark     the "Edit this page" link and the sidebar note shown on every page once signed in
//   Ledger line  the one-line record of an edit, the same shape lib/ledger.js writes locally
//   the queue    readers' comments and suggestions, approved here as commits (docs/gate.md)
//   Write        a new essay or wiki page, the same steps for both (theme/pagekit.js), made as one commit
//   Drafts       pages saved with status: draft, listed from the build's drafts.json and the Ledger
//   Section save the in-place edit of one section (theme/suggest.js), committed at once
(function () {
  'use strict';
  var SITE = new URL('../', document.currentScript.src);
  var API = 'https://api.github.com';
  var KEY = 'tln-trowel';
  var LEDGER = 'content/ledger.jsonl';
  var GATE = document.documentElement.dataset.gate ? new URL(document.documentElement.dataset.gate, SITE) : null;
  var kit = window.tlnPagekit;

  // ---- the key: kept for this tab only, or on this device if the admin asks ----

  function store(kind) { try { return window[kind]; } catch (e) { return null; } }
  function loadKey() {
    var read = function (kind) { var s = store(kind); try { return s ? JSON.parse(s.getItem(KEY)) : null; } catch (e) { return null; } };
    var tab = read('sessionStorage'), kept = read('localStorage'), key = tab || kept;
    // One account: a passkey sign-in replaces a token this tab still holds from before.
    if (tab && !tab.session && kept && kept.session) { store('sessionStorage').removeItem(KEY); key = kept; }
    if (key && key.expires && key.expires <= Date.now()) { forgetKey(); return null; }
    return key;
  }
  // The Gatehouse's address travels with a session: a project's own page does not name it.
  function gateOf(key) { return key && key.gate ? new URL(key.gate) : GATE; }
  function signOut(key) {
    var done = function () { forgetKey(); location.reload(); };
    var out = function () { if (key.session) gateAsk(key, 'key/signout', {}).then(done, done); else done(); };
    if (marked()) writeMarks(key).then(out, function (err) { alert('Your marks could not be committed, so you are still signed in: ' + err.message); }); else out();
  }
  function saveKey(key, remember) {
    forgetKey();
    var s = store(remember ? 'localStorage' : 'sessionStorage');
    if (s) s.setItem(KEY, JSON.stringify(key));
  }
  // The account's one name: what it signs comments, edits and new pages with. Chosen at sign-in, changed on the desk.
  function nameOf(key) { return String((key && (key.name || key.login)) || 'admin').replace(/\s+/g, ' ').trim().slice(0, 60); }

  function forgetKey() {
    ['sessionStorage', 'localStorage'].forEach(function (kind) { var s = store(kind); if (s) s.removeItem(KEY); });
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var name in attrs || {}) node.setAttribute(name, attrs[name]);
    if (text != null) node.textContent = text;
    return node;
  }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }

  // ---- GitHub, through its REST API ----

  function gh(key, method, url, body) {
    var at = API + url;
    if (key.session) at = new URL('repo/' + url.replace('/repos/' + key.repo + '/', ''), gateOf(key));
    var headers = { 'accept': 'application/vnd.github+json', 'authorization': 'Bearer ' + key.token, 'content-type': 'application/json' };
    // Only GitHub is told the API version. The Gatehouse adds its own, and its preflight refuses the header.
    if (!key.session) headers['x-github-api-version'] = '2022-11-28';
    return fetch(at, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    }).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try { json = text ? JSON.parse(text) : null; } catch (e) {}
        // A session that has ended, or been removed, is forgotten: the next page shows the way back in.
        if (res.status === 401 && key.session) forgetKey();
        if (!res.ok) {
          var err = new Error((json && (json.message || json.error)) || ('GitHub answered ' + res.status));
          err.status = res.status;
          throw err;
        }
        return json;
      });
    });
  }

  // ---- the Gatehouse: comments waiting, asked for with the same key ----

  function gateAsk(key, step, body) {
    var headers = { 'content-type': 'application/json' };
    if (key) headers.authorization = 'Bearer ' + key.token;
    return fetch(new URL(step, gateOf(key)), {
      method: body ? 'POST' : 'GET',
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    }).then(function (res) {
      return res.json().then(function (json) {
        if (res.status === 401 && key && key.session) forgetKey();
        if (!res.ok) { var err = new Error(json.error || ('the Gatehouse answered ' + res.status)); err.status = res.status; throw err; }
        return json;
      });
    });
  }

  var encodePath = function (p) { return p.split('/').map(encodeURIComponent).join('/'); };
  var fromBase64 = function (b64) {
    var bin = atob(String(b64).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  };

  // A file's text and blob sha at a commit, or null if it is not there. Large files come through the blob API.
  function readFile(key, path, ref) {
    return gh(key, 'GET', '/repos/' + key.repo + '/contents/' + encodePath(path) + '?ref=' + encodeURIComponent(ref)).then(function (file) {
      if (file.content || !file.size) return { sha: file.sha, text: fromBase64(file.content || '') };
      return gh(key, 'GET', '/repos/' + key.repo + '/git/blobs/' + file.sha).then(function (blob) { return { sha: file.sha, text: fromBase64(blob.content) }; });
    }, function (err) { if (err.status === 404) return null; throw err; });
  }

  // One commit holding every file in `files` ({path: text}), on top of `head`. Refuses to move the branch backwards.
  function commit(key, head, files, message) {
    if (key.session) return gateAsk(key, 'repo/commit', { head: head, files: files, message: message });
    return gh(key, 'GET', '/repos/' + key.repo + '/git/commits/' + head).then(function (parent) {
      var tree = Object.keys(files).map(function (path) {
        var entry = { path: path, mode: '100644', type: 'blob' };
        if (files[path] === null) entry.sha = null; else entry.content = files[path];   // null takes the file away
        return entry;
      });
      return gh(key, 'POST', '/repos/' + key.repo + '/git/trees', { base_tree: parent.tree.sha, tree: tree });
    }).then(function (tree) {
      return gh(key, 'POST', '/repos/' + key.repo + '/git/commits', { message: message, tree: tree.sha, parents: [head] });
    }).then(function (made) {
      return gh(key, 'PATCH', '/repos/' + key.repo + '/git/refs/heads/' + encodeURIComponent(key.branch), { sha: made.sha, force: false }).then(function () { return made; });
    });
  }

  // ---- pages: header and body, the way the engine writes them ----

  var HEADER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/;
  function split(text) {
    var m = text.match(HEADER);
    return m ? { header: m[1], body: text.slice(m[0].length) } : { header: '', body: text };
  }
  function field(header, name) {
    var m = header.match(new RegExp('^' + name + ':[ \\t]*(.*)$', 'm'));
    return m ? m[1].trim().replace(/^(['"])(.*)\1$/, '$2') : '';
  }
  function setField(header, name, value) {
    var line = name + ': ' + value, re = new RegExp('^' + name + ':.*$', 'm');
    return re.test(header) ? header.replace(re, line) : header.replace(/\s*$/, '') + '\n' + line;
  }
  var today = function () { return new Date().toISOString().slice(0, 10); };

  // The same count lib/ledger.js makes: lines added and removed, as a bag of lines.
  function lineCounts(before, after) {
    var bag = Object.create(null), added = 0, removed = 0;
    before.split('\n').forEach(function (l) { bag[l] = (bag[l] || 0) + 1; });
    after.split('\n').forEach(function (l) { if (bag[l]) bag[l]--; else added++; });
    for (var l in bag) removed += bag[l];
    return { added: added, removed: removed };
  }

  // ---- the mark: on every page, once signed in ----

  function mark(key) {
    var accountBox = document.getElementById('account');
    var post = document.querySelector('#main .post:not(.stream)[data-id]');
    var desk = new URL('gatehouse/', SITE);
    if (post) {
      var head = document.querySelector('#main .head');
      // The page's own "edit this page" (under the title) is the one link; add one only where a page has none.
      if (head && !head.querySelector('.trowel-edit, .edit-link')) {
        var p = el('p', { 'class': 'trowel-edit' });
        add(p, el('a', { href: desk.href + '?id=' + encodeURIComponent(post.dataset.id) }, 'Edit this page'));
        head.appendChild(p);
      }
    }
    // The engine's own "Edit" links point at the local service, which the live site does not have: send them here.
    if (post) {
      document.querySelectorAll('#main a[href*="edit/"]').forEach(function (a) {
        if (/(^|\/)edit\//.test(a.getAttribute('href'))) a.href = desk.href + '?id=' + encodeURIComponent(post.dataset.id);
      });
    }
    if (accountBox && !document.getElementById('trowel-box')) {
      // Two lines: who, and the way out; then the two things to do.
      var box = el('div', { id: 'trowel-box', 'class': 'box' });
      var line = el('p');
      var out = el('a', { href: '#' }, 'log out');
      out.addEventListener('click', function (e) { e.preventDefault(); signOut(key); });
      var who = el('a', { href: desk.href, title: 'The Gatehouse desk' }); who.appendChild(el('strong', {}, nameOf(key)));
      add(line, who, document.createTextNode(' · '), out);
      var todo = el('p');
      add(todo, el('a', { href: desk.href + '?new' }, 'write'), document.createTextNode(' · '), el('a', { href: desk.href + '?drafts' }, 'drafts'));
      add(box, line, todo);
      accountBox.parentNode.insertBefore(box, accountBox.nextSibling);
      var say = function (result) { if (result && saidOf(result)) { var p = el('p', { 'class': 'gq-applied', role: 'status' }); sayInto(p, result); box.appendChild(p); } };
      // Comments and notes waiting at the Gatehouse, if any: a link straight to them.
      if (gateOf(key) && !document.getElementById('trowel-desk')) { say(takeSaid()); finishMarks(key).then(say, function () {}).then(function () { return gateAsk(key, 'queue'); }).then(function (q) {
        var n = q.comments.length, x = (q.suggestions || []).length, f = q.feedback.length;
        if (!n && !x && !f) return;
        var plural = function (k, word) { return k ? k + ' ' + word + (k === 1 ? '' : 's') : ''; };
        var waiting = el('p');
        add(waiting, el('a', { href: desk.href + '#queue' }, [plural(n, 'comment'), plural(x, 'suggestion'), plural(f, 'note')].filter(Boolean).join(', ') + ' waiting'));
        box.appendChild(waiting);
      }, function () {}); }
    }
  }

  // ---- the desk: /gatehouse/ ----

  function deskPage(desk) {
    var repo = desk.dataset.repo, branch = desk.dataset.branch || 'main';
    var key = loadKey();
    desk.textContent = '';
    // An invitation is opened even by someone already signed in: the owner adding their own passkey.
    var invite = (location.hash.match(/^#invite=([\w-]+)$/) || [])[1];
    if (invite && GATE) return enrol(desk, repo, branch, invite);
    if (!key || key.repo !== repo) return doors(desk, repo, branch);
    // What was committed on the way here is said at the top of whichever view this is.
    var earlier = takeSaid();
    if (earlier && saidOf(earlier)) { var note = el('p', { 'class': 'gq-applied', role: 'status' }); sayInto(note, earlier); desk.appendChild(note); }
    var params = new URLSearchParams(location.search);
    if (params.has('new')) return writer(desk, key, params);
    if (params.has('drafts')) return draftsList(desk, key);
    if (params.get('file') || params.get('id') || params.get('url')) return editor(desk, key, params);
    home(desk, key);
  }

  // ---- passkeys (worker/tally/keys.mjs) ----

  var b64u = function (buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var unb64u = function (s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); };
  var rpId = location.hostname.replace(/^www\./, '');

  function started(session, repo, branch) {
    saveKey({ token: session.token, session: true, name: session.name, role: session.role, expires: session.expires, repo: repo, branch: branch, gate: GATE.href }, true);
    history.replaceState(null, '', location.pathname);
    location.reload();   // the sidebar and the desk are both drawn from the new key
  }

  function createPasskey(invite, name) {
    return gateAsk(null, 'key/challenge', {}).then(function (c) {
      return navigator.credentials.create({ publicKey: {
        challenge: unb64u(c.challenge), rp: { id: rpId, name: 'The Longest Now' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: name, displayName: name },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, attestation: 'none'
      } });
    }).then(function (cred) {
      var r = cred.response;
      return gateAsk(null, 'key/enrol', { invite: invite, name: name, credential: b64u(cred.rawId), publicKey: b64u(r.getPublicKey()),
        clientData: b64u(r.clientDataJSON), authData: b64u(r.getAuthenticatorData()) });
    });
  }

  function usePasskey() {
    return gateAsk(null, 'key/challenge', {}).then(function (c) {
      return navigator.credentials.get({ publicKey: { challenge: unb64u(c.challenge), rpId: rpId, userVerification: 'required' } });
    }).then(function (cred) {
      var r = cred.response;
      return gateAsk(null, 'key/signin', { credential: b64u(cred.rawId), clientData: b64u(r.clientDataJSON), authData: b64u(r.authenticatorData), signature: b64u(r.signature) });
    });
  }

  var refused = function (err) { return err.name === 'NotAllowedError' ? 'the passkey was not given' : err.message; };

  function enrol(desk, repo, branch, invite) {
    var form = el('form', { 'class': 'edit trowel-signin' });
    var named = el('input', { name: 'name', maxlength: '60', autocomplete: 'nickname', required: '', placeholder: 'As your edits should be signed' });
    var status = el('p', { 'class': 'quiet', role: 'status' });
    var label = el('label', {}, 'Your name on the site '); label.appendChild(named);
    add(form, el('p', {}, 'Welcome, moderator. Choose a name and save a passkey: from then on a touch, a face or your device’s PIN signs you in.'), label, el('p'), el('button', {}, 'Create my passkey'), status);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.textContent = 'Waiting for your device…';
      createPasskey(invite, named.value.replace(/\s+/g, ' ').trim()).then(function (s) { started(s, repo, branch); })
        .catch(function (err) { status.textContent = 'Not yet: ' + refused(err) + '.'; });
    });
    desk.appendChild(form);
  }

  // The way in: a passkey where the Gatehouse has them set up, with the token folded away as the spare key.
  function doors(desk, repo, branch) {
    var spare = function () { signIn(desk, repo, branch); };
    if (!GATE || !window.PublicKeyCredential) return spare();
    gateAsk(null, 'key/status').then(function (s) {
      if (!s.ready) return spare();
      var status = el('p', { 'class': 'quiet', role: 'status' });
      var go = el('button', { type: 'button', 'class': 'trowel-passkey' }, 'Sign in with your passkey');
      go.addEventListener('click', function () {
        status.textContent = 'Waiting for your device…';
        usePasskey().then(function (got) { started(got, repo, branch); }, function (err) { status.textContent = 'Not signed in: ' + refused(err) + '.'; });
      });
      var other = el('details');
      add(other, el('summary', {}, 'Use the spare key: a GitHub token'));
      add(desk, el('p', {}, 'Moderators sign in here. New to it? Ask SJ for an invitation.'), go, status, other);
      signIn(other, repo, branch);
    }, spare);
  }

  // Who holds a key, for the owner to see, invite and remove.
  function people(desk, key) {
    var section = el('section', { 'class': 'trowel-people' });
    var list = el('ul', { 'class': 'plain' });
    var form = el('form', { 'class': 'trowel-name' });
    var who = el('input', { maxlength: '60', required: '', placeholder: 'Their name', 'aria-label': 'Name of the person to invite' });
    var owner = el('input', { type: 'checkbox' });
    var keep = el('label', { 'class': 'inline' }); add(keep, owner, document.createTextNode(' an owner, who may invite and remove'));
    var out = el('p', { role: 'status' });
    add(form, document.createTextNode('Invite: '), who, document.createTextNode(' '), keep, document.createTextNode(' '), el('button', {}, 'Make an invitation'));
    add(section, el('h2', {}, 'Site moderators'), list, form, out);
    function draw() {
      gateAsk(key, 'key/people').then(function (got) {
        list.textContent = '';
        if (!got.people.length) list.appendChild(el('li', { 'class': 'quiet' }, 'Nobody holds a passkey yet. Invite yourself first, as an owner.'));
        got.people.forEach(function (p) {
          var li = el('li');
          var out = el('button', { type: 'button' }, 'Remove');
          add(li, el('strong', {}, p.name), el('span', { 'class': 'ctx' }, ' ' + p.role + ' since ' + String(p.t).slice(0, 10) + (p.id === got.you ? ' (you)' : '') + ' '), p.id === got.you ? null : out);
          out.addEventListener('click', function () {
            if (out.textContent === 'Remove') { out.textContent = 'Remove ' + p.name + '?'; return; }
            out.disabled = true;
            gateAsk(key, 'key/remove', { id: p.id }).then(draw, function (err) { out.textContent = err.message; });
          });
          list.appendChild(li);
        });
      }, function (err) { list.textContent = 'Could not read the list: ' + err.message; });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      out.textContent = 'Making…';
      gateAsk(key, 'key/invite', { name: who.value, role: owner.checked ? 'owner' : 'moderator' }).then(function (got) {
        var link = location.origin + location.pathname + '#invite=' + got.code;
        var copy = el('button', { type: 'button' }, 'Copy');
        copy.addEventListener('click', function () { navigator.clipboard.writeText(link).then(function () { copy.textContent = 'Copied'; }); });
        out.textContent = 'Send this to ' + who.value + '. It works once, within ' + got.days + ' days: ';
        add(out, el('a', { href: link, 'class': 'trowel-invite' }, link), document.createTextNode(' '), copy);
        out.querySelector('a').addEventListener('click', function () { setTimeout(function () { location.reload(); }, 0); });
        who.value = '';
      }, function (err) { out.textContent = 'Not made: ' + err.message; });
    });
    // With the token, only offered once the Gatehouse can take passkeys.
    gateAsk(null, 'key/status').then(function (s) { if (s.ready) { desk.appendChild(section); draw(); } }, function () {});
  }

  // ---- recent saves, each with its Undo ----

  var TEXT_FILE = /\.(md|jsonl|json|html?|js|css|txt|svg|ya?ml)$/i;

  // Put every file a commit changed back as it was, in one new commit; refused if any has changed since.
  function undo(key, sha, subject, tries) {
    var head, files = {};
    return branchHead(key).then(function (h) {
      head = h;
      return gh(key, 'GET', '/repos/' + key.repo + '/commits/' + sha);
    }).then(function (c) {
      var changed = c.files.filter(function (f) { return f.filename !== LEDGER; });
      if (c.parents.length !== 1 || !changed.length || changed.some(function (f) { return f.status === 'renamed' || f.filename.indexOf('content/') !== 0 || !TEXT_FILE.test(f.filename); })) {
        throw new Error('this one is not a plain page edit; undo it on GitHub');
      }
      return changed.reduce(function (before, f) {
        return before.then(function () {
          return Promise.all([readFile(key, f.filename, head), readFile(key, f.filename, sha), readFile(key, f.filename, c.parents[0].sha)]).then(function (v) {
            if ((v[0] && v[0].text) !== (v[1] && v[1].text)) throw new Error(f.filename + ' has changed since; edit it by hand');
            files[f.filename] = v[2] ? v[2].text : null;
          });
        });
      }, Promise.resolve());
    }).then(function () { return readFile(key, LEDGER, head); }).then(function (got) {
      var ledger = got ? got.text : '';
      if (ledger && !/\n$/.test(ledger)) ledger += '\n';
      var first = Object.keys(files)[0];
      files[LEDGER] = ledger + JSON.stringify({ t: new Date().toISOString(), id: '0', title: subject, file: first, kind: 'undo', by: nameOf(key), via: 'undo' }) + '\n';
      return commit(key, head, files, 'Gatehouse: undo “' + subject + '”');
    }).catch(function (err) {
      if (err.status === 422 && (tries || 0) < 2) return undo(key, sha, subject, (tries || 0) + 1);
      throw err;
    });
  }

  function recentSaves(desk, key) {
    var section = el('section', { 'class': 'trowel-recent' });
    var list = el('ul', { 'class': 'plain' });
    add(section, el('h2', {}, 'Recent saves'), list);
    desk.appendChild(section);
    gh(key, 'GET', '/repos/' + key.repo + '/commits?path=content&per_page=10').then(function (commits) {
      commits.forEach(function (c) {
        var subject = c.commit.message.split('\n')[0].replace(/^(Gatehouse|Trowel): /, '');
        var li = el('li');
        var back = el('button', { type: 'button' }, 'Undo');
        add(li, el('a', { href: c.html_url, target: '_blank', rel: 'noopener' }, subject),
          el('span', { 'class': 'ctx' }, ' ' + c.commit.author.name + ', ' + when(c.commit.author.date) + ' '), back);
        back.addEventListener('click', function () {
          back.disabled = true; back.textContent = 'Undoing…';
          undo(key, c.sha, subject).then(function () { back.textContent = 'Undone'; },
            function (err) { back.textContent = 'Not undone'; li.appendChild(el('span', { 'class': 'quiet' }, ' ' + err.message)); });
        });
        list.appendChild(li);
      });
    }).catch(function (err) { list.appendChild(el('li', { 'class': 'quiet' }, 'Could not read the saves: ' + err.message)); });
  }

  function signIn(desk, repo, branch) {
    var owner = repo.split('/')[0];
    var template = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
      name: 'Gatehouse spare key for ' + location.host, description: 'Edit pages of ' + location.host + ' from the browser',
      target_name: owner, expires_in: '90', contents: 'write'
    }).toString();
    var form = el('form', { 'class': 'edit trowel-signin' });
    var token = el('input', { type: 'password', name: 'token', autocomplete: 'off', spellcheck: 'false', placeholder: 'github_pat_…', required: '' });
    var remember = el('input', { type: 'checkbox', name: 'remember' });
    var named = el('input', { name: 'name', maxlength: '60', autocomplete: 'nickname', placeholder: 'Your GitHub name, unless you give another' });
    var status = el('p', { 'class': 'quiet', role: 'status' });
    var steps = el('ol');
    var first = el('li');
    add(first, document.createTextNode('Make a key on GitHub: '), el('a', { href: template, target: '_blank', rel: 'noopener' }, 'open the token form, already filled in'),
      document.createTextNode('. Under Repository access choose "Only select repositories" and pick ' + repo + '. Contents is already set to read and write; leave everything else as it is.'));
    add(steps, first, el('li', {}, 'Copy the token GitHub shows you, once, and paste it here.'));
    add(form, el('p', {}, 'Sign in with a GitHub token. Edits made here are saved as commits to ' + repo + ' and recorded in the Ledger; the site republishes itself a minute or so later.'), steps);
    var label = el('label', {}, 'Token '); label.appendChild(token);
    var nameLabel = el('label', {}, 'Your name on the site '); nameLabel.appendChild(named);
    var keep = el('label', { 'class': 'inline' }); add(keep, remember, document.createTextNode(' Remember on this device (otherwise only until this tab closes)'));
    add(form, label, nameLabel, el('p', { 'class': 'quiet' }, 'One account: this name signs your comments, your edits and your new pages, and no other sign-in is needed.'), keep, el('p'), el('button', {}, 'Sign in'), status);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var key = { token: token.value.trim(), repo: repo, branch: branch };
      status.textContent = 'Checking with GitHub…';
      gh(key, 'GET', '/user').then(function (user) {
        key.login = user.login;
        if (named.value.trim()) key.name = named.value.replace(/\s+/g, ' ').trim().slice(0, 60);
        return gh(key, 'GET', '/repos/' + repo);
      }).then(function (info) {
        if (!info.permissions || !info.permissions.push) throw new Error('this account cannot write to ' + repo);
        saveKey(key, remember.checked);
        location.reload();
      }).catch(function (err) { status.textContent = 'Not signed in: ' + err.message + '.'; });
    });
    add(desk, form, el('p', { 'class': 'quiet' }, 'The token is kept in this browser and sent to api.github.com, and to the site’s Gatehouse, which asks GitHub whether it may read the comment queue and keeps nothing. Revoke it on GitHub at any time; signing out here forgets it.'));
  }

  function home(desk, key) {
    var form = el('form', { 'class': 'edit' });
    var which = el('input', { name: 'page', placeholder: '/e/post-title/, or a page number', required: '' });
    var status = el('p', { 'class': 'quiet', role: 'status' });
    var out = el('a', { href: '#' }, 'sign out');
    out.addEventListener('click', function (e) { e.preventDefault(); signOut(key); });
    var welcome = el('p', { 'class': 'trowel-welcome' });
    add(welcome, document.createTextNode('Welcome ' + nameOf(key) + ', you are writing to ' + key.repo + '. '), out);
    var writeNew = el('p'), drafts = el('p');
    writeNew.appendChild(el('a', { href: '?new' }, 'Write a new page'));
    drafts.appendChild(el('a', { href: '?drafts' }, 'Browse drafts'));
    var label = el('label', {}, 'Edit a page: '); label.appendChild(which);
    var row = el('p', { 'class': 'trowel-open' }); add(row, label, el('button', {}, 'Open'));
    add(form, row, status);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = which.value.trim(), q = new URLSearchParams();
      if (/^\d+$/.test(v)) q.set('id', v);
      else if (/^content\//.test(v)) q.set('file', v);
      else q.set('url', v.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '').replace(/\/?$/, '/'));
      location.search = q.toString();
    });
    // The account's name, changed here for everything it signs from now on.
    var rename = el('form', { 'class': 'trowel-name' });
    var nameBox = el('input', { name: 'name', maxlength: '60', value: nameOf(key), 'aria-label': 'Your name on the site' });
    var renamed = el('span', { 'class': 'quiet', role: 'status' });
    add(rename, document.createTextNode('Your name on the site: '), nameBox, document.createTextNode(' '), el('button', {}, 'Keep'), document.createTextNode(' '), renamed);
    rename.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = nameBox.value.replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!v) { nameBox.focus(); return; }
      key.name = v;
      var where = store('localStorage') && store('localStorage').getItem(KEY) ? 'localStorage' : 'sessionStorage';
      try { store(where).setItem(KEY, JSON.stringify(key)); } catch (err) {}
      renamed.textContent = 'Kept: you sign as ' + v + ' from now on.';
    });
    // A passkey session signs with the name the Gatehouse knows.
    add(desk, welcome, writeNew, drafts, form, key.session ? null : rename);
    if (GATE) queueList(desk, key);
    recentSaves(desk, key);
    ledgerList(desk, key);
    if (GATE && (!key.session || key.role === 'owner')) people(desk, key);
  }

  // ---- the Gate queue: readers' comments and Suggestions held by the Gatehouse, moderated down a list ----
  //
  // ✓ and ✗ only mark a row, so that a sitting of moderation costs one commit, not one for each press. The marks
  // are written together: once every row has one, on leaving the page, or five minutes after the last mark.
  // Until then they are kept in this browser, so a tab closed too soon is finished by the next signed-in page.

  var PENDING = 'tln-gate-pending';    // { id: { what: 'approve' | 'drop', body, written } }
  var APPLIED = 'tln-gate-applied';    // what the last write did, to be said on the next page
  var IDLE = 5 * 60 * 1000;

  function loadPending() { try { return JSON.parse(localStorage.getItem(PENDING) || '{}'); } catch (e) { return {}; } }
  function savePending(p) { try { if (Object.keys(p).length) localStorage.setItem(PENDING, JSON.stringify(p)); else localStorage.removeItem(PENDING); } catch (e) {} }
  var marked = function () { return Object.keys(loadPending()).length; };

  // Web Locks keep two tabs from writing, or taking over, the same marks. A browser without them does its best.
  function locked(name, work) { return navigator.locks ? navigator.locks.request(name, work) : work(); }

  // Held by the desk while it has marks of its own, so another tab does not publish them under its hands.
  var letGo = null;
  function holdMarks() {
    if (letGo || !navigator.locks) return;
    var free = new Promise(function (ok) { letGo = ok; });
    navigator.locks.request('tln-gate-reviewing', function () { return free; });
  }
  function freeMarks() { if (letGo) { letGo(); letGo = null; } }

  // Write every mark: the approvals as one commit, then the Gatehouse forgets all that was decided.
  // Resolves with { published, dropped, stale: [ids], url }.
  function writeMarks(key) {
    return locked('tln-gate-flush', function () {
      var pending = loadPending(), result = { published: 0, dropped: 0, stale: [], url: '' };
      if (!Object.keys(pending).length) return Promise.resolve(result);
      return gateAsk(key, 'queue').then(function (q) {
        var items = q.comments.concat((q.suggestions || []).map(function (x) { x.kind = 'suggest'; return x; }));
        var here = items.filter(function (c) { return pending[c.id]; });
        here.forEach(function (c) { if (pending[c.id].body != null) c.body = pending[c.id].body; });
        // Already committed, but the Gatehouse was not told: do not write it twice.
        var approve = here.filter(function (c) { return pending[c.id].what === 'approve' && !pending[c.id].written; });
        return (approve.length ? approveComments(key, approve, 0) : Promise.resolve(null)).then(function (made) {
          var stale = made && made.stale || [];
          result.stale = stale.map(function (c) { return c.id; });
          result.url = made && made.html_url || '';
          var kept = loadPending();
          approve.forEach(function (c) { if (stale.indexOf(c) < 0 && kept[c.id]) kept[c.id].written = true; });
          savePending(kept);
          var done = here.filter(function (c) { return stale.indexOf(c) < 0; });
          done.forEach(function (c) { if (pending[c.id].what === 'approve') result.published++; else result.dropped++; });
          if (!done.length) return null;
          return gateAsk(key, 'done', { ids: done.map(function (c) { return c.id; }) });
        }).then(function () {
          var kept = loadPending();
          Object.keys(pending).forEach(function (id) { delete kept[id]; });
          savePending(kept);
          return result;
        });
      });
    });
  }

  function saidOf(result) {
    var parts = [];
    if (result.published) parts.push(result.published + ' published in one commit, live after the next build');
    if (result.dropped) parts.push(result.dropped + ' thrown away');
    if (result.stale.length) parts.push(result.stale.length + ' stale and left waiting');
    return parts.length ? 'Applied: ' + parts.join('; ') + '.' : '';
  }
  function keepSaid(result) { try { sessionStorage.setItem(APPLIED, JSON.stringify(result)); } catch (e) {} }
  function takeSaid() {
    try { var r = JSON.parse(sessionStorage.getItem(APPLIED)); sessionStorage.removeItem(APPLIED); return r; } catch (e) { return null; }
  }
  function sayInto(node, result) {
    node.textContent = saidOf(result);
    if (result.url) add(node, document.createTextNode(' '), el('a', { href: result.url, target: '_blank', rel: 'noopener' }, 'The commit'));
  }

  // Marks left by a page that was closed before they were written.
  function finishMarks(key) {
    if (!marked() || !gateOf(key)) return Promise.resolve(null);
    var go = function (lock) { return lock === null ? null : writeMarks(key); };
    return Promise.resolve(navigator.locks ? navigator.locks.request('tln-gate-reviewing', { ifAvailable: true }, go) : go());
  }

  function when(t) { return String(t).slice(0, 16).replace('T', ' '); }
  // "/e/a-name-is-enough/" reads as "a name is enough".
  function pageName(c) {
    var slug = String(c.page || '').split('#')[0].split('/').filter(Boolean).pop();
    try { slug = decodeURIComponent(slug || ''); } catch (e) {}
    return slug ? slug.replace(/-/g, ' ') : 'page ' + c.post;
  }

  // Signs worth a glance, shown beside each comment; none of them decides anything.
  function signals(c, all) {
    var out = [];
    var links = (c.body.match(/https?:\/\/|www\./gi) || []).length;
    if (links) out.push([links + (links === 1 ? ' link' : ' links'), 'Web addresses in the text']);
    if (/https?:|www\.|\.(com|net|ru|xyz)\b/i.test(c.author)) out.push(['address as name', 'The name given looks like a web address']);
    var same = all.filter(function (o) { return o !== c && o.body.trim() === c.body.trim(); }).length;
    if (same) out.push(['repeated ×' + (same + 1), 'The same text was sent ' + (same + 1) + ' times']);
    if (c.body.length > 2000) out.push(['long', c.body.length + ' characters']);
    var letters = c.body.replace(/[^A-Za-z]/g, '');
    if (letters.length > 20 && letters === letters.toUpperCase()) out.push(['shouting', 'All in capitals']);
    return out;
  }

  function queueList(desk, key) {
    var section = el('section', { 'class': 'trowel-queue', id: 'queue' });
    var heading = el('h2', {}, 'Waiting for review');
    var bar = el('p', { 'class': 'gq-bar' });
    var allOk = el('button', { type: 'button', hidden: '', title: 'Approve everything not yet marked, and commit (Shift-A)' }, 'Approve all');
    var status = el('span', { 'class': 'quiet', role: 'status' }, 'Asking the Gatehouse…');
    var applied = el('p', { 'class': 'gq-applied', role: 'status' });
    add(bar, allOk, document.createTextNode(' '), status);
    var list = el('ol', { 'class': 'gq plain' });
    var keys = el('p', { 'class': 'quiet gq-keys' }, 'Keys: j / k move · a approve · x throw away · u unmark · e edit · Shift-A approve all. Marks are committed together: when every row has one, when you leave, or after five quiet minutes.');
    add(section, heading, applied, bar, list, keys);
    desk.appendChild(section);

    var items = [], rows = [], at = 0, timer = null, writing = null, notes = el('ul', { 'class': 'plain' });

    // Anything marked on an earlier visit is written first, so the list shows only what still waits.
    finishMarks(key).then(function (result) { if (result && saidOf(result)) sayInto(applied, result); }, function (err) { applied.textContent = 'Your earlier marks are not yet written: ' + err.message + '.'; })
      .then(function () { return gateAsk(key, 'queue'); }).then(function (q) {
      // Comments and Suggestions in one list, oldest first. A Suggestion carries kind 'suggest'.
      items = q.comments.concat((q.suggestions || []).map(function (x) { x.kind = 'suggest'; return x; }))
        .sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      var pending = loadPending();
      items.forEach(function (c) { if (pending[c.id] && pending[c.id].body != null) c.body = pending[c.id].body; var row = waitingRow(c); rows.push(row); list.appendChild(row); });
      refresh();
      if (rows.length) focus(0);
      if (q.feedback.length) {
        add(section, el('h2', {}, 'Feedback notes'), notes);
        q.feedback.forEach(function (f) { notes.appendChild(feedbackNote(key, f)); });
      }
    }, function (err) { status.textContent = 'Could not read the queue: ' + err.message + '.'; });

    function waitingRow(c) {
      var li = el('li', { 'class': 'gq-item', tabindex: '-1', 'data-id': c.id });
      var meta = el('p', { 'class': 'gq-meta' });
      var mark = el('span', { 'class': 'gq-mark', 'aria-hidden': 'true' });
      var yes = el('button', { type: 'button', 'class': 'gq-yes', title: 'Approve (a)' }, '✓');
      var no = el('button', { type: 'button', 'class': 'gq-no', title: 'Throw away (x)' }, '✗');
      add(meta, yes, no, mark, el('strong', {}, c.author), document.createTextNode(' on '),
        el('a', { href: SITE.href.replace(/\/$/, '') + (c.page || '/id/' + c.post + '/'), target: '_blank', rel: 'noopener', title: c.page || '' }, pageName(c)),
        el('span', { 'class': 'ctx', title: c.t }, ' ' + when(c.t)));
      if (c.kind === 'suggest') {
        meta.insertBefore(el('span', { 'class': 'gq-flag gq-edit', title: /\/$/.test(c.source) ? 'A Quill edit: the old text is looked for among the files of ' + c.source : 'A Suggestion: new text for one section of ' + c.source }, 'edit'), meta.querySelector('strong'));
        if (c.heading) meta.appendChild(el('span', { 'class': 'ctx' }, ' · § ' + c.heading));
        li.classList.add('gq-suggest');
      }
      signals(c, items).forEach(function (s) { meta.appendChild(el('span', { 'class': 'gq-flag', title: s[1] }, s[0])); });
      var body = c.kind === 'suggest' ? diffOf(c.base, c.body) : el('p', { 'class': 'gq-body' }, c.body);
      add(li, meta, c.anchor && c.anchor.exact ? el('p', { 'class': 'quoted' }, '“' + c.anchor.exact + '”') : null,
        c.kind === 'suggest' && c.summary ? el('p', { 'class': 'gq-why' }, c.summary) : null, body);
      yes.addEventListener('click', function () { focus(rows.indexOf(li)); decide('approve'); });
      no.addEventListener('click', function () { focus(rows.indexOf(li)); decide('drop'); });
      li.addEventListener('click', function (e) { if (!e.target.closest('a, button, textarea')) focus(rows.indexOf(li)); });
      li.item = c; li.body = body;
      return li;
    }

    function focus(i) {
      if (!rows.length) return;
      at = Math.max(0, Math.min(rows.length - 1, i));
      rows.forEach(function (r, j) { r.classList.toggle('at', j === at); });
      rows[at].focus({ preventScroll: true });
      rows[at].scrollIntoView({ block: 'nearest' });
    }

    // Mark one row; the same mark again, or u, takes it off.
    function decide(what) {
      var row = rows[at];
      if (!row || writing) return;
      var pending = loadPending(), id = row.item.id;
      if (!what || (pending[id] && pending[id].what === what)) delete pending[id];
      else pending[id] = { what: what, body: row.item.body };
      savePending(pending);
      var on = !!pending[id];
      refresh();
      if (on) focus(at + 1);
      settle();
    }

    // After a mark: write now if nothing is left to decide, or else start the five quiet minutes over.
    function settle() {
      clearTimeout(timer);
      var pending = loadPending();
      if (!rows.some(function (r) { return pending[r.item.id]; })) { freeMarks(); return; }
      holdMarks();
      if (rows.every(function (r) { return pending[r.item.id]; })) flush();
      else timer = setTimeout(flush, window.tlnGateIdle || IDLE);
    }

    function flush() {
      if (writing) return writing;
      clearTimeout(timer);
      status.textContent = 'Committing…';
      section.classList.add('gq-writing');
      var sent = loadPending();
      writing = writeMarks(key).then(function (result) {
        rows.slice().forEach(function (r) {
          if (!sent[r.item.id]) return;
          if (result.stale.indexOf(r.item.id) < 0) { rows.splice(rows.indexOf(r), 1); r.remove(); }
          else if (!r.querySelector('.gq-stale')) r.querySelector('.gq-meta').appendChild(el('span', { 'class': 'gq-flag gq-stale', title: 'The page has changed since: the old text is not in it exactly once. Edit the page by hand, or throw this away.' }, 'stale'));
        });
        writing = null; section.classList.remove('gq-writing'); freeMarks();
        refresh();
        if (saidOf(result)) sayInto(applied, result);
        focus(at);
        return result;
      }, function (err) {
        writing = null; section.classList.remove('gq-writing');
        refresh();
        status.textContent = 'Not committed: ' + err.message + '. Your marks are kept; it will try again in five minutes.';
        timer = setTimeout(flush, window.tlnGateIdle || IDLE);
        throw err;
      });
      writing.catch(function () {});
      return writing;
    }

    function refresh() {
      var pending = loadPending(), left = 0, done = 0;
      rows.forEach(function (r) {
        var d = pending[r.item.id] && pending[r.item.id].what;
        r.classList.toggle('approve', d === 'approve');
        r.classList.toggle('drop', d === 'drop');
        r.querySelector('.gq-mark').textContent = d === 'approve' ? 'approve · ' : d === 'drop' ? 'throw away · ' : '';
        if (d) done++; else left++;
      });
      heading.textContent = rows.length ? 'Waiting for review (' + rows.length + ')' : 'Waiting for review';
      allOk.hidden = left < 2;
      status.textContent = !rows.length ? 'Nothing waiting.' : done ? done + ' marked, ' + left + ' still to decide. Not yet committed.' : '';
    }

    // Leaving by a link on this page: ask while some rows are undecided, write the marks, then go.
    function left() { var p = loadPending(); return rows.filter(function (r) { return !p[r.item.id]; }).length; }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
      if (a.getAttribute('href').charAt(0) === '#' || !marked()) return;
      e.preventDefault();
      var n = left(), m = marked();
      if (n && !confirm(n + (n === 1 ? ' item is' : ' items are') + ' still waiting. Leave before finishing? Your ' + m + (m === 1 ? ' mark is' : ' marks are') + ' committed first.')) return;
      flush().then(function (result) { keepSaid(result); location.href = a.href; }, function () {});
    });
    // Closing or reloading: a browser shows only its own words here, so the count stands on the page above.
    window.addEventListener('beforeunload', function (e) { if (marked() && rows.length) { e.preventDefault(); e.returnValue = ''; } });

    function edit() {
      var row = rows[at];
      if (!row || row.querySelector('textarea')) return;
      var box = el('textarea', { rows: '5', spellcheck: 'true' });
      box.value = row.item.body;
      row.body.replaceWith(box);
      box.focus();
      if (row.item.kind === 'suggest') box.rows = String(Math.min(24, row.item.body.split('\n').length + 1));
      function done(keep) {
        if (keep && box.value.trim()) row.item.body = row.item.kind === 'suggest' ? box.value.replace(/\r\n/g, '\n').replace(/\s+$/, '') : box.value.replace(/\r\n/g, '\n').trim();
        if (row.item.kind === 'suggest') row.body = diffOf(row.item.base, row.item.body); else row.body.textContent = row.item.body;
        box.replaceWith(row.body);
        var pending = loadPending();
        if (pending[row.item.id]) { pending[row.item.id].body = row.item.body; savePending(pending); }
        focus(at);
      }
      box.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); done(false); }
        else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); done(true); }
        e.stopPropagation();
      });
      box.addEventListener('blur', function () { if (box.parentNode) done(true); });
    }

    allOk.addEventListener('click', function () {
      if (writing) return;
      var pending = loadPending();
      rows.forEach(function (r) { if (!pending[r.item.id]) pending[r.item.id] = { what: 'approve', body: r.item.body }; });
      savePending(pending);
      refresh();
      settle();
    });
    section.addEventListener('keydown', function (e) {
      if (e.target.closest('textarea, input') || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key, used = true;
      if (k === 'j' || k === 'ArrowDown') focus(at + 1);
      else if (k === 'k' || k === 'ArrowUp') focus(at - 1);
      else if (k === 'a') decide('approve');
      else if (k === 'x' || k === 'Delete' || k === 'Backspace') decide('drop');
      else if (k === 'u') decide(null);
      else if (k === 'e') edit();
      else if (k === 'A') allOk.click();
      else used = false;
      if (used) e.preventDefault();
    });
  }

  // One commit for a whole batch: each comment's file, as the local service would write it; each Suggestion's
  // new text put in its page, where the old text is still there exactly once; and a Ledger line each.
  // Resolves with the commit (null if nothing could be written), and .stale: the Suggestions left out.
  function approveComments(key, list, tries) {
    var head, by = nameOf(key), t = new Date().toISOString(), files = {}, pages = {};
    var suggestions = list.filter(function (c) { return c.kind === 'suggest'; });
    var comments = list.filter(function (c) { return c.kind !== 'suggest'; });
    return gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch)).then(function (ref) {
      head = ref.object.sha;
      var sources = suggestions.map(function (x) { return x.source; }).filter(function (p, i, all) { return all.indexOf(p) === i; });
      var files1 = sources.filter(function (p) { return !/\/$/.test(p); }), scopes = sources.filter(function (p) { return /\/$/.test(p); });
      // A Quill edit names its project's folder: read the folder's text files (not its data), to find the old text in.
      var tree = scopes.length ? gh(key, 'GET', '/repos/' + key.repo + '/git/trees/' + head + '?recursive=1') : Promise.resolve({ tree: [] });
      return Promise.all([readFile(key, LEDGER, head), tree].concat(files1.map(function (p) {
        return readFile(key, p, head).then(function (f) { pages[p] = f ? f.text.replace(/\r\n/g, '\n') : null; });
      }))).then(function (read) {
        var wanted = read[1].tree.filter(function (f) {
          return f.type === 'blob' && f.size < 400000 && /\.(md|html|js)$/.test(f.path) && !/\/data\//.test(f.path) &&
            scopes.some(function (sc) { return f.path.indexOf(sc) === 0; }) && !(f.path in pages);
        }).slice(0, 80);
        return Promise.all(wanted.map(function (f) {
          return gh(key, 'GET', '/repos/' + key.repo + '/git/blobs/' + f.sha).then(function (blob) { pages[f.path] = fromBase64(blob.content).replace(/\r\n/g, '\n'); });
        })).then(function () { return read; });
      });
    }).then(function (read) {
      var file = read[0], ledger = file ? file.text : '', stale = [], applied = [];
      if (ledger && !/\n$/.test(ledger)) ledger += '\n';
      comments.forEach(function (c) {
        files[c.path] = '---\n' + c.header + '\n---\n' + c.body.replace(/\r\n/g, '\n').trim() + '\n';
        ledger += JSON.stringify({ t: t, id: String(c.post), title: c.page || String(c.post), file: c.path, kind: 'comment', by: c.author, via: 'gate', note: 'approved by ' + by }) + '\n';
      });
      suggestions.forEach(function (x) {
        var place = placeOf(x, pages);
        if (!place) { stale.push(x); return; }
        var text = pages[place.path], at = place.at;
        text = text.slice(0, at) + place.body + text.slice(at + place.base.length);
        var parts = /\.md$/.test(place.path) ? split(text) : null;
        if (parts && parts.header) text = '---\n' + setField(parts.header.replace(/\s+$/, ''), 'updated', today()) + '\n---\n' + parts.body;
        pages[place.path] = files[place.path] = text;
        var counts = lineCounts(place.base, place.body), quill = /\/$/.test(x.source);
        ledger += JSON.stringify({ t: t, id: String(x.post), title: x.page || String(x.post), file: place.path, kind: 'edit', by: x.author, via: quill ? 'quill' : 'suggestion',
          note: (x.direct ? x.summary || '' : (quill ? 'queued' : 'suggested') + (x.summary ? ': ' + x.summary : '') + '; applied by ' + by).slice(0, 300), added: counts.added, removed: counts.removed }) + '\n';
        applied.push(x);
      });
      var done = comments.concat(applied);
      if (!done.length) return { stale: stale };
      files[LEDGER] = ledger;
      var name = function (c) { return (c.kind !== 'suggest' ? 'comment by ' : /\/$/.test(c.source) ? 'edit by ' : 'suggestion by ') + c.author + ' on ' + (c.page || c.post); };
      var message = done.length === 1 ? (done[0].direct ? 'Gatehouse: ' : 'Gatehouse: ') + name(done[0])
        : 'Gatehouse: ' + [comments.length ? comments.length + ' comment' + (comments.length === 1 ? '' : 's') : '', applied.length ? applied.length + ' suggestion' + (applied.length === 1 ? '' : 's') : ''].filter(Boolean).join(' and ') + ' approved\n\n' +
          done.map(function (c) { return '- ' + name(c); }).join('\n');
      return commit(key, head, files, message).then(function (made) { made.stale = stale; return made; });
    }).catch(function (err) {
      if (err.status === 422 && tries < 2) return approveComments(key, list, tries + 1);
      throw err;
    });
  }

  // Where a Suggestion's old text stands now: { path, at, base, body }, or null if it is not there exactly once.
  // A section edit names its file; a Quill edit names a folder, and every file read from it is searched. The
  // old text is tried as the browser gave it, then with HTML's escapes undone (&amp; to &, and so on), since
  // a source file may hold the plain characters. A section Suggestion is looked for in the markdown's body only.
  var UNESCAPE = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': '\u00a0' };
  function unescapeHtml(s) { return s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, function (m) { return UNESCAPE[m]; }); }
  function placeOf(x, pages) {
    var paths = /\/$/.test(x.source) ? Object.keys(pages).filter(function (p) { return p.indexOf(x.source) === 0; }) : [x.source];
    var tries = [[x.base, x.body]];
    if (unescapeHtml(x.base) !== x.base) tries.push([unescapeHtml(x.base), unescapeHtml(x.body)]);
    for (var k = 0; k < tries.length; k++) {
      var found = [], base = tries[k][0];
      paths.forEach(function (p) {
        var text = pages[p];
        if (text == null) return;
        var from = /\.md$/.test(p) && !/\/$/.test(x.source) ? text.length - split(text).body.length : 0;   // a Quill edit may be to a header line, such as the tagline
        for (var at = text.indexOf(base, from); at >= 0; at = text.indexOf(base, at + 1)) found.push({ path: p, at: at });
      });
      if (found.length === 1) return { path: found[0].path, at: found[0].at, base: base, body: tries[k][1] };
      if (found.length > 1) return null;   // ambiguous: left for a hand
    }
    return null;
  }

  // Old and new text of a Suggestion, line by line: removed lines struck, added lines marked (a plain LCS).
  function diffOf(before, after) {
    var a = before.split('\n'), b = after.split('\n'), n = a.length, m = b.length;
    var out = el('div', { 'class': 'gq-diff' });
    if (n * m > 400000) { add(out, el('p', { 'class': 'gq-del' }, before), el('p', { 'class': 'gq-ins' }, after)); return out; }
    var L = []; for (var i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var lines = [], kept = 0;
    for (i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m && a[i] === b[j]) { lines.push(['', a[i]]); i++; j++; }
      else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) lines.push(['del', a[i++]]);
      else lines.push(['ins', b[j++]]);
    }
    // Unchanged lines far from any change fold into "…", so the row stays short.
    var near = lines.map(function (l, k) { return l[0] || lines.slice(Math.max(0, k - 1), k + 2).some(function (o) { return o[0]; }); });
    lines.forEach(function (l, k) {
      if (!near[k]) { if (k === 0 || near[k - 1]) out.appendChild(el('p', { 'class': 'gq-fold' }, '…')); return; }
      out.appendChild(el('p', { 'class': l[0] ? 'gq-' + l[0] : 'gq-same' }, l[1] || ' '));
    });
    return out;
  }

  function feedbackNote(key, f) {
    var li = el('li');
    var done = el('button', { type: 'button', title: 'Forget this note' }, 'Done');
    add(li, el('a', { href: SITE.href.replace(/\/$/, '') + f.page, target: '_blank', rel: 'noopener' }, f.page),
      el('span', { 'class': 'ctx' }, ' ' + (f.name ? f.name + ', ' : '') + when(f.t) + ' '), done, el('p', {}, f.text));
    done.addEventListener('click', function () {
      done.disabled = true;
      gateAsk(key, 'done', { feedback: f.id }).then(function () { li.remove(); }, function () { done.disabled = false; });
    });
    return li;
  }

  // The latest lines of the Ledger, read from the repository (the Ledger is not published as a page yet).
  function ledgerList(desk, key) {
    var section = el('section', { 'class': 'trowel-ledger' });
    add(section, el('h2', {}, 'The Ledger, latest first'));
    var list = el('ul', { 'class': 'plain' });
    section.appendChild(list);
    desk.appendChild(section);
    readFile(key, LEDGER, key.branch).then(function (file) {
      var lines = file ? file.text.split('\n').filter(Boolean).reverse().slice(0, 20) : [];
      if (!lines.length) list.appendChild(el('li', { 'class': 'quiet' }, 'No edits recorded yet.'));
      lines.forEach(function (line) {
        var e; try { e = JSON.parse(line); } catch (err) { return; }
        var li = el('li');
        add(li, el('a', { href: SITE.href + 'id/' + encodeURIComponent(e.id) + '/' }, e.title || e.id),
          el('span', { 'class': 'ctx' }, ' ' + e.kind + ' by ' + e.by + ' via ' + e.via + ', ' + String(e.t).slice(0, 16).replace('T', ' ') +
            (e.added != null ? ', +' + e.added + ' −' + e.removed : '') + (e.note ? ' (' + e.note + ')' : '')));
        list.appendChild(li);
      });
    }).catch(function (err) { list.appendChild(el('li', { 'class': 'quiet' }, 'Could not read the Ledger: ' + err.message)); });
  }

  // Which file is this page? The site's own index knows, by number or address.
  function locate(params) {
    var file = params.get('file');
    if (file) return Promise.resolve({ source: file, id: '', title: file, url: '' });
    return fetch(new URL('site-index.json', SITE), { cache: 'no-store' }).then(function (res) { return res.json(); }).then(function (index) {
      var id = params.get('id'), url = params.get('url');
      var page = index.posts.find(function (p) { return id ? p.id === id : p.url === url; });
      if (page) return page;
      return siteJson('drafts.json', []).then(function (drafts) {
        var d = id && drafts.find(function (x) { return x.id === id; });
        if (!d) throw new Error('no page on the site matches that yet (a page made in the last few minutes may still be building: open it from Drafts, or by its file)');
        return { source: d.source, id: d.id, title: d.title, url: '' };
      });
    });
  }

  var SAFE_FILE = /^content\/(?!.*\.\.)[^\0]+\.md$/;

  function editor(desk, key, params) {
    var status = el('p', { 'class': 'quiet', role: 'status' }, 'Opening…');
    desk.appendChild(status);
    var page, opened;
    locate(params).then(function (found) {
      page = found;
      if (!SAFE_FILE.test(page.source)) throw new Error('only markdown pages under content/ can be edited here');
      return gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch));
    }).then(function (ref) {
      return readFile(key, page.source, ref.object.sha);
    }).then(function (file) {
      if (!file) throw new Error(page.source + ' is not in the repository');
      opened = file;
      desk.textContent = '';
      draw();
    }).catch(function (err) { status.textContent = 'Could not open the page: ' + err.message + '.'; });

    function draw() {
      var parts = split(opened.text);
      var title = field(parts.header, 'title') || page.title;
      var form = el('form', { 'class': 'edit trowel-editor' });
      var body = el('textarea', { name: 'body', rows: '28', spellcheck: 'true' });
      var lead = parts.body.match(/^\n*/)[0];   // blank lines after the header, kept as they were
      body.value = parts.body.slice(lead.length);
      var header = el('textarea', { name: 'header', rows: '8', spellcheck: 'false', 'class': 'trowel-header' });
      header.value = parts.header;
      var summary = el('input', { name: 'summary', maxlength: '120', placeholder: 'A few words for the Ledger' });
      var saveStatus = el('p', { 'class': 'quiet', role: 'status' });
      var back = page.url ? SITE.href + page.url : SITE.href;
      var details = el('details');
      add(details, el('summary', {}, 'Header (tags, description, paper, comments…)'), header,
        el('p', { 'class': 'quiet' }, 'The number, title and address cannot be changed here: renaming rewrites links across the site, so use “tln rename” on the Mac.'));
      var label = el('label', {}, 'What changed '); label.appendChild(summary);
      var button = el('button', { type: 'submit', value: 'save' }, 'Save');
      var isDraft = field(parts.header, 'status') === 'draft';
      var publishBtn = isDraft ? el('button', { type: 'submit', value: 'publish' }, 'Publish') : null;
      var cancel = el('a', { href: back }, 'Back to the page');
      var buttons = el('p'); add(buttons, button, document.createTextNode(' '), publishBtn, publishBtn ? document.createTextNode(' ') : null, cancel);
      add(form, el('h2', {}, title), el('p', { 'class': 'quiet' }, page.source + ' in ' + key.repo + '. Saving commits to ' + key.branch + ' and republishes the site.'),
        body, details, label, buttons, saveStatus,
        el('p', { 'class': 'quiet' }, 'Links are written [[Page title]]. A heading that ends in {manual} marks a section that LLM gardeners leave alone.'));
      desk.appendChild(form);
      body.focus();

      var dirty = false;
      form.addEventListener('input', function () { dirty = true; });
      window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var publishing = !!(e.submitter && e.submitter.value === 'publish');
        var newHeader = header.value.replace(/\r\n/g, '\n').replace(/\s+$/, '');
        if (publishing) newHeader = setField(setField(newHeader, 'status', 'published'), 'date', today());
        var newBody = body.value.replace(/\r\n/g, '\n');
        if (!newBody.trim()) { saveStatus.textContent = 'An empty page cannot be saved.'; return; }
        var guarded = ['id', 'title', 'slug'].filter(function (name) { return field(newHeader, name) !== field(parts.header, name); });
        if (guarded.length) { saveStatus.textContent = 'The ' + guarded.join(' and ') + ' cannot be changed here.'; return; }
        if (!publishing && newBody.trim() === parts.body.trim() && newHeader === parts.header.replace(/\s+$/, '')) { saveStatus.textContent = 'Nothing has changed.'; return; }
        if (!/\n$/.test(newBody)) newBody += '\n';
        newBody = lead + newBody;
        var text = '---\n' + setField(newHeader, 'updated', today()) + '\n---\n' + newBody;
        var id = field(parts.header, 'id') || page.id;
        var entry = { t: new Date().toISOString(), id: String(id), title: title, file: page.source, kind: publishing ? 'new' : 'edit', by: nameOf(key), via: 'gatehouse' };
        if (summary.value.trim()) entry.note = summary.value.trim().slice(0, 200);
        var counts = lineCounts(parts.body, newBody);
        entry.added = counts.added; entry.removed = counts.removed;
        button.disabled = true; if (publishBtn) publishBtn.disabled = true;
        saveStatus.textContent = publishing ? 'Publishing…' : 'Saving…';
        save(text, entry, 0).then(function (made) {
          dirty = false;
          desk.textContent = '';
          var done = el('div', { 'class': 'trowel-done' });
          var links = el('p');
          add(links, el('a', { href: back }, 'Back to the page'), document.createTextNode(' · '),
            el('a', { href: made.html_url, target: '_blank', rel: 'noopener' }, 'The commit'), document.createTextNode(' · '),
            el('a', { href: 'https://github.com/' + key.repo + '/actions', target: '_blank', rel: 'noopener' }, 'The build'), document.createTextNode(' · '),
            el('a', { href: SITE.href + 'gatehouse/' }, 'The desk'));
          add(done, el('h2', {}, publishing ? 'Published' : 'Saved'), el('p', {}, (publishing ? '“' + title + '” is published and written in the Ledger. It appears on the site when the build finishes, usually within two minutes.' : 'The edit to “' + title + '” is committed and written in the Ledger. The live page changes when the build finishes, usually within two minutes; until then it shows the old text.')), links);
          desk.appendChild(done);
        }, function (err) {
          button.disabled = false; if (publishBtn) publishBtn.disabled = false;
          saveStatus.textContent = 'Not saved: ' + err.message + (err.status === 403 || err.status === 404 ? ' (does the token have Contents: read and write on ' + key.repo + '?)' : '') + '.';
        });
      });
    }

    // Read the branch as it is now; refuse if the page moved on since it was opened; then commit page and Ledger together.
    function save(text, entry, tries) {
      var head;
      return gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch)).then(function (ref) {
        head = ref.object.sha;
        return Promise.all([readFile(key, page.source, head), readFile(key, LEDGER, head)]);
      }).then(function (both) {
        if (!both[0] || both[0].sha !== opened.sha) throw new Error('the page changed on GitHub since you opened it; copy your text, reload, and try again');
        var ledger = both[1] ? both[1].text : '';
        if (ledger && !/\n$/.test(ledger)) ledger += '\n';
        var files = {};
        files[page.source] = text;
        files[LEDGER] = ledger + JSON.stringify(entry) + '\n';
        return commit(key, head, files, 'Gatehouse: ' + (entry.kind === 'new' ? 'publish ' : 'edit ') + entry.title + (entry.note ? '\n\n' + entry.note : ''));
      }).catch(function (err) {
        // Someone else moved the branch between our read and our write: try once more from the new head.
        if (err.status === 422 && tries < 2) return save(text, entry, tries + 1);
        throw err;
      });
    }
  }

  // ---- one way to make a page: Write, the same for an essay (/e/) and a wiki page (/w/) ----
  //
  // Title, kind and text, then Publish or Save as draft. One commit holds the new file and its Ledger line.
  // Before anything is written: the title must be free (on the published site, among drafts, and in the
  // repository), the button stays disabled while it saves, so a second click cannot make a second page.

  function siteJson(name, fallback) {
    return fetch(new URL(name, SITE), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : fallback; }, function () { return fallback; });
  }
  var nameKey = function (s) { return String(s).trim().toLowerCase(); };

  // Everything already taken: titles (and former titles) and numbers, from the site, its drafts, and Ledger
  // lines written since the last build. Resolves { titles: {key: {title, url|file}}, ids: [] }.
  function taken(key, head) {
    return Promise.all([siteJson('site-index.json', { posts: [] }), siteJson('drafts.json', []), readFile(key, LEDGER, head)]).then(function (got) {
      var titles = {}, ids = [];
      got[0].posts.forEach(function (p) {
        ids.push(p.id);
        [p.title].concat(p.aliases || []).forEach(function (t) { if (!/#/.test(t)) titles[nameKey(t)] = { title: p.title, url: p.url }; });
      });
      got[1].forEach(function (d) { ids.push(d.id); titles[nameKey(d.title)] = { title: d.title, file: d.source }; });
      (got[2] ? got[2].text.split('\n') : []).forEach(function (line) {
        try { var e = JSON.parse(line); } catch (err) { return; }
        if (e.kind === 'new' || e.kind === 'draft') { ids.push(e.id); if (e.title) titles[nameKey(e.title)] = titles[nameKey(e.title)] || { title: e.title, file: e.file }; }
      });
      return { titles: titles, ids: ids, ledger: got[2] ? got[2].text : '' };
    });
  }

  function writer(desk, key, params) {
    var form = el('form', { 'class': 'edit trowel-writer' });
    var title = el('input', { name: 'title', required: '', autocomplete: 'off', placeholder: 'The page’s title' });
    title.value = params.get('title') || '';
    var kinds = el('p', { 'class': 'trowel-kinds' });
    [['post', 'Essay', 'at /e/: dated, mostly finished once published, found partly by date; often a longer title'],
      ['note', 'Wiki page', 'at /w/: undated, tended over time by many hands, found by a short title']].forEach(function (k, i) {
      var label = el('label', { 'class': 'inline' });
      var radio = el('input', { type: 'radio', name: 'type', value: k[0] });
      if ((params.get('type') || 'post') === k[0]) radio.checked = true;
      add(label, radio, document.createTextNode(' '), el('strong', {}, k[1]), el('span', { 'class': 'ctx' }, ' ' + k[2]));
      add(kinds, label, i ? null : el('br'));
    });
    var body = el('textarea', { name: 'body', rows: '20', spellcheck: 'true', placeholder: 'The text, in markdown. Links are written [[Page title]].' });
    var publish = el('button', { type: 'submit', name: 'status', value: 'published' }, 'Publish');
    var draft = el('button', { type: 'submit', name: 'status', value: 'draft' }, 'Save as draft');
    var status = el('p', { 'class': 'quiet', role: 'status' });
    var label = el('label', {}, 'Title '); label.appendChild(title);
    var buttons = el('p'); add(buttons, publish, document.createTextNode(' '), draft, document.createTextNode(' '), el('a', { href: SITE.href + 'gatehouse/' }, 'Cancel'));
    add(form, el('h2', {}, 'Write a new page'), label, kinds, body, buttons, status,
      el('p', { 'class': 'quiet' }, 'Essays and wiki pages are made the same way and edited the same way; only the address differs. A draft is kept out of the public site and listed under Drafts until it is published.'));
    desk.appendChild(form);
    title.focus();
    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var wanted = (e.submitter && e.submitter.value) || 'published';
      var type = form.querySelector('input[name=type]:checked').value;
      var made;
      try { made = kit.newPage({ title: title.value, type: type, body: body.value, id: 0, author: nameOf(key) }); } catch (err) { status.textContent = err.message + '.'; return; }
      busy = true; publish.disabled = draft.disabled = true;
      status.textContent = 'Checking the title…';
      var head;
      gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch)).then(function (ref) {
        head = ref.object.sha;
        return Promise.all([taken(key, head), readFile(key, made.path, head)]);
      }).then(function (got) {
        var have = got[0], clash = have.titles[nameKey(title.value)];
        if (clash || got[1]) {
          var err = new Error('a page called “' + (clash ? clash.title : title.value.trim()) + '” already exists');
          err.link = clash && clash.url ? { href: SITE.href + clash.url, text: 'Open it' } : { href: SITE.href + 'gatehouse/?file=' + encodeURIComponent(clash ? clash.file : made.path), text: 'Edit it' };
          throw err;
        }
        var id = kit.nextId(have.ids);
        made = kit.newPage({ title: title.value, type: type, body: body.value, id: id, author: nameOf(key), status: wanted });
        var ledger = have.ledger && !/\n$/.test(have.ledger) ? have.ledger + '\n' : have.ledger;
        var entry = { t: new Date().toISOString(), id: id, title: title.value.trim(), file: made.path, kind: wanted === 'draft' ? 'draft' : 'new', by: nameOf(key), via: 'gatehouse' };
        var files = {}; files[made.path] = made.text; files[LEDGER] = ledger + JSON.stringify(entry) + '\n';
        status.textContent = 'Saving…';
        return commit(key, head, files, 'Gatehouse: ' + (wanted === 'draft' ? 'draft ' : 'new ') + kit.KINDS[type].name + ' ' + entry.title);
      }).then(function (commitMade) {
        desk.textContent = '';
        var done = el('div', { 'class': 'trowel-done' }), links = el('p');
        var live = SITE.href + made.url;
        add(links, el('a', { href: SITE.href + 'gatehouse/?file=' + encodeURIComponent(made.path) }, 'Keep writing'), document.createTextNode(' · '),
          wanted === 'draft' ? el('a', { href: SITE.href + 'gatehouse/?drafts' }, 'Drafts') : el('a', { href: live }, 'The page, once built'), document.createTextNode(' · '),
          el('a', { href: commitMade.html_url, target: '_blank', rel: 'noopener' }, 'The commit'), document.createTextNode(' · '),
          el('a', { href: SITE.href + 'gatehouse/' }, 'The desk'));
        add(done, el('h2', {}, wanted === 'draft' ? 'Saved as a draft' : 'Published'),
          el('p', {}, '“' + title.value.trim() + '” is in ' + made.path + (wanted === 'draft' ? ', kept out of the public site until you publish it.' : ', and will be at /' + made.url + ' when the build finishes, usually within two minutes.')), links);
        desk.appendChild(done);
      }).catch(function (err) {
        busy = false; publish.disabled = draft.disabled = false;
        status.textContent = 'Not made: ' + err.message + '. ';
        if (err.link) status.appendChild(el('a', { href: err.link.href }, err.link.text));
      });
    });
  }

  // Drafts: from the build's drafts.json, and from Ledger lines newer than the build. Each opens in the editor.
  function draftsList(desk, key) {
    var section = el('section', { 'class': 'trowel-drafts' });
    var list = el('ul', { 'class': 'plain' });
    add(section, el('h2', {}, 'Drafts'), list);
    var more = el('p'); add(more, el('a', { href: '?new' }, 'Write a new page'), document.createTextNode(' · '), el('a', { href: SITE.href + 'gatehouse/' }, 'The desk'));
    add(desk, section, more);
    gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch)).then(function (ref) {
      return Promise.all([siteJson('drafts.json', []), readFile(key, LEDGER, ref.object.sha), siteJson('site-index.json', { posts: [] })]);
    }).then(function (got) {
      var byFile = {}, published = {};
      got[2].posts.forEach(function (p) { published[p.source] = true; });
      got[0].forEach(function (d) { byFile[d.source] = { title: d.title, type: d.type, date: d.date, file: d.source }; });
      (got[1] ? got[1].text.split('\n') : []).forEach(function (line) {
        try { var e = JSON.parse(line); } catch (err) { return; }
        if (e.kind === 'draft' && !published[e.file]) byFile[e.file] = byFile[e.file] || { title: e.title, type: /\/blog\//.test(e.file) ? 'post' : 'note', date: String(e.t).slice(0, 10), file: e.file };
        if (e.kind === 'new') delete byFile[e.file];
      });
      var rows = Object.keys(byFile).map(function (f) { return byFile[f]; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!rows.length) list.appendChild(el('li', { 'class': 'quiet' }, 'No drafts.'));
      rows.forEach(function (d) {
        var li = el('li');
        add(li, el('a', { href: '?file=' + encodeURIComponent(d.file) }, d.title), el('span', { 'class': 'ctx' }, ' ' + (d.type === 'post' ? 'essay' : 'wiki page') + ', ' + d.date));
        list.appendChild(li);
      });
    }).catch(function (err) { list.appendChild(el('li', { 'class': 'quiet' }, 'Could not list drafts: ' + err.message)); });
  }

  // ---- for theme/suggest.js: the admin's in-place section edit reads the page fresh and commits at once ----

  function branchHead(key) {
    return gh(key, 'GET', '/repos/' + key.repo + '/git/ref/heads/' + encodeURIComponent(key.branch)).then(function (ref) { return ref.object.sha; });
  }

  // Put new text in place of one section's old text, where it stands exactly once; one commit with its Ledger line.
  function saveSection(key, x, tries) {
    var head;
    return branchHead(key).then(function (sha) {
      head = sha;
      return Promise.all([readFile(key, x.source, head), readFile(key, LEDGER, head)]);
    }).then(function (both) {
      if (!both[0]) throw new Error(x.source + ' is not in the repository');
      var text = both[0].text.replace(/\r\n/g, '\n'), next = kit.replaceOnce(text, x.base, x.body);
      if (next == null) throw new Error('that section has changed since this page was built; reload the page and try again');
      var parts = split(next);
      if (parts.header) next = '---\n' + setField(parts.header.replace(/\s+$/, ''), 'updated', today()) + '\n---\n' + parts.body;
      var ledger = both[1] ? both[1].text : '';
      if (ledger && !/\n$/.test(ledger)) ledger += '\n';
      var counts = lineCounts(x.base, x.body);
      var entry = { t: new Date().toISOString(), id: String(x.post), title: x.title || x.source, file: x.source, kind: 'edit', by: nameOf(key), via: 'section', added: counts.added, removed: counts.removed };
      if (x.summary) entry.note = String(x.summary).slice(0, 200);
      var files = {}; files[x.source] = next; files[LEDGER] = ledger + JSON.stringify(entry) + '\n';
      return commit(key, head, files, 'Gatehouse: edit ' + entry.title + (x.heading ? ' § ' + x.heading : '') + (entry.note ? '\n\n' + entry.note : ''));
    }).catch(function (err) {
      if (err.status === 422 && (tries || 0) < 2) return saveSection(key, x, (tries || 0) + 1);
      throw err;
    });
  }

  // The admin's own comment: written as an approved comment file, as the Gate queue's Apply writes one, in one
  // commit with its Ledger line. No puzzle and no queue: the account is the admin's.
  var q = function (s) { return JSON.stringify(String(s)); };
  function saveComment(key, c, tries) {
    var head, t = new Date().toISOString();
    var id = t.replace(/[-:]/g, '').slice(0, 15) + '-' + Math.random().toString(16).slice(2, 8).padEnd(6, '0');
    var file = 'content/comments/' + c.post + '/' + id + '.md';
    var lines = ['author: ' + q(c.author), 'date: ' + q(t), 'status: "approved"', 'via: "trowel"'];
    if (c.anchor && c.anchor.exact) {
      lines.push('anchor:', '  exact: ' + q(c.anchor.exact));
      if (c.anchor.prefix) lines.push('  prefix: ' + q(c.anchor.prefix));
      if (c.anchor.suffix) lines.push('  suffix: ' + q(c.anchor.suffix));
    }
    return branchHead(key).then(function (sha) { head = sha; return readFile(key, LEDGER, head); }).then(function (got) {
      var ledger = got ? got.text : '';
      if (ledger && !/\n$/.test(ledger)) ledger += '\n';
      var files = {};
      files[file] = '---\n' + lines.join('\n') + '\n---\n' + String(c.body).replace(/\r\n/g, '\n').trim() + '\n';
      files[LEDGER] = ledger + JSON.stringify({ t: t, id: String(c.post), title: c.page || String(c.post), file: file, kind: 'comment', by: c.author, via: 'gatehouse' }) + '\n';
      return commit(key, head, files, 'Gatehouse: comment by ' + c.author + ' on ' + (c.page || c.post));
    }).catch(function (err) {
      if (err.status === 422 && (tries || 0) < 2) return saveComment(key, c, (tries || 0) + 1);
      throw err;
    });
  }

  var signedIn = loadKey();
  if (signedIn && signedIn.token) {
    window.tlnTrowel = {
      login: signedIn.login,
      name: signedIn.name || signedIn.login,
      comment: function (c) {
        if (!/^\d{1,6}$/.test(String(c.post || ''))) return Promise.reject(new Error('comments are closed here'));
        if (!String(c.body || '').trim()) return Promise.reject(new Error('the comment is empty'));
        return saveComment(signedIn, c, 0);
      },
      // One request, not two: saving reads the branch's head afresh, so a read by branch name is enough here.
      read: function (path) { return readFile(signedIn, path, signedIn.branch); },
      saveSection: function (x) { return saveSection(signedIn, x, 0); },
      // The Quill's edit, committed at once: the old text is looked for in its project folder, as Apply does.
      saveQuill: function (x) {
        return approveComments(signedIn, [Object.assign({ kind: 'suggest', direct: true }, x)], 0).then(function (made) {
          if (made.stale.length) throw new Error('the old text is not in this page’s files exactly once (a script may build it, or it has changed since the page was built)');
          return made;
        });
      }
    };
  }

  // ---- start ----

  var desk = document.getElementById('trowel-desk');
  if (desk) deskPage(desk);
  var key = loadKey();
  if (key && key.token) {
    // Signed in: show what is kept for members (the Projects link, the pages under /o/).
    document.documentElement.classList.add('signed-in');
    var reveal = function () { document.querySelectorAll('[data-members-only][hidden]').forEach(function (n) { n.hidden = false; }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal); else reveal();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mark(key); });
    else mark(key);
  }
})();
