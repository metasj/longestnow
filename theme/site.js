// Progressive enhancement only: every page reads fine without this file, and without the service.
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  var SITE = new URL('../', document.currentScript.src);          // the site's root, wherever it is hosted
  var SERVICE = new URL(root.dataset.service || '.', SITE);       // where the service answers (the drafts preview sits one level down)
  var GATE = root.dataset.gate ? new URL(root.dataset.gate, SITE) : null; // the Gatehouse: comments on the static site, without the service
  var here = new URL(location.href.split('#')[0]);
  var framed = false;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }

  var main = document.getElementById('main');
  var popup = document.getElementById('popup');
  var accountBox = document.getElementById('account');
  var nym = window.tlnNym;
  var popupData = {}, me = null, live = false, gate = false, challenge = null, samples = null;
  var pageLayout = root.dataset.pageLayout || '';

  var store = {
    get: function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var name in attrs || {}) node.setAttribute(name, attrs[name]);
    if (text != null) node.textContent = text;
    return node;
  }

  function call(name, body) { return post(new URL('api/' + name, SERVICE), body); }
  // Comments go to the service when it runs, and otherwise to the Gatehouse, which holds them for the admin.
  function talk(name, body) { return live ? call(name, body) : post(new URL(name, GATE), body); }

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (res) {
        return res.json().then(function (json) {
          if (!res.ok) throw Object.assign(new Error(json.error || 'not accepted'), { status: res.status });
          return json;
        });
      });
  }

  // ---- the Dials: Theme | Columns | Text. Each cycles through its choices and remembers the last. ----
  // Pointing at one opens its panel, fixed to the window where the button was: the button again, and
  // every choice below it. A new size or column count moves the page behind, and the panel stays under
  // the pointer to be pressed again. It closes when the pointer moves or presses elsewhere (below).
  // A change is marked by a Frisson: a sound so faint that most will miss it.

  var LABELS = { auto: 'auto', light: 'light', dark: 'dark', 1: 'one', 3: 'three', smaller: 'smaller', larger: 'larger' };
  var panel = null; // { button, box, head, row }

  function cycler(buttonId, key, attribute, values, label, whenAuto, order) {
    var button = document.getElementById(buttonId), value = store.get(key) || 'auto';
    if (!button) return function () {};
    if (values.indexOf(value) < 0) value = 'auto';
    function name(v) { return label === 'Text' && v === 'auto' ? 'normal' : LABELS[v]; }
    function apply() {
      var use = value === 'auto' ? whenAuto() : value;
      if (use) root.setAttribute(attribute, use); else root.removeAttribute(attribute);
      button.textContent = label;
      button.setAttribute('data-value', name(value));
      button.setAttribute('aria-label', label + ': ' + name(value));
      mark();
      settle();
    }
    function mark() {
      if (!panel || panel.button !== button) return;
      [].forEach.call(panel.row.children, function (choice) { choice.classList.toggle('on', choice.dataset.choice === value); });
    }
    function choose(next) {
      var changed = next !== value;
      value = next;
      store.set(key, value);
      apply();
      if (changed) frisson(panel && panel.button === button ? panel.head : button, label);
    }
    function cycle() { choose(values[(values.indexOf(value) + 1) % values.length]); }
    button.dial = { label: label, order: order || values, name: name, choose: choose, cycle: cycle, mark: mark };
    button.removeAttribute('title'); // the panel says it all, and a tooltip would sit on top of it
    button.addEventListener('mousemove', function () { openPanel(button); }); // a real movement, never the page shifting beneath
    button.addEventListener('focus', function () { if (button.matches(':focus-visible')) openPanel(button); });
    button.addEventListener('blur', closePanel);
    button.addEventListener('click', function () { openPanel(button); cycle(); });
    apply();
    return apply;
  }

  function openPanel(button) {
    if (panel && panel.button === button) return;
    closePanel();
    var dial = button.dial, at = button.getBoundingClientRect(), look = getComputedStyle(button);
    var box = el('div', { 'class': 'dial-panel', 'aria-hidden': 'true' });
    var head = el('button', { type: 'button', 'class': 'dial-head', tabindex: '-1' }, dial.label);
    var row = el('div', { 'class': 'dial-row' });
    box.style.fontSize = look.fontSize; // in pixels, so the panel keeps its size when the text changes
    head.style.left = at.left + 'px'; head.style.top = at.top + 'px';
    head.style.width = at.width + 'px'; head.style.height = at.height + 'px';
    head.addEventListener('click', dial.cycle);
    dial.order.forEach(function (value) {
      var choice = el('button', { type: 'button', tabindex: '-1', 'data-choice': value }, dial.name(value));
      choice.addEventListener('click', function () { dial.choose(value); });
      row.appendChild(choice);
    });
    box.addEventListener('mousedown', function (event) { event.preventDefault(); }); // focus stays where it was
    box.appendChild(head); box.appendChild(row);
    document.body.appendChild(box);
    row.style.top = (at.bottom + 2) + 'px';
    row.style.left = Math.max(4, Math.min(at.left + at.width / 2 - row.offsetWidth / 2, root.clientWidth - row.offsetWidth - 4)) + 'px';
    panel = { button: button, box: box, head: head, row: row };
    dial.mark();
  }

  function closePanel() {
    if (!panel) return;
    panel.box.remove();
    panel = null;
  }

  // Away is measured from where the pointer is, so a page that reflows under a still hand closes nothing.
  document.addEventListener('mousemove', function (event) {
    if (!panel) return;
    var a = panel.head.getBoundingClientRect(), b = panel.row.getBoundingClientRect(), slack = 14;
    if (event.clientX < Math.min(a.left, b.left) - slack || event.clientX > Math.max(a.right, b.right) + slack ||
        event.clientY < a.top - slack || event.clientY > b.bottom + slack) closePanel();
  });
  document.addEventListener('pointerdown', function (event) {
    if (panel && !panel.box.contains(event.target) && event.target !== panel.button) closePanel();
  });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closePanel(); });
  root.addEventListener('mouseleave', closePanel);
  window.addEventListener('wheel', closePanel, { passive: true });
  window.addEventListener('touchmove', closePanel, { passive: true });
  window.addEventListener('resize', closePanel);

  // Frisson: a shimmer of high bells or a far roll of thunder, at a whisper, only ever after a press.
  // localStorage tln-quiet = 1 silences it.
  var audio = null;
  function frisson(button, label) {
    button.classList.remove('glint'); void button.offsetWidth; button.classList.add('glint');
    clearTimeout(button.glintTimer); button.glintTimer = setTimeout(function () { button.classList.remove('glint'); }, 1200);
    if (store.get('tln-quiet') === '1') return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = audio || new Ctx();
      if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime + 0.01, out = audio.createGain();
      out.gain.value = 0.9; out.connect(audio.destination);
      if (label === 'Columns' || Math.random() < 0.25) thunder(audio, out, t); else sparkle(audio, out, t, label === 'Text' ? 1.5 : 1);
    } catch (e) {}
  }
  function sparkle(ctx, out, t, lift) {
    var notes = [2637, 3136, 3520, 3951, 4699];
    for (var i = 0; i < 4; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * 0.045 + Math.random() * 0.02;
      o.type = 'sine'; o.frequency.value = notes[Math.floor(Math.random() * notes.length)] * lift;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.006, at + 0.004); g.gain.exponentialRampToValueAtTime(0.00001, at + 0.35);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.4);
    }
  }
  function thunder(ctx, out, t) {
    var length = 1.6, buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate), data = buffer.getChannelData(0), last = 0;
    for (var i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; } // brown noise
    var src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buffer; low.type = 'lowpass'; low.frequency.value = 140;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(low); low.connect(g); g.connect(out); src.start(t); src.stop(t + length);
  }
  cycler('theme-toggle', 'tln-theme', 'data-theme', ['auto', 'light', 'dark'], 'Theme', function () { return ''; });
  cycler('size-toggle', 'tln-size', 'data-size', ['auto', 'larger', 'smaller'], 'Text', function () { return ''; }, ['smaller', 'auto', 'larger']);
  var applyLayout = cycler('layout-toggle', 'tln-layout', 'data-layout', ['auto', '1', '3'], 'Columns', function () { return pageLayout; });

  // ---- marginalia ----
  // Each footnote is copied into the gutter beside the paragraph that cites it. It rests as a thin mark,
  // and opens when that paragraph reaches the part of the window where one reads, or when pointed at.
  // The sidebar scrolls away with the top of the page, which leaves the left margin free for the notes.

  var reading = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      (entry.target.marginNotes || []).forEach(function (note) {
        // A note does not open by itself while the sidebar is still beside it, since it would cover the sidebar.
        var clear = document.getElementById('sidebar').getBoundingClientRect().bottom < note.getBoundingClientRect().top;
        if (!note.pinned) note.classList.toggle('open', entry.isIntersecting && clear);
      });
    });
  }, { rootMargin: '-28% 0px -52% 0px' }) : null;

  function marginalia() {
    main.querySelectorAll('.post:not(.stream) sup.footnote-ref a').forEach(function (ref) {
      if (ref.dataset.margin) return; // already in the gutter: marginalia() may run again on new text
      ref.dataset.margin = '1';
      var footnote = document.getElementById(ref.getAttribute('href').split('#')[1]);
      var block = ref.closest('.read-on > *') || ref.closest('.post > *');
      if (!footnote || !block) return;
      var copy = footnote.cloneNode(true);
      copy.querySelectorAll('.footnote-backref').forEach(function (back) { back.remove(); });
      var note = el('aside', { 'class': 'mnote', tabindex: '0' });
      note.appendChild(el('span', { 'class': 'mnote-num' }, ref.textContent.replace(/[\[\]]/g, '')));
      var text = el('span', { 'class': 'mnote-text' });
      text.innerHTML = copy.innerHTML;
      note.appendChild(text);
      note.block = block;
      note.addEventListener('click', function () { note.pinned = !note.pinned; note.classList.toggle('open', note.pinned); });
      ref.addEventListener('mouseenter', function () { note.classList.add('open'); });
      ref.addEventListener('mouseleave', function () { if (!note.pinned) note.classList.remove('open'); });
      (block.marginNotes = block.marginNotes || []).push(note);
      if (reading) reading.observe(block);
      block.closest('.body').appendChild(note);
    });
    settle();
  }
  // Pages that bring in text after loading (an opened lock, for one) call this to give its notes a margin.
  window.tlnMarginalia = marginalia;

  // Put each note level with its paragraph, and decide whether the talk column needs its tab.
  function settle() {
    main.querySelectorAll('.mnote').forEach(function (note) {
      note.hidden = !!note.block.closest('.read-on:not([open])'); // its paragraph is still folded away
      note.style.top = note.block.offsetTop + 'px';
    });
    var talk = main.querySelector('.talk'), tab = document.getElementById('talk-toggle');
    if (!tab) return;
    var offscreen = !!talk && !root.classList.contains('talk-in') && talk.getBoundingClientRect().right > innerWidth + 4;
    tab.hidden = !talk || !(offscreen || root.classList.contains('talk-in'));
  }

  // ---- Read on: the rest of a post, folded at its <!--more--> (lib/core.js) ----
  // An address inside the fold (a paragraph, a section, marked words) opens it, for browsers that do not do so
  // themselves; so does the old blog's own #more-123.
  function reveal(hash) {
    var id = String(hash || '').replace(/^#/, ''), opened = null;
    try { id = decodeURIComponent(id); } catch (e) {}
    if (!id) return;
    var target = document.getElementById(id);
    if (!target && /^more-\d+$/.test(id)) { target = main.querySelector('.post:not(.stream) .read-on'); if (target) { target.open = true; opened = target; } }
    for (var n = target && target.parentElement; n; n = n.parentElement) if (n.tagName === 'DETAILS' && !n.open) { n.open = true; opened = n; }
    if (opened) { settle(); target.scrollIntoView(); }
  }
  addEventListener('hashchange', function () { reveal(location.hash); });
  document.addEventListener('click', function (e) { // the same address again changes no hash, but should still open the fold
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) setTimeout(function () { reveal(a.getAttribute('href')); }, 0);
  });
  main.addEventListener('toggle', settle, true);

  // The thumb index: one rail on the right edge for every tab that lives there (style.css, #thumbs).
  // tlnThumb(button, first) files a tab in it; first puts it at the top.
  var thumbs = el('div', { id: 'thumbs' });
  document.body.appendChild(thumbs);
  window.tlnThumb = function (button, first) {
    if (first) thumbs.insertBefore(button, thumbs.firstChild); else thumbs.appendChild(button);
    return button;
  };

  var tab = el('button', { id: 'talk-toggle', class: 'thumb', type: 'button', hidden: '' });
  var tabGlyph = el('span', { class: 'thumb-glyph', 'aria-hidden': 'true' }, '\u201c');
  var tabWord = el('span', { class: 'thumb-word' }, 'Comments');
  tab.appendChild(tabGlyph); tab.appendChild(tabWord);
  function talkIn(open) {
    root.classList.toggle('talk-in', open);
    tabWord.textContent = open ? 'Close' : 'Comments';
    tabGlyph.textContent = open ? '\u00d7' : '\u201c';
  }
  tab.addEventListener('click', function () { talkIn(!root.classList.contains('talk-in')); settle(); });
  window.tlnThumb(tab);
  addEventListener('resize', settle);
  addEventListener('load', settle);

  // ---- popups on internal links ----

  function readPopups(doc) {
    try { popupData = JSON.parse(doc.getElementById('popup-data').textContent); } catch (e) { popupData = {}; }
  }
  document.addEventListener('mouseover', function (e) {
    var link = e.target.closest && e.target.closest('a.wl[data-id]'), data = link && popupData[link.dataset.id];
    if (!data || matchMedia('(hover: none)').matches) return;
    popup.textContent = '';
    var title = el('b', {}, data.title);
    title.appendChild(el('i', {}, data.date));
    popup.appendChild(title);
    popup.appendChild(el('span', {}, data.excerpt));
    popup.hidden = false;
    var box = link.getBoundingClientRect(), below = box.bottom + popup.offsetHeight + 12 < innerHeight;
    popup.style.left = Math.min(Math.max(8, box.left + scrollX), scrollX + innerWidth - popup.offsetWidth - 8) + 'px';
    popup.style.top = (below ? box.bottom + scrollY + 8 : box.top + scrollY - popup.offsetHeight - 8) + 'px';
  });
  document.addEventListener('mouseout', function (e) {
    if (e.target.closest && e.target.closest('a.wl[data-id]')) popup.hidden = true;
  });

  // ---- the service, if it is running: who am I, and what puzzle would I face ----

  function hello(countVisit) {
    var post = main.querySelector('.post:not(.stream)');
    return call('visit', { id: countVisit && post ? post.dataset.id : '' }).then(
      function (reply) { live = true; me = reply.user; challenge = reply.challenge; },
      function () {
        live = false;
        // No service: on a page that takes comments, ask the Gatehouse for a puzzle. If it does not answer, the form stays a demonstration.
        if (!GATE || !main.querySelector('#comment-form')) return;
        return talk('challenge', {}).then(function (reply) { gate = true; challenge = reply.challenge; }, function () { gate = false; });
      });
  }

  function loadSamples() {
    if (samples) return Promise.resolve(samples);
    return fetch(new URL('assets/puzzles.json', SITE)).then(function (res) { return res.json(); })
      .then(function (list) { samples = list; return list; }, function () { samples = []; return samples; });
  }

  function account() {
    accountBox.textContent = '';
    if (!me && nym) nym.line(accountBox);   // who this visitor is just now (theme/nym.js)
    // Without the service there is nothing to sign in to, so the box holds only that line.
    if (!live) return;
    if (!me) {
      var form = el('form'), status = el('p', { 'class': 'quiet' });
      var name = el('input', { name: 'name', placeholder: 'A name', autocomplete: 'username', title: 'A name is enough to comment freely and to edit the wiki.' });
      var password = el('input', { name: 'password', placeholder: 'Password, if you have one', type: 'password', autocomplete: 'current-password' });
      form.appendChild(name); form.appendChild(password); form.appendChild(el('button', {}, 'Join or sign in')); form.appendChild(status);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        call('account', { name: name.value, password: password.value }).then(
          function (reply) { me = reply.user; account(); commentForm(); },
          function (err) { status.textContent = err.message; });
      });
      accountBox.appendChild(form);
      return;
    }
    // Two lines: the name and the way out; then what there is to do. Writing goes through the Trowel, the same
    // on every copy of the site, so a page made here is in the repository and not only on this computer.
    var first = el('p');
    var who = el('a', { href: new URL('account', SERVICE).href }, me.name);
    who.style.fontWeight = '600';
    var out = el('a', { href: '#' }, 'log out');
    out.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      call('logout').then(function () { me = null; account(); commentForm(); });
    });
    first.appendChild(who); first.appendChild(document.createTextNode(' \u00b7 ')); first.appendChild(out);
    accountBox.appendChild(first);
    if (me.can.indexOf('edit-wiki') >= 0 && !document.getElementById('trowel-box')) {
      var second = el('p');
      second.appendChild(el('a', { href: new URL('gatehouse/?new', SITE).href }, 'write'));
      second.appendChild(document.createTextNode(' \u00b7 '));
      second.appendChild(el('a', { href: new URL('gatehouse/?drafts', SITE).href }, 'drafts'));
      accountBox.appendChild(second);
    }
  }

  // ---- the puzzle: a strip of picture to click once, or a word to type and Enter. Comments and Suggestions both use it. ----

  var PUZZLE_HTML = '<p class="ask"></p><div class="pz" role="img" aria-label="A small picture puzzle"></div>' +
    '<p class="typed" hidden><input name="answer" autocomplete="off" aria-label="Your answer, then Enter"><span class="mark" aria-hidden="true"></span></p>' +
    '<p class="swap"><button type="button" class="another">\u21bb another</button> <button type="button" class="words">in words</button></p>';

  function attachPuzzle(puzzle, hooks) {
    var box = puzzle.querySelector('.pz'), ask = puzzle.querySelector('.ask'), typed = puzzle.querySelector('.typed');
    var input = typed.querySelector('input');
    var another = puzzle.querySelector('.another'), swap = puzzle.querySelector('.words');
    var current = null, pass = null, ring = null, mark = null, wantWords = false;

    function show(dealt) {
      current = dealt; pass = null;
      puzzle.classList.remove('solved');
      var words = !!dealt && dealt.kind === 'word';
      puzzle.classList.toggle('words', words);
      box.hidden = words; typed.hidden = !words;
      box.className = 'pz'; typed.classList.remove('entered', 'miss');
      box.innerHTML = dealt && dealt.svg ? dealt.svg : '';
      // In words, one short line; the whole question is read aloud and shown on hover, with the level.
      ask.textContent = !dealt ? 'No puzzle could be loaded.' : words && dealt.short ? dealt.short : dealt.ask;
      ask.removeAttribute('title'); ask.removeAttribute('aria-label');
      if (words && dealt.short) { ask.title = dealt.ask + (dealt.level ? ' (Difficulty ' + dealt.level + ' of 6.)' : ''); ask.setAttribute('aria-label', dealt.ask); }
      else if (dealt && dealt.level) ask.appendChild(el('span', { 'class': 'level', title: 'Difficulty, from 1 to 6' }, ' (' + dealt.level + ')'));
      another.textContent = words ? '\u21bb' : '\u21bb another'; another.title = 'Another puzzle';
      swap.textContent = words ? 'picture' : 'in words'; swap.title = words ? 'A picture puzzle instead' : 'A question in words instead';
      ring = el('span', { 'class': 'ring' }); mark = el('span', { 'class': 'mark' });
      box.appendChild(ring); box.appendChild(mark);
      input.value = '';
      hooks.reset();
    }
    function fresh() {
      if (live || gate) return talk('challenge', { kind: wantWords ? 'word' : '' }).then(function (reply) { show(reply.challenge); }, function () { show(null); });
      return loadSamples().then(function (list) {
        var fitting = list.filter(function (item) { return (item.kind === 'word') === wantWords; });
        show(fitting[Math.floor(Math.random() * fitting.length)]);
      });
    }
    function solved(earned) { pass = earned; box.classList.add('solved'); puzzle.classList.add('solved'); hooks.passed(earned); }
    function missed(next) {
      box.classList.add('miss'); typed.classList.add('miss');
      hooks.say('Not quite there.');
      setTimeout(function () { box.classList.remove('miss'); typed.classList.remove('miss', 'entered'); if (next) show(next); }, 360);
    }
    // One answer, either a click at (x, y) on the picture or a typed word.
    function answer(given) {
      if (pass || !current) return;
      if (!live && !gate) {
        var right = current.kind === 'word' ? given.text.trim().toLowerCase() === current.text : Math.hypot(given.x - current.x, given.y - current.y) <= current.r;
        return right ? solved('demo') : missed(null);
      }
      given.token = current.token;
      talk('puzzle', given).then(
        function (reply) { if (reply.pass) solved(reply.pass); else missed(reply.challenge); },
        function () { missed(null); });
    }

    box.addEventListener('mousemove', function (e) {
      var r = box.getBoundingClientRect();
      if (ring) { ring.style.left = (e.clientX - r.left) + 'px'; ring.style.top = (e.clientY - r.top) + 'px'; }
    });
    box.addEventListener('click', function (e) {
      var r = box.getBoundingClientRect(), view = box.querySelector('svg').viewBox.baseVal;
      mark.style.left = (e.clientX - r.left) + 'px'; mark.style.top = (e.clientY - r.top) + 'px';
      answer({ x: (e.clientX - r.left) * view.width / r.width, y: (e.clientY - r.top) * view.height / r.height });
    });
    // Enter drops the same circle a click would, just after the word, and it turns to a tick when right.
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (pass || !input.value.trim()) return;
      typed.classList.add('entered');
      answer({ text: input.value });
    });
    input.addEventListener('input', function () { if (!pass) typed.classList.remove('entered'); });
    another.addEventListener('click', fresh);
    swap.addEventListener('click', function () { wantWords = !wantWords; fresh(); });
    return { show: show, fresh: fresh, pass: function () { return pass; } };
  }

  // What theme/suggest.js needs from here: the way to the Gatehouse, and the puzzle.
  window.tln = window.tln || {};
  window.tln.el = el;
  window.tln.talk = function (name, body) { return talk(name, body); };
  window.tln.puzzleHtml = PUZZLE_HTML;
  window.tln.attachPuzzle = attachPuzzle;
  // Resolves once the Gatehouse (or the service) has answered, with a first puzzle; rejects if neither will.
  window.tln.ready = function () {
    if (live) return Promise.resolve(null);
    if (gate) return Promise.resolve(null);
    if (!GATE) return Promise.reject(new Error('no Gatehouse'));
    return talk('challenge', {}).then(function (reply) { gate = true; return reply.challenge; });
  };

  // ---- comments: a short strip of picture and one click, then held for review. Members skip the puzzle. ----

  var pendingAnchor = null; // words the reader selected to comment on, if any
  var showPending = function () {}; // redraws the line in the form that names them

  function commentForm() {
    var old = main.querySelector('#comment-form');
    if (!old) return;
    var form = old.cloneNode(true);
    old.replaceWith(form); // a fresh copy carries no listeners from an earlier pass

    var puzzle = form.querySelector('.puzzle'), send = form.querySelector('button[type=submit]'), result = form.querySelector('.result'), on = form.querySelector('.on');
    var pz = attachPuzzle(puzzle, {
      passed: function () { send.disabled = false; result.textContent = ''; },
      reset: function () { send.disabled = true; },
      say: function (text) { result.textContent = text; },
    });

    function showAnchor() {
      on.textContent = '';
      on.hidden = !pendingAnchor;
      if (!pendingAnchor) return;
      var clear = el('button', { type: 'button', title: 'Comment on the whole page instead' }, '×');
      clear.addEventListener('click', function () { pendingAnchor = null; showAnchor(); });
      on.appendChild(clear);
      on.appendChild(document.createTextNode('On: “' + pendingAnchor.exact + '”'));
    }
    showPending = showAnchor;
    showAnchor();

    // The admin, signed in to the Trowel, is the one account: the comment is signed with its name, needs no
    // puzzle, and is committed at once (window.tlnTrowel.comment), like the admin's own section edits.
    var admin = nym && nym.account ? nym.now().name : null;
    form.querySelector('.who').hidden = puzzle.hidden = !!(me || admin);
    if (nym && !me) nym.field(form.author);
    if (admin) { result.textContent = 'Signed in as ' + admin + '.'; send.disabled = false; }
    else if (me) { result.textContent = 'Signed in as ' + me.name + '.'; send.disabled = false; }
    else if (live || gate) pz.show(challenge);
    else pz.fresh();

    // A comment of one's own that is still waiting: shown only here, with an edit button while it waits.
    // held: { id, key, post, author, body, anchor } as kept in this browser; key lets the Gatehouse accept an edit.
    function shown(author, body, label, held, anchor) {
      if (held && main.querySelector('li[data-held="' + held.id + '"]')) return;
      var list = main.querySelector('ol.comments');
      if (!list) { list = el('ol', { 'class': 'comments' }); form.parentNode.insertBefore(list, form); }
      var item = el('li', { 'class': 'comment pending' });
      if (held) item.dataset.held = held.id;
      var meta = el('div', { 'class': 'comment-meta' });
      meta.appendChild(el('span', { 'class': 'author' }, author));
      meta.appendChild(document.createTextNode(' · ' + label));
      item.appendChild(meta);
      if (anchor) item.appendChild(el('p', { 'class': 'quoted' }, '“' + anchor.exact + '”'));
      var text = el('p', { 'class': 'held-text' }, body);
      item.appendChild(text); list.appendChild(item);
      if (held || !(live || gate)) {
        var edit = el('button', { type: 'button', 'class': 'held-edit', title: 'Fix or add to your comment while it waits' }, 'edit');
        meta.appendChild(document.createTextNode(' '));
        meta.appendChild(edit);
        edit.addEventListener('click', function () { amend(item, text, edit, held); });
      }
    }

    function amend(item, text, edit, held) {
      if (item.querySelector('textarea')) return;
      var box = el('textarea', { rows: '4', maxlength: '5000' }), row = el('p', { 'class': 'held-actions' });
      var save = el('button', { type: 'button' }, 'Save'), cancel = el('button', { type: 'button' }, 'Cancel'), note = el('span', { 'class': 'ctx', role: 'status' });
      box.value = text.textContent;
      row.appendChild(save); row.appendChild(document.createTextNode(' ')); row.appendChild(cancel); row.appendChild(document.createTextNode(' ')); row.appendChild(note);
      text.replaceWith(box); item.appendChild(row); edit.hidden = true; box.focus();
      function close() { box.replaceWith(text); row.remove(); edit.hidden = false; }
      cancel.addEventListener('click', close);
      box.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save.click(); }
      });
      save.addEventListener('click', function () {
        var next = box.value.trim();
        if (!next) { note.textContent = 'An empty comment cannot be saved; Cancel keeps the old one.'; return; }
        if (!held) { text.textContent = next; close(); return; }   // the demonstration: nothing is stored anywhere
        save.disabled = true; note.textContent = 'Saving…';
        talk('amend', { id: held.id, key: held.key, body: next }).then(function () {
          held.body = next; keepHeld(held);
          text.textContent = next; close();
        }, function (err) {
          save.disabled = false;
          note.textContent = 'Not saved: ' + err.message + '.';
          if (err.status === 404) { dropHeld(held.id); edit.remove(); }
        });
      });
    }

    // Comments of one's own still waiting, kept in this browser so that they show, and can be edited, after a reload.
    // Each goes once the built page carries it (approved), or after 30 days.
    var HELD = 'tln-held';
    function heldList() { try { return JSON.parse(localStorage.getItem(HELD) || '[]'); } catch (err) { return []; } }
    function saveHeld(list) { try { localStorage.setItem(HELD, JSON.stringify(list.slice(-50))); } catch (err) {} }
    function keepHeld(h) { saveHeld(heldList().filter(function (o) { return o.id !== h.id; }).concat([h])); }
    function dropHeld(id) { saveHeld(heldList().filter(function (o) { return o.id !== id; })); }
    if (gate) {
      var month = Date.now() - 30 * 24 * 3600 * 1000;
      saveHeld(heldList().filter(function (h) { return h.at > month && !document.getElementById('c-' + h.id); }));
      heldList().forEach(function (h) { if (h.post === form.dataset.post) shown(h.author, h.body, 'held for review, visible only to you', h, h.anchor); });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var typed = form.author.value.trim(), body = form.body.value.trim();
      var author = me ? me.name : nym ? nym.sign(typed) : typed;
      var signed = function () { if (nym && !me) nym.did(typed, form); };   // counts it, and may offer a name to keep
      if (!author || !body) { result.textContent = 'A name and a comment are both needed.'; return; }
      if (!live && !gate) {
        shown(author, body, 'held for review, visible only to you', null, pendingAnchor);
        form.body.value = ''; pendingAnchor = null; showAnchor();
        result.textContent = 'This is a demonstration with no service behind it, so nothing was stored.';
        signed();
        pz.fresh();
        return;
      }
      var anchor = pendingAnchor;
      if (admin && window.tlnTrowel) {
        send.disabled = true; result.textContent = 'Saving…';
        window.tlnTrowel.comment({ post: form.dataset.post, page: location.pathname, author: admin, body: body, anchor: anchor }).then(function () {
          shown(admin, body, 'published; on the page after the next build', null, anchor);
          form.body.value = ''; pendingAnchor = null; showAnchor();
          result.textContent = 'Published as a commit. It shows on the page after the next build.';
          send.disabled = false;
        }, function (err) { send.disabled = false; result.textContent = 'Not saved: ' + err.message + '.'; });
        return;
      }
      talk('comment', { post: form.dataset.post, page: location.pathname, author: author, body: body, website: form.website.value, pass: pz.pass(), anchor: anchor }).then(
        function (reply) {
          var published = reply.status === 'published';
          var held = reply.id && reply.key ? { id: reply.id, key: reply.key, post: form.dataset.post, author: author, body: body, anchor: anchor, at: Date.now() } : null;
          if (held) keepHeld(held);
          shown(author, body, published ? 'published' : 'held for review, visible only to you', held, anchor);
          form.body.value = ''; pendingAnchor = null; showAnchor();
          result.textContent = published ? 'Published.' : 'Thank you. It will appear once someone has read it.';
          signed();
        },
        function (err) { result.textContent = 'Not sent: ' + err.message + '.'; })
        .then(function () { if (!me && !admin) return pz.fresh(); });
    });
  }

  // ---- commenting on particular words ----
  // Select some words in a page's text and a small button offers to comment on them. The comment then carries
  // the words, with a little of what surrounds them, so that it can be tied to the same place at every build.

  var offer = el('button', { id: 'select-comment', type: 'button', hidden: '' }, 'Comment on this');
  document.body.appendChild(offer);
  var offered = null;

  document.addEventListener('mouseup', function (e) {
    if (e.target === offer) return;
    setTimeout(function () {
      var selection = window.getSelection(), text = selection.toString().replace(/\s+/g, ' ').trim();
      var article = main.querySelector('.post:not(.stream)'), form = main.querySelector('#comment-form');
      offer.hidden = true;
      if (!article || !form || selection.rangeCount === 0 || text.length < 3 || text.length > 300) return;
      var range = selection.getRangeAt(0), block = range.startContainer.parentElement && range.startContainer.parentElement.closest('.post > *');
      if (!block || !article.contains(range.endContainer) || !block.contains(range.endContainer)) return;
      var before = document.createRange(); before.setStart(block, 0); before.setEnd(range.startContainer, range.startOffset);
      var after = document.createRange(); after.setStart(range.endContainer, range.endOffset); after.setEnd(block, block.childNodes.length);
      offered = { exact: text, prefix: before.toString().slice(-40), suffix: after.toString().slice(0, 40) };
      var rect = range.getBoundingClientRect();
      offer.style.left = (rect.left + scrollX) + 'px';
      offer.style.top = (rect.bottom + scrollY + 6) + 'px';
      offer.hidden = false;
    }, 0);
  });
  offer.addEventListener('click', function () {
    pendingAnchor = offered; offer.hidden = true;
    var talk = main.querySelector('.talk');
    if (talk && talk.getBoundingClientRect().right > innerWidth + 4 && !root.classList.contains('talk-in')) tab.click();
    showPending(); // the form is left as it is, so a puzzle already solved stays solved
    var box = main.querySelector('#comment-form textarea');
    if (box) { box.scrollIntoView({ block: 'center' }); box.focus(); }
  });

  // Marked words and their comment light each other.
  function pair(node) {
    var id = node && node.closest && (node.closest('mark.anchored') ? node.closest('mark.anchored').dataset.comment : node.closest('.comment') && node.closest('.comment').id.slice(2));
    return id ? [document.getElementById('a-' + id), document.getElementById('c-' + id)] : [];
  }
  ['mouseover', 'mouseout'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      pair(e.target).forEach(function (node) { if (node) node.classList.toggle('lit', type === 'mouseover'); });
    });
  });
  document.addEventListener('click', function (e) {
    var marked = e.target.closest && e.target.closest('mark.anchored');
    var comment = marked && document.getElementById('c-' + marked.dataset.comment);
    if (comment) comment.scrollIntoView({ block: 'center' });
  });

  // Links that only the service can answer say so, rather than fail, when it is not there.
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a.service-link');
    if (!link || live || root.classList.contains('signed-in')) return;   // the Trowel sends its admin to the desk instead
    e.preventDefault(); e.stopImmediatePropagation();
    // On the live site, "Edit, or suggest an edit" opens Suggestions: new text for a section, held at the Gatehouse (theme/suggest.js).
    if (GATE && /(^|\/)edit\//.test(link.getAttribute('href')) && window.tln && window.tln.suggest && window.tln.suggest()) return;
    // (Said once, after the link's line: the link usually has a neighbour, so a check on nextSibling said nothing.)
    var box = link.closest('p') || link.parentNode;
    if (!box.querySelector('.service-note')) box.appendChild(el('span', { 'class': 'ctx service-note' }, ' This needs the site’s service, which is not running here.'));
  }, true);

  // ---- inside an embedding frame, move between pages by fetching them (the frame keeps only a plain #name) ----

  function absolutize(scope, base) {
    scope.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (href.charAt(0) !== '#' && !/^[a-z]+:/i.test(href)) a.setAttribute('href', new URL(href, base).href);
    });
    scope.querySelectorAll('img[src]').forEach(function (img) {
      var src = img.getAttribute('src');
      if (!/^[a-z]+:/i.test(src)) img.setAttribute('src', new URL(src, base).href);
    });
  }
  function routeOf(url) {
    return url.href.slice(SITE.href.length).replace(/index\.html$/, '').replace(/\/$/, '').replace(/\//g, '-');
  }
  function urlOf(route) {
    var page = route.match(/^(b|w|id)-(.+)$/);
    if (!route) return new URL('', SITE);
    if (page) return new URL(page[1] + '/' + page[2] + '/', SITE);
    if (/^archive/.test(route)) return new URL(route.replace(/-/g, '/') + '/', SITE);
    return new URL(route + '/', SITE);
  }
  function show(url, cameFrom) {
    return fetch(url.href + (/\/$/.test(url.pathname) ? 'index.html' : ''))
      .then(function (res) { if (!res.ok) throw new Error('missing'); return res.text(); })
      .then(function (text) {
        var doc = new DOMParser().parseFromString(text, 'text/html');
        var refresh = doc.querySelector('meta[http-equiv=refresh]');
        if (refresh && !cameFrom) return show(new URL(refresh.content.split('url=')[1], url), url);
        main.innerHTML = doc.getElementById('main').innerHTML;
        document.title = doc.title;
        document.body.className = doc.body.className;
        var bg = document.getElementById('bg');
        bg.innerHTML = doc.getElementById('bg').innerHTML;
        bg.querySelectorAll('div').forEach(function (layer) {
          var image = layer.getAttribute('style').match(/url\('([^']+)'\)/);
          if (image) layer.style.backgroundImage = "url('" + new URL(image[1], url).href + "')";
        });
        here = url;
        pageLayout = doc.documentElement.dataset.pageLayout || '';
        readPopups(doc);
        absolutize(main, url);
        if (cameFrom) main.querySelector('.head').appendChild(el('p', { 'class': 'notice' }, 'You followed an older address for this page, /' + cameFrom.href.slice(SITE.href.length) + ', which still leads here.'));
        try { history.replaceState(null, '', '#' + routeOf(url)); } catch (e) { try { location.hash = routeOf(url); } catch (e2) {} }
        scrollTo(0, 0);
        return init();
      })
      .catch(function () { main.querySelector('.body').innerHTML = '<p class="notice">That page could not be loaded.</p>'; });
  }

  // Scripts that arrive inside fetched HTML do not run, so the pattern maker is started by hand when its page is shown.
  function patternTool() {
    if (!main.querySelector('#pattern-tool')) return;
    if (window.TLNPatternTool) return window.TLNPatternTool.start();
    ['patterns.js', 'pattern-tool.js'].reduce(function (ready, file) {
      return ready.then(function () {
        return new Promise(function (resolve) {
          var script = el('script', { src: new URL('assets/' + file, SITE).href });
          script.onload = script.onerror = resolve;
          document.head.appendChild(script);
        });
      });
    }, Promise.resolve());
  }

  function init() {
    talkIn(false);
    pendingAnchor = null; offer.hidden = true;
    patternTool();
    applyLayout();
    marginalia();
    return hello(true).then(function () { account(); commentForm(); settle(); });
  }

  readPopups(document);
  if (framed) {
    absolutize(document, here);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      var href = a.getAttribute('href');
      if (href.charAt(0) === '#') {
        e.preventDefault();
        var target = document.getElementById(href.slice(1));
        if (target) target.scrollIntoView();
        reveal(href);
        return;
      }
      var url = new URL(href, here), fragment = url.hash;
      if (url.href.indexOf(SITE.href) !== 0 || !/(\/|index\.html)$/.test(url.pathname)) return;
      e.preventDefault();
      url.hash = '';
      show(url).then(function () {
        var target = fragment && document.getElementById(fragment.slice(1));
        if (target) target.scrollIntoView();
        reveal(fragment);
      });
    });
    var first = location.hash.slice(1);
    if (first && first !== routeOf(here)) show(urlOf(first)); else init();
  } else {
    init();
    reveal(location.hash);
  }
})();
