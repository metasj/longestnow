// Nyms: every visitor has a name to sign with, without being asked for one.
//
// A visit is dealt a temporary nym, a pattern and a creature ("dappled peony"), drawn once from
// assets/nyms.json and kept for this tab only (sessionStorage, tln-nym). Anything that takes a name is
// signed with it unless the reader writes another. Each thing done under it adds one to the nym's own
// tally, which stops at ten. A reader may keep a name of their own at any point: it takes over the tally,
// retires the temporary nym, and stays in this browser (localStorage, tln-nym) until let go.
//
// Nothing here is sent anywhere: a nym leaves the browser only as the signature on something the reader
// sends. Used by theme/site.js, theme/suggest.js and theme/feedback.js. See docs/glossary.md, "Nyms".
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.tlnNym = make().start(root);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CAP = 10, MAX = 60, KEY = 'tln-nym';

  var clean = function (s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX); };
  var pick = function (list, random) { return list[Math.floor(random() * list.length)]; };

  // A pattern, then an animal or a plant with an even chance of each, since there are far more plants.
  function draw(words, random) {
    random = random || Math.random;
    var kind = random() < 0.5 ? words.animals : words.plants;
    return pick(words.patterns, random) + ' ' + pick(kind, random);
  }

  // The rules, apart from any browser: `brief` keeps the temporary nym, `kept` the chosen one.
  // Both are { get(), set(value or null) }. A record is { name, n }, and a chosen one has chosen: true.
  function keeper(brief, kept) {
    function now() { return kept.get() || brief.get() || null; }
    return {
      now: now,
      deal: function (name) { if (!now()) brief.set({ name: name, n: 0 }); return now(); },
      did: function () {
        var r = now();
        if (!r) return null;
        if (r.chosen) { r.n += 1; kept.set(r); }
        else { r.n = Math.min(CAP, r.n + 1); brief.set(r); }
        return r;
      },
      // Keep a name: the tally goes with it, and the nym it replaces is retired.
      choose: function (name) {
        name = clean(name);
        var r = now();
        if (!name || (r && r.name === name)) return r;
        var next = { name: name, n: r ? r.n : 0, chosen: true };
        kept.set(next);
        brief.set(null);
        return next;
      },
      release: function () { kept.set(null); brief.set(null); }
    };
  }

  // One JSON record in a browser store, or in memory where the browser keeps nothing.
  function slot(root, kind) {
    var held = null;
    return {
      get: function () {
        try { var r = JSON.parse(root[kind].getItem(KEY)); return r && typeof r.name === 'string' && r.name ? { name: clean(r.name), n: r.n > 0 ? Math.floor(r.n) : 0, chosen: kind === 'localStorage' } : held; }
        catch (e) { return held; }
      },
      set: function (r) {
        held = r;
        try { if (r) root[kind].setItem(KEY, JSON.stringify({ name: r.name, n: r.n })); else root[kind].removeItem(KEY); } catch (e) {}
      }
    };
  }

  // Signed in to the Trowel (theme/trowel.js keeps its key under tln-trowel), the visitor is the admin, and has
  // one name everywhere: the account's own, which signs comments, suggestions and notes alike. No nym is
  // dealt, nothing offers another name, and there is nothing to keep track of but the one sign-in.
  function accountOf(root) {
    var key = null;
    ['sessionStorage', 'localStorage'].forEach(function (kind) {
      try { if (!key && root[kind].getItem('tln-trowel')) key = JSON.parse(root[kind].getItem('tln-trowel')); } catch (e) {}
    });
    return key && key.token ? clean(key.name || key.login) || null : null;
  }

  function signedIn(name) {
    var r = { name: name, n: 0, chosen: true, account: true };
    var none = function () {};
    return {
      account: true, ready: function () { return Promise.resolve(r); }, now: function () { return r; },
      sign: function () { return name; },
      field: function (input) { input.value = name; input.readOnly = true; var who = input.closest && input.closest('.who'); if (who) who.hidden = true; },
      did: function () { return false; }, line: none, choose: function () { return r; }, release: function () { return Promise.resolve(r); }
    };
  }

  function start(root) {
    var account = accountOf(root);
    if (account) return signedIn(account);
    var doc = root.document, words = new URL('nyms.json', doc.currentScript.src);
    var rules = keeper(slot(root, 'sessionStorage'), slot(root, 'localStorage'));
    var watchers = [], asked = null;

    function el(tag, attrs, text) {
      var node = doc.createElement(tag);
      for (var k in attrs || {}) node.setAttribute(k, attrs[k]);
      if (text != null) node.textContent = text;
      return node;
    }
    function tell() { watchers.forEach(function (f) { f(rules.now()); }); }

    // Resolves with the visitor's nym, dealing one the first time; with null if the words cannot be read,
    // and then every form asks for a name as it used to.
    function ready() {
      if (rules.now()) return Promise.resolve(rules.now());
      return asked || (asked = fetch(words).then(function (res) { if (!res.ok) throw new Error('no words'); return res.json(); })
        .then(function (w) { rules.deal(draw(w)); tell(); return rules.now(); }, function () { asked = null; return null; }));
    }

    function choose(name) { var r = rules.choose(name); tell(); return r; }
    function release() { rules.release(); asked = null; tell(); return ready(); }
    var tallied = function (r) { return r.chosen ? String(r.n) : r.n + ' of ' + CAP; };

    // What a form signs with: what was typed there, or else the nym. '' only if there is neither.
    function sign(typed) { var r = rules.now(); return clean(typed) || (r ? r.name : ''); }

    // A name field that can be left empty: a chosen name is filled in, a temporary one shows faintly.
    function field(input) {
      function fill(r) {
        if (!r) return;
        if (r.chosen) { if (!input.value || input.value === input.nymFilled) input.value = input.nymFilled = r.name; return; }
        if (input.nymFilled && input.value === input.nymFilled) input.value = '';
        input.nymFilled = '';
        input.placeholder = r.name;
        input.title = 'Leave this empty to sign as ' + r.name;
      }
      watchers.push(function (r) { if (input.isConnected) fill(r); });
      ready().then(fill);
    }

    // The small form that keeps a name. `done` hears the new record.
    function chooser(label, done) {
      var r = rules.now(), form = el('form', { 'class': 'nym-choose' });
      var input = el('input', { maxlength: String(MAX), autocomplete: 'nickname', 'aria-label': 'A name of your own', placeholder: 'A name of your own' });
      if (r && r.chosen) input.value = r.name;
      form.appendChild(input);
      form.appendChild(el('button', { type: 'submit' }, label));
      form.addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!clean(input.value)) { input.focus(); return; }
        done(choose(input.value));
      });
      return form;
    }

    // Called once something signed has been sent. A name typed into the form is a name chosen. Under a
    // temporary nym, an invitation to choose one goes into `place`; it may be passed over.
    // True if an invitation was made.
    function did(typed, place) {
      var name = clean(typed), before = rules.now();
      if (name && (!before || before.name !== name)) rules.choose(name);
      var r = rules.did();
      tell();
      if (!r || r.chosen || !place) return false;
      var old = place.querySelector('.nym-invite');
      if (old) old.remove();
      var box = el('div', { 'class': 'nym-invite' });
      box.appendChild(el('p', {}, 'Signed as ' + r.name + ', ' + tallied(r) + (r.n >= CAP ? '. Its tally is full; a name of your own would carry it on.' : '. Would you like a name of your own? The tally goes with you.')));
      box.appendChild(chooser('Keep it', function (now) {
        box.textContent = '';
        box.appendChild(el('p', {}, 'You are ' + now.name + ' now, with ' + now.n + ' to your name. ' + r.name + ' is retired.'));
      }));
      place.appendChild(box);
      // A name kept anywhere else on the page answers the invitation.
      watchers.push(function (now) { if (now && now.chosen) setTimeout(function () { if (box.querySelector('form')) box.remove(); }, 0); });
      return true;
    }

    // The line in the sidebar: who one is just now, and the door to being someone else.
    function line(place) {
      var open = false;
      var box = el('div', { id: 'nym' });
      place.appendChild(box);
      function show(r) {
        box.textContent = '';
        if (!r) return;
        var p = el('p'), who = el('button', { type: 'button', 'class': 'nym', 'aria-expanded': String(open),
          title: r.chosen ? 'Your name here, kept in this browser. Press to change it.' : 'Your nym for this visit. Press to choose a name of your own.' }, r.name);
        who.addEventListener('click', function () { open = !open; show(rules.now()); var i = box.querySelector('input'); if (i) i.focus(); });
        p.appendChild(who);
        if (r.n) p.appendChild(el('span', { 'class': 'n', title: 'Things done under this name: comments, suggestions, notes' + (r.chosen ? '' : '. A temporary nym counts to ' + CAP) }, ' ' + tallied(r)));
        box.appendChild(p);
        if (!open) return;
        box.appendChild(chooser('Keep it', function () { open = false; show(rules.now()); }));
        if (r.chosen) {
          var drop = el('button', { type: 'button', title: 'Forget this name and its tally in this browser, and be dealt a new nym' }, 'Let it go');
          drop.addEventListener('click', function () { open = false; release(); });
          box.lastChild.appendChild(drop);
        }
      }
      watchers.push(function (r) { if (box.isConnected) show(r); });
      ready().then(show);
    }

    // Another tab kept, changed or let go of a name.
    root.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { tell(); ready(); } });

    return { ready: ready, now: rules.now, sign: sign, field: field, did: did, line: line, choose: choose, release: release };
  }

  return { CAP: CAP, clean: clean, draw: draw, keeper: keeper, start: start, signedIn: signedIn };
});
