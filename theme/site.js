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
          if (!res.ok) throw new Error(json.error || 'not accepted');
          return json;
        });
      });
  }

  // ---- the Dials: Theme | Columns | Text. Each cycles through its choices and remembers the last. ----
  // The current setting shows in a small popover under the button (CSS, from data-value);
  // a change is marked by a Frisson: a sound so faint that most will miss it.

  var LABELS = { auto: 'auto', light: 'light', dark: 'dark', 1: 'one', 3: 'three', smaller: 'smaller', larger: 'larger' };

  function cycler(buttonId, key, attribute, values, label, whenAuto) {
    var button = document.getElementById(buttonId), value = store.get(key) || 'auto';
    if (!button) return function () {};
    if (values.indexOf(value) < 0) value = 'auto';
    function apply() {
      var use = value === 'auto' ? whenAuto() : value;
      if (use) root.setAttribute(attribute, use); else root.removeAttribute(attribute);
      var shown = label === 'Text' && value === 'auto' ? 'normal' : LABELS[value];
      button.textContent = label;
      button.setAttribute('data-value', shown);
      button.setAttribute('aria-label', label + ': ' + shown);
      settle();
    }
    button.addEventListener('click', function () {
      value = values[(values.indexOf(value) + 1) % values.length];
      store.set(key, value);
      apply();
      frisson(button, label);
    });
    apply();
    return apply;
  }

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
  cycler('size-toggle', 'tln-size', 'data-size', ['auto', 'larger', 'smaller'], 'Text', function () { return ''; });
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
      var footnote = document.getElementById(ref.getAttribute('href').split('#')[1]);
      var block = ref.closest('.post > *');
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

  // Put each note level with its paragraph, and decide whether the talk column needs its tab.
  function settle() {
    main.querySelectorAll('.mnote').forEach(function (note) { note.style.top = note.block.offsetTop + 'px'; });
    var talk = main.querySelector('.talk'), tab = document.getElementById('talk-toggle');
    if (!tab) return;
    var offscreen = !!talk && !root.classList.contains('talk-in') && talk.getBoundingClientRect().right > innerWidth + 4;
    tab.hidden = !talk || !(offscreen || root.classList.contains('talk-in'));
  }

  var tab = el('button', { id: 'talk-toggle', type: 'button', hidden: '' }, 'Comments');
  tab.addEventListener('click', function () {
    root.classList.toggle('talk-in');
    tab.textContent = root.classList.contains('talk-in') ? 'Close' : 'Comments';
    settle();
  });
  document.body.appendChild(tab);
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
    // Without the service there is nothing to sign in to, so the box stays empty (the comment form says why, if asked).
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
    var links = [['account', me.name]];
    if (me.can.indexOf('edit-wiki') >= 0) links.push(['new', 'Write']);
    if (me.can.indexOf('see-drafts') >= 0) links.push(['drafts', 'Drafts']);
    if (me.can.indexOf('queue') >= 0) links.push(['queue', 'Queue' + (me.waiting ? ' (' + me.waiting + ')' : '')]);
    if (me.can.indexOf('people') >= 0) links.push(['people', 'People']);
    links.forEach(function (pair, i) {
      var line = el('p');
      var a = el('a', { href: new URL(pair[0], SERVICE).href }, pair[1]);
      if (i === 0) a.style.fontWeight = '600';
      line.appendChild(a); accountBox.appendChild(line);
    });
    var out = el('a', { href: '#' }, 'Sign out');
    out.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      call('logout').then(function () { me = null; account(); commentForm(); });
    });
    var last = el('p'); last.appendChild(out); accountBox.appendChild(last);
  }

  // ---- comments: a short strip of picture and one click, then held for review. Members skip the puzzle. ----

  var pendingAnchor = null; // words the reader selected to comment on, if any
  var showPending = function () {}; // redraws the line in the form that names them

  function commentForm() {
    var old = main.querySelector('#comment-form');
    if (!old) return;
    var form = old.cloneNode(true);
    old.replaceWith(form); // a fresh copy carries no listeners from an earlier pass

    var puzzle = form.querySelector('.puzzle'), box = form.querySelector('.pz'), ask = form.querySelector('.ask'), typed = form.querySelector('.typed');
    var send = form.querySelector('button[type=submit]'), result = form.querySelector('.result'), on = form.querySelector('.on');
    var current = null, pass = null, ring = null, mark = null, wantWords = false;

    function show(dealt) {
      current = dealt; pass = null;
      puzzle.classList.remove('solved');
      var words = !!dealt && dealt.kind === 'word';
      box.hidden = words; typed.hidden = !words;
      box.className = 'pz';
      box.innerHTML = dealt && dealt.svg ? dealt.svg : '';
      ask.textContent = dealt ? dealt.ask : 'No puzzle could be loaded.';
      if (dealt && dealt.level) ask.appendChild(el('span', { 'class': 'level', title: 'Difficulty, from 1 to 5' }, ' (' + dealt.level + ')'));
      ring = el('span', { 'class': 'ring' }); mark = el('span', { 'class': 'mark' });
      box.appendChild(ring); box.appendChild(mark);
      form.answer.value = '';
      send.disabled = true;
    }
    function fresh() {
      if (live || gate) return talk('challenge', { kind: wantWords ? 'word' : '' }).then(function (reply) { show(reply.challenge); }, function () { show(null); });
      return loadSamples().then(function (list) {
        var fitting = list.filter(function (item) { return (item.kind === 'word') === wantWords; });
        show(fitting[Math.floor(Math.random() * fitting.length)]);
      });
    }
    function solved(earned) { pass = earned; box.classList.add('solved'); puzzle.classList.add('solved'); send.disabled = false; result.textContent = ''; }
    function missed(next) {
      box.classList.add('miss');
      result.textContent = 'Not quite there.';
      setTimeout(function () { box.classList.remove('miss'); if (next) show(next); }, 320);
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
    form.querySelector('.check').addEventListener('click', function () { answer({ text: form.answer.value }); });
    form.answer.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); answer({ text: form.answer.value }); } });
    form.querySelector('.another').addEventListener('click', fresh);
    form.querySelector('.words').addEventListener('click', function (e) {
      wantWords = !wantWords;
      e.target.textContent = wantWords ? 'as a picture instead' : 'in words instead';
      fresh();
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

    form.querySelector('.who').hidden = puzzle.hidden = !!me;
    if (me) { result.textContent = 'Signed in as ' + me.name + '.'; send.disabled = false; }
    else if (live || gate) show(challenge);
    else fresh();

    function shown(author, body, label) {
      var list = main.querySelector('ol.comments');
      if (!list) { list = el('ol', { 'class': 'comments' }); form.parentNode.insertBefore(list, form); }
      var item = el('li', { 'class': 'comment pending' }), meta = el('div', { 'class': 'comment-meta' });
      meta.appendChild(el('span', { 'class': 'author' }, author));
      meta.appendChild(document.createTextNode(' · ' + label));
      item.appendChild(meta);
      if (pendingAnchor) item.appendChild(el('p', { 'class': 'quoted' }, '“' + pendingAnchor.exact + '”'));
      item.appendChild(el('p', {}, body)); list.appendChild(item);
      form.body.value = ''; pendingAnchor = null; showAnchor();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var author = me ? me.name : form.author.value.trim(), body = form.body.value.trim();
      if (!author || !body) { result.textContent = 'A name and a comment are both needed.'; return; }
      try { sessionStorage.setItem('tln-name', author); } catch (err) {}   // Feedback (theme/feedback.js) signs with it, this tab only
      if (!live && !gate) {
        shown(author, body, 'held for review, visible only to you');
        result.textContent = 'This is a demonstration with no service behind it, so nothing was stored.';
        fresh();
        return;
      }
      talk('comment', { post: form.dataset.post, page: location.pathname, author: author, body: body, website: form.website.value, pass: pass, anchor: pendingAnchor }).then(
        function (reply) {
          var published = reply.status === 'published';
          shown(author, body, published ? 'published' : 'held for review, visible only to you');
          result.textContent = published ? 'Published.' : 'Thank you. It will appear once someone has read it.';
        },
        function (err) { result.textContent = 'Not sent: ' + err.message + '.'; })
        .then(function () { if (!me) return fresh(); });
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
    if (!link || live) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!link.nextSibling) link.parentNode.appendChild(el('span', { 'class': 'ctx' }, 'This needs the site’s service, which is not running in this demonstration.'));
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
    root.classList.remove('talk-in'); tab.textContent = 'Comments';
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
        return;
      }
      var url = new URL(href, here), fragment = url.hash;
      if (url.href.indexOf(SITE.href) !== 0 || !/(\/|index\.html)$/.test(url.pathname)) return;
      e.preventDefault();
      url.hash = '';
      show(url).then(function () {
        var target = fragment && document.getElementById(fragment.slice(1));
        if (target) target.scrollIntoView();
      });
    });
    var first = location.hash.slice(1);
    if (first && first !== routeOf(here)) show(urlOf(first)); else init();
  } else {
    init();
  }
})();
