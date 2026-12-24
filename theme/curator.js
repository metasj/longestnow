// The curator. For now, a finder: one key away on every page (/ or Cmd-K, Ctrl-K elsewhere), sliding in
// from the right, searching every post, note, project, tag and section of the site from the build's own catalogue.
// Later this panel is where the curator speaks, annotates and keeps a visitor's progress; see
// docs/curator.md. Progressive enhancement: without this file the Find link goes to /find/, which works alone.
(function () {
  'use strict';
  var me = document.currentScript;
  var SITE = new URL('../', me ? me.src : location.href);
  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  var store = {
    get: function (key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } },
    set: function (key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var name in attrs || {}) node.setAttribute(name, attrs[name]);
    if (text != null) node.textContent = text;
    return node;
  }

  // ---- words: compared without case, accents or curly quotes ----

  function norm(s) {
    s = String(s || '').toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[\u2018\u2019\u201b]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00df/g, 'ss');
  }
  function words(s) { return norm(s).split(/[^a-z0-9\u0370-\u03ff\u0400-\u04ff\u4e00-\u9fff']+/).map(function (w) { return w.replace(/^'+|'+$/g, ''); }).filter(Boolean); }
  var isWord = /[a-z0-9]/;

  // Where in `hay` the word `w` occurs: 3 as a whole word, 2 at the start of a word, 1 inside one, 0 not at all.
  function hit(hay, w, prefixOk) {
    var at = hay.indexOf(w), best = 0;
    while (at >= 0 && best < 3) {
      var start = at === 0 || !isWord.test(hay.charAt(at - 1));
      var end = !isWord.test(hay.charAt(at + w.length) || ' ');
      var score = start && end ? 3 : start ? (prefixOk ? 2.4 : 2) : 1;
      if (score > best) best = score;
      at = hay.indexOf(w, at + 1);
    }
    return best;
  }

  // ---- the catalogue ----

  var catalogue = null, loading = null, textLoaded = false, byId = {};
  var WEIGHT = { t: 10, a: 6, g: 5, x: 2, b: 1 };
  var KIND_BONUS = { item: 0, section: 6, project: 5, note: 1, post: 0, tag: 0.5 };
  var KIND_NAME = { item: 'To get', action: '', answer: 'From the site', section: 'Place', project: 'Project', note: 'Wiki', post: 'Post', tag: 'Tag' };

  function load() {
    if (loading) return loading;
    loading = fetch(new URL('search-index.json', SITE)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        catalogue = data.entries.map(function (e) {
          e.nt = norm(e.t); e.na = norm((e.a || []).join(' \u00b7 ')); e.ng = norm((e.g || []).join(' \u00b7 ')); e.nx = norm(e.x); e.nb = '';
          if (e.id) byId[e.id] = e;
          return e;
        });
        // The full text follows, so that the first answers do not wait for it.
        fetch(new URL('search-text.json', SITE)).then(function (r) { return r.ok ? r.json() : {}; }).then(function (text) {
          for (var id in text) if (byId[id]) { byId[id].b = text[id]; byId[id].nb = norm(text[id]); }
          textLoaded = true;
          if (panel && !panel.hidden && input.value.trim()) render();
          suggestFromPath();
        }).catch(function () {});
        return catalogue;
      });
    loading.catch(function () { loading = null; });
    return loading;
  }

  function score(e, terms, phrase) {
    var total = 0, fields = ['t', 'a', 'g', 'x', 'b'], where = {};
    for (var i = 0; i < terms.length; i++) {
      var last = i === terms.length - 1, best = 0, bestField = null;
      for (var f = 0; f < fields.length; f++) {
        var hay = e['n' + fields[f]];
        if (!hay) continue;
        var short = terms[i].length < 3;
        var h = hit(hay, terms[i], last && !short);
        if (short && h < 3) h = 0;                   // one or two letters count only as a whole word
        var s = h * WEIGHT[fields[f]];
        if (s > best) { best = s; bestField = fields[f]; }
      }
      if (!best) return 0;                           // every word must be found somewhere
      total += best;
      where[bestField] = true;
    }
    if (phrase && e.nt.indexOf(phrase) >= 0) total += 12 + (e.nt === phrase ? 20 : 0) + (e.nt.indexOf(phrase) === 0 ? 6 : 0);
    else if (phrase && e.nb && terms.length > 1 && e.nb.indexOf(phrase) >= 0) total += 6;
    total += KIND_BONUS[e.k] || 0;
    if (e.k === 'tag') total += Math.min(4, Math.log(1 + (e.n || 1)));
    if (e.d) total += Math.max(0, Number(e.d.slice(0, 4)) - 2000) * 0.04;   // a slight lean toward the recent
    if (e.c) total += Math.min(2, e.c * 0.2);
    e._where = where;
    return total;
  }

  // Words in quotes ("how now", or curly quotes) must appear just so, as one run of text; the rest of the
  // query is searched word by word as before. The full text is already in the browser, so this costs no index.
  function quoted(query) {
    var phrases = [], rest = String(query).replace(/["\u201c\u201d\u201e]([^"\u201c\u201d\u201e]+)["\u201c\u201d\u201e]?/g, function (m, p) {
      p = norm(p).replace(/\s+/g, ' ').trim();
      if (p) phrases.push(p);
      return ' ';
    });
    return { phrases: phrases, rest: rest };
  }
  var PHRASE_WEIGHT = { nt: 24, na: 14, ng: 10, nx: 8, nb: 4 };
  function phraseScore(e, phrases, where) {
    var total = 0;
    for (var i = 0; i < phrases.length; i++) {
      var best = 0, field = null;
      for (var f in PHRASE_WEIGHT) {
        var hay = e[f];
        if (!hay) continue;
        var at = hay.indexOf(phrases[i]);
        if (at < 0) continue;
        var s = PHRASE_WEIGHT[f];
        if (f === 'nb') { var n = 0; while (at >= 0 && n < 5) { n++; at = hay.indexOf(phrases[i], at + 1); } s += n - 1; }   // a little more for saying it often
        if (s > best) { best = s; field = f.slice(1); }
      }
      if (!best) return 0;                           // every quoted phrase must be found
      total += best;
      where[field] = true;
    }
    return total;
  }

  function find(query, limit) {
    var q = quoted(query);
    var terms = words(q.rest);
    if ((!terms.length && !q.phrases.length) || !catalogue) return { terms: [], items: [], total: 0 };
    var phrase = q.phrases.length ? '' : norm(query).replace(/\s+/g, ' ').trim();
    var found = [];
    for (var i = 0; i < catalogue.length; i++) {
      var e = catalogue[i];
      if (e.k === 'item') continue;                 // things to get are routed separately (see errands)
      var where = {}, s = 0;
      if (q.phrases.length) { s = phraseScore(e, q.phrases, where); if (!s) continue; s += KIND_BONUS[e.k] || 0; }
      if (terms.length) {
        var t = score(e, terms, phrase);
        if (!t) continue;
        s += t;
        for (var w in e._where) where[w] = true;
      }
      found.push({ e: e, s: s, where: where });
    }
    found.sort(function (a, b) { return b.s - a.s || (b.e.d || '').localeCompare(a.e.d || ''); });
    // Phrases are marked whole, and first, so that a snippet opens on them.
    return { terms: q.phrases.concat(terms), phrases: q.phrases, items: found.slice(0, limit || 40), total: found.length };
  }

  // Text with the searched words marked, built from nodes so that nothing from the catalogue is read as markup.
  function marked(text, terms) {
    var frag = document.createDocumentFragment(), lower = norm(text);
    if (lower.length !== text.length) { frag.appendChild(document.createTextNode(text)); return frag; }
    var spans = [];
    terms.forEach(function (w) {
      var at = lower.indexOf(w);
      while (at >= 0) {
        if (at === 0 || !isWord.test(lower.charAt(at - 1))) spans.push([at, at + w.length]);
        at = lower.indexOf(w, at + 1);
      }
    });
    spans.sort(function (a, b) { return a[0] - b[0]; });
    var pos = 0;
    spans.forEach(function (s) {
      if (s[0] < pos) return;
      if (s[0] > pos) frag.appendChild(document.createTextNode(text.slice(pos, s[0])));
      frag.appendChild(el('mark', {}, text.slice(s[0], s[1])));
      pos = s[1];
    });
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    return frag;
  }

  // A window of the full text around the first word found there.
  function snippet(e, terms) {
    if (!e.b) return '';
    var lower = norm(e.b), at = -1;
    for (var i = 0; i < terms.length && at < 0; i++) at = lower.indexOf(terms[i]);
    if (at < 0) return '';
    var from = Math.max(0, e.b.lastIndexOf(' ', Math.max(0, at - 70)));
    var to = e.b.indexOf(' ', Math.min(e.b.length, at + 130));
    if (to < 0) to = e.b.length;
    return (from > 0 ? '\u2026' : '') + e.b.slice(from, to).trim() + (to < e.b.length ? '\u2026' : '');
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function nice(d) { var p = d.split('-'); return Number(p[2]) + ' ' + MONTHS[p[1] - 1] + ' ' + p[0]; }

  // ---- the visitor's trail, kept only in this browser: the start of "find your place" ----

  var TRAIL = 'tln-trail';
  function remember() {
    if (/\/find\/$/.test(location.pathname) || document.getElementById('curator-suggest')) return;
    var title = (document.querySelector('main h1') || {}).textContent || document.title;
    var url = location.pathname.slice(new URL(SITE).pathname.length);
    var trail = store.get(TRAIL, []).filter(function (t) { return t.u !== url; });
    trail.unshift({ u: url, t: title.trim().slice(0, 120), at: Date.now() });
    store.set(TRAIL, trail.slice(0, 40));
  }

  // ---- the panel ----

  var panel, input, results, status, tab, active = -1, rows = [], opener = null;

  function build() {
    if (panel) return;
    var key = mac ? '\u2318K' : 'Ctrl K';
    panel = el('div', { id: 'curator', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Find on this site', hidden: '' });
    var scrim = el('div', { class: 'curator-scrim' });
    var sheet = el('div', { class: 'curator-sheet' });
    var head = el('div', { class: 'curator-head' });
    var label = el('label', { class: 'curator-label', for: 'curator-q' }, 'Find');
    input = el('input', { id: 'curator-q', type: 'search', autocomplete: 'off', spellcheck: 'false', placeholder: 'Posts, notes, projects, tags\u2026',
      role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'curator-results', 'aria-autocomplete': 'list' });
    var close = el('button', { type: 'button', class: 'curator-close', 'aria-label': 'Close' }, 'Esc');
    head.appendChild(label); head.appendChild(input); head.appendChild(close);
    status = el('p', { class: 'curator-status', role: 'status', 'aria-live': 'polite' });
    results = el('ul', { id: 'curator-results', class: 'curator-results', role: 'listbox', 'aria-label': 'Results' });
    var foot = el('p', { class: 'curator-foot' });
    foot.innerHTML = '<span><kbd>\u2191</kbd><kbd>\u2193</kbd> move</span><span><kbd>\u21b5</kbd> open</span><span><kbd>' + (mac ? '\u2318' : 'Ctrl') + '</kbd><kbd>\u21b5</kbd> new tab</span><span><kbd>/</kbd> or <kbd>' + key + '</kbd> from any page</span>';
    sheet.appendChild(head); sheet.appendChild(status); sheet.appendChild(results); sheet.appendChild(foot);
    panel.appendChild(scrim); panel.appendChild(sheet);
    document.body.appendChild(panel);

    scrim.addEventListener('click', hide);
    close.addEventListener('click', hide);
    var timer;
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, catalogue ? 30 : 0); });
    input.addEventListener('keydown', onKey);
    results.addEventListener('click', function (e) {
      var r = e.target.closest && e.target.closest('.curator-row');
      if (r && r._act && !e.target.closest('.curator-routes') && !(e.metaKey || e.ctrlKey)) { e.preventDefault(); r._act(e); }
    });
    results.addEventListener('mousemove', function (e) {
      var row = e.target.closest && e.target.closest('.curator-row');
      if (row && rows.indexOf(row) !== active) select(rows.indexOf(row), false);
    });
    sheet.addEventListener('keydown', function (e) {        // keep focus inside the panel while it is open
      if (e.key !== 'Tab') return;
      var stops = [input, close].concat(rows[active] ? [].slice.call(rows[active].querySelectorAll('a, button')) : []);
      var i = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(i + (e.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
    });
  }

  function show(query) {
    build();
    if (!panel.hidden) { input.focus(); input.select(); return; }
    opener = document.activeElement;
    panel.hidden = false;
    root.classList.add('curator-open');
    if (query != null) input.value = query;
    input.focus();                                   // at once, so that the first letters typed are not lost
    input.select();
    // One frame hidden-then-shown, so the sheet slides in rather than appearing.
    requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.add('in'); }); });
    status.textContent = catalogue ? '' : 'Opening the catalogue\u2026';
    load().then(render, function () { status.textContent = 'The catalogue could not be read just now. The archive and tags still work.'; });
    render();
  }

  function hide() {
    if (!panel || panel.hidden) return;
    panel.classList.remove('in');
    root.classList.remove('curator-open');
    setTimeout(function () { panel.hidden = true; }, reduced ? 0 : 220);
    if (opener && opener.focus) opener.focus();
  }

  function row(e, terms, where) {
    var li = el('li', { class: 'curator-row kind-' + e.k, role: 'option', id: 'curator-o' + rows.length });
    var a = el('a', { href: e.href || (e.u != null ? new URL(e.u, SITE).href : '#'), tabindex: '-1' });
    if (e.act) { li._act = e.act; if (!e.href) a.setAttribute('role', 'button'); }
    if (e.external) { a.target = '_blank'; a.rel = 'noopener'; }
    var top = el('span', { class: 'curator-top' });
    var title = el('span', { class: 'curator-title' });
    title.appendChild(marked(e.t, terms));
    top.appendChild(title);
    var meta = el('span', { class: 'curator-meta' }, e.meta != null ? e.meta : KIND_NAME[e.k] + (e.d ? ' \u00b7 ' + nice(e.d) : e.y ? ' \u00b7 ' + e.y : '') + (e.k === 'tag' && e.n ? ' \u00b7 ' + e.n : ''));
    top.appendChild(meta);
    a.appendChild(top);
    var line = '';
    if (terms.length && where && where.b && !where.t && !where.x) line = snippet(e, terms);
    if (!line) line = e.x || '';
    if (line) { var p = el('span', { class: 'curator-line' }); p.appendChild(marked(line, terms)); a.appendChild(p); }
    if (e.g && e.g.length && where && where.g) a.appendChild(el('span', { class: 'curator-tags' }, e.g.slice(0, 5).join(' \u00b7 ')));
    if (e.quote) { var bq = el('span', { class: 'curator-quote' }); bq.appendChild(marked(e.quote, terms)); a.appendChild(bq); }
    li.appendChild(a);
    // An item's other ways to get it, as small buttons under its first.
    if (e.routes && e.routes.length > 1) {
      var more = el('span', { class: 'curator-routes' });
      e.routes.slice(1).forEach(function (r) {
        var b = el('button', { type: 'button', tabindex: '-1' }, r.label);
        b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); r.go(); });
        more.appendChild(b);
      });
      li.appendChild(more);
    }
    rows.push(li);
    return li;
  }

  function heading(text) { return el('li', { class: 'curator-group', role: 'presentation' }, text); }

  // ---- the concierge: requests for things, questions, and commands, answered before the plain results ----
  // No model behind it yet: it routes requests to the shop's stores or to SJ, and answers a question with
  // the sentence on the site that best fits it. See docs/curator.md, parts 3 and 6.

  var WANT = /\b(buy|get|getting|order|want|wanted|need|needs|looking for|where can i|how (do|can|could) i (get|buy|order)|shop|store|purchase|gift|send me|ship|swag|merch|sell|sells|selling|price|cost)\b/;
  var QUESTION = /\?\s*$|^(who|what|whats|what's|why|how|where|when|which|is|are|can|could|does|do|did|should|will|tell me)\b/;
  var GOODS = {};   // naming one of these is asking for it
  'sticker shirt tee hoodie button badge pin poster mug pullover sweater jumper hat cap tote bag print'.split(' ').forEach(function (w) { GOODS[w] = 1; });
  var STOP = {};
  ('i me my a an the to of for and or in on at is are am be can could do does did how what who why where when which ' +
   'want wanted need needs get getting buy order like would please some any one ones there here with about it this that ' +
   'shop store swag merch purchase send ship sell sells selling price cost looking find you your have has tell')
    .split(' ').forEach(function (w) { STOP[w] = 1; });
  function stem(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; }
  function content(q) { return words(q).filter(function (w) { return !STOP[w] && w.length > 1; }).map(stem); }

  function feedback(text) {
    var opener = document.getElementById('feedback-open');
    var box = document.querySelector('#feedback textarea');
    hide();
    if (!opener || !box) { location.href = new URL('find/', SITE).href; return; }
    setTimeout(function () {
      opener.click();
      box.value = text;
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    }, reduced ? 0 : 230);
  }

  function askRow(title, line, q) {
    return { k: 'action', t: title, x: line, meta: 'Note to SJ', act: function () { feedback(q); } };
  }

  var HOW = {
    store: function (it, r) { return { label: 'At ' + r.store + ' \u2197', go: function () { window.open(r.url, '_blank', 'noopener'); }, href: r.url }; },
    soon: function (it, r) { return { label: 'Shop opening soon: ask for one', go: function () { feedback('I would like: ' + it.t + ', when the shop opens. Size or colour, if it matters: '); } }; },
    gift: function (it) { return { label: 'Ask for one as a gift', go: function () { feedback('May I ask for ' + it.t + ' as a gift? Who it is for, and why: '); } }; },
    print: function (it) { return { label: 'Free to print', go: function () { location.href = new URL(it.u || 'o/', SITE).href; }, href: new URL(it.u || 'o/', SITE).href }; },
    ask: function (it) { return { label: 'Ask SJ about it', go: function () { feedback('I am interested in ' + it.t + ': '); } }; }
  };

  function errands(terms, wanting) {
    var found = [];
    catalogue.forEach(function (e) {
      if (e.k !== 'item') return;
      var title = words(e.t).map(stem), want = words((e.w || []).join(' ') + ' ' + (e.g || []).join(' ')).map(stem), desc = words(e.x).map(stem);
      var s = 0;
      terms.forEach(function (w) {
        if (title.indexOf(w) >= 0) s += 3; else if (want.indexOf(w) >= 0) s += 2; else if (desc.indexOf(w) >= 0) s += 0.5;
      });
      if (s >= (wanting ? 2 : 3 * terms.length)) found.push({ e: e, s: s });   // unasked, only a title that fits every word
    });
    return found.sort(function (a, b) { return b.s - a.s; }).slice(0, 5).map(function (f) { return f.e; });
  }

  function itemRow(it) {
    var routes = (it.r || []).map(function (r) { return HOW[r.how] && HOW[r.how](it, r); }).filter(Boolean);
    if (!routes.length) routes = [HOW.ask(it)];
    return { k: 'item', t: it.t, x: it.x, meta: routes[0].label, routes: routes, act: routes[0].href ? null : routes[0].go,
      href: routes[0].href || null, external: it.r && it.r[0] && it.r[0].how === 'store' };
  }

  // The sentence on the site that holds the most of the question's words, from the best few pages.
  function answer(terms, found) {
    if (!terms.length) return null;
    var best = null;
    found.items.slice(0, 8).forEach(function (f, rank) {
      var e = f.e;
      if (!e.b) return;
      (e.b.match(/[^.!?]+[.!?]+["\u201d\u2019)]*|[^.!?]+$/g) || []).forEach(function (sentence) {
        sentence = sentence.trim();
        // Prose only: a list flattened into text, a caption or a heading run into a sentence is no answer.
        if (sentence.length < 50 || sentence.length > 420 || /\u00b7|\s\d+\s+\d{4}|^[a-z\u2026]/.test(sentence) || sentence.split(' ').length < 8) return;
        var have = words(sentence).map(stem), hits = 0;
        terms.forEach(function (w) { if (have.indexOf(w) >= 0) hits++; });
        var titled = terms.every(function (w) { return words(e.t).map(stem).indexOf(w) >= 0; });
        var s = hits / terms.length - rank * 0.04 + (titled ? 0.3 : 0) + (e.k === 'section' || e.k === 'note' ? 0.05 : 0);
        if (hits >= Math.max(1, Math.ceil(terms.length * 0.6)) && (!best || s > best.s)) best = { s: s, e: e, quote: sentence };
      });
    });
    return best;
  }

  // Rows above the results, and a line for the status; nothing when the query is a plain search.
  function concierge(q, found) {
    var lower = norm(q), terms = content(q);
    var wanting = WANT.test(lower) || terms.some(function (w) { return GOODS[w]; });
    // A question ends in ? or opens with a question word and runs to three words or more ("how now" is a search).
    var asking = /\?\s*$/.test(lower) || (QUESTION.test(lower) && words(lower).length >= 3);
    var items = terms.length ? errands(terms, wanting) : [];
    var said = '';
    if (items.length) {
      results.appendChild(heading(wanting ? 'You can get' : 'To get'));
      items.forEach(function (it) { results.appendChild(row(itemRow(it), terms, { t: true })); });
      said = items.length === 1 ? 'Here is where to get it.' : 'Here are ' + items.length + ' things that fit, and where to get them.';
    } else if (wanting) {
      results.appendChild(heading('You asked for something'));
      results.appendChild(row(askRow('Ask SJ for it', 'Nothing like that is on offer here yet. Say what you are after, and it may be made, found or given.', q), [], null));
      said = 'Not on offer yet, but you can ask.';
    }
    if (asking && !wanting) {
      var a = answer(terms, found);
      results.appendChild(heading('Answer'));
      if (a) {
        results.appendChild(row({ k: 'answer', t: a.e.t, u: a.e.u, quote: a.quote, meta: 'From ' + (KIND_NAME[a.e.k] || 'the site').toLowerCase() + (a.e.d ? ', ' + nice(a.e.d) : '') }, terms, null));
        said = 'The closest the site comes to an answer, with where it says so.';
      } else said = 'The site does not answer that directly yet.';
      results.appendChild(row(askRow('Ask SJ directly', 'Send the question as a note.', q), [], null));
    }
    return said;
  }

  // ---- commands, after a > ----

  var COMMANDS = [
    { t: 'Random post', x: 'Any post from the last twenty-odd years', go: function () {
      var posts = catalogue.filter(function (e) { return e.k === 'post'; });
      location.href = new URL(posts[Math.floor(Math.random() * posts.length)].u, SITE).href; } },
    { t: 'Dark theme', x: 'Light text on a dark page', go: function () { theme('dark'); } },
    { t: 'Light theme', x: 'Dark text on a light page', go: function () { theme('light'); } },
    { t: 'Automatic theme', x: 'Follow this device', go: function () { theme('auto'); } },
    { t: 'Feedback', x: 'Send SJ a note about this page', go: function () { feedback(''); } },
    { t: 'Projects', x: 'The showcase at /o/', go: function () { location.href = new URL('o/', SITE).href; } },
    { t: 'Forget my trail', x: 'Clear the pages this browser remembers you visiting', go: function () { store.set(TRAIL, []); input.value = ''; render(); status.textContent = 'Forgotten.'; } }
  ];
  function theme(v) {
    try { localStorage.setItem('tln-theme', v); } catch (e) {}
    if (v === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', v);
    var b = document.getElementById('theme-toggle'); if (b) b.textContent = 'Theme: ' + v;
    hide();
  }
  function commands(q) {
    var terms = words(q);
    // The list of projects is offered only where the side column offers it.
    var listed = root.classList.contains('signed-in') || !!document.querySelector('li:not([data-members-only]) > a[href$="o/"]');
    var list = COMMANDS.filter(function (c) { if (c.t === 'Projects' && !listed) return false; var n = norm(c.t + ' ' + c.x); return terms.every(function (w) { return n.indexOf(w) >= 0; }); });
    status.textContent = list.length ? 'Commands' : 'No command like that.';
    results.appendChild(heading('Commands'));
    list.forEach(function (c) { results.appendChild(row({ k: 'action', t: c.t, x: c.x, meta: '', act: c.go }, terms, { t: true })); });
  }

  var PAGE = 40, shown = PAGE, lastQuery = null;

  function render() {
    if (!panel) return;
    var q = input.value.trim();
    results.textContent = '';
    rows = []; active = -1;
    if (!catalogue) return;
    if (!q) { welcome(); return; }
    if (q.charAt(0) === '>') { commands(q.slice(1).trim()); select(0, false); return; }
    if (q !== lastQuery) { shown = PAGE; lastQuery = q; }
    var found = find(q, shown);
    var said = concierge(q, found);
    if (!found.items.length) {
      var exact = quoted(q).phrases;
      status.textContent = said ? said : !textLoaded ? 'Nothing in the titles yet; still reading the full text\u2026'
        : exact.length ? 'No page has the exact words \u201c' + exact.join('\u201d and \u201c') + '\u201d.' : 'Nothing found for \u201c' + q + '\u201d.';
      if (!said) results.appendChild(row(askRow('Ask SJ about \u201c' + q + '\u201d', 'Nothing here answers that yet. Send it as a note, and it may become a page.', q), [], null));
      select(0, false);
      return;
    }
    status.textContent = said || (found.total + (found.total === 1 ? ' match' : ' matches') + (found.phrases.length ? ' for the exact words in quotes' : '') + (found.total > found.items.length ? ', the best ' + found.items.length + ' shown' : '') + (textLoaded ? '' : ' (titles only so far)'));
    var first = -1;
    found.items.forEach(function (f, i) {
      if (i === 0) results.appendChild(heading(said ? 'On the site' : 'Best match'));
      else if (i === 1 && !said) results.appendChild(heading('More'));
      else if (i > 1 && i % PAGE === 0) results.appendChild(heading('Results ' + (i + 1) + '\u2013' + Math.min(i + PAGE, found.total)));
      if (i === shown - PAGE) first = rows.length;
      results.appendChild(row(f.e, found.terms, f.where));
    });
    // The next page, on request: Enter on this row, a click, or Page Down at the end of the list.
    if (found.total > found.items.length) {
      var next = Math.min(PAGE, found.total - found.items.length);
      results.appendChild(row({ k: 'action', t: 'Show the next ' + next, x: 'Results ' + (found.items.length + 1) + '\u2013' + (found.items.length + next) + ' of ' + found.total, meta: '',
        act: function () { shown += PAGE; render(); } }, [], null));
    }
    var keepAt = shown > PAGE && first >= 0 ? first : 0;
    select(keepAt, keepAt > 0);
  }

  // With nothing typed: where you have been, what is here, what is new.
  function welcome() {
    var here = location.pathname.slice(new URL(SITE).pathname.length);
    var trail = store.get(TRAIL, []).filter(function (t) { return t.u !== here; }).slice(0, 5);
    var byUrl = {};
    catalogue.forEach(function (e) { byUrl[e.u] = e; });
    status.textContent = trail.length ? 'Welcome back.' : 'Welcome. Type to search, or start from one of these.';
    if (trail.length) {
      results.appendChild(heading('Where you were'));
      trail.forEach(function (t) { results.appendChild(row(byUrl[t.u] || { k: 'section', t: t.t, u: t.u }, [], null)); });
    }
    var projects = catalogue.filter(function (e) { return e.k === 'project'; }).slice(0, 6);
    if (projects.length) { results.appendChild(heading('Projects')); projects.forEach(function (e) { results.appendChild(row(e, [], null)); }); }
    results.appendChild(heading('Newest'));
    catalogue.filter(function (e) { return e.k === 'post' && e.d; }).sort(function (a, b) { return b.d.localeCompare(a.d); })
      .slice(0, 4).forEach(function (e) { results.appendChild(row(e, [], null)); });
    results.appendChild(heading('Places'));
    catalogue.filter(function (e) { return e.k === 'section'; }).forEach(function (e) { results.appendChild(row(e, [], null)); });
    results.appendChild(el('li', { class: 'curator-note', role: 'presentation' }, 'Try \u201cstickers\u201d, \u201cwhere can I get an Internet in a Box?\u201d, \u201cwhat is the Longest Now?\u201d, or > for commands.'));
  }

  function select(i, scroll) {
    if (rows[active]) { rows[active].classList.remove('on'); rows[active].removeAttribute('aria-selected'); }
    active = rows.length ? (i + rows.length) % rows.length : -1;
    if (!rows[active]) { input.removeAttribute('aria-activedescendant'); return; }
    rows[active].classList.add('on');
    rows[active].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', rows[active].id);
    if (scroll !== false) rows[active].scrollIntoView({ block: 'nearest' });
  }

  function onKey(e) {
    if (e.key === 'PageDown') { e.preventDefault(); select(Math.min(rows.length - 1, active + 10)); }
    else if (e.key === 'PageUp') { e.preventDefault(); select(Math.max(0, active - 10)); }
    else if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { e.preventDefault(); select(active + 1); }
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { e.preventDefault(); select(active - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      var link = rows[active] && rows[active].querySelector('a');
      if (!link) return;
      if (rows[active]._act) { rows[active]._act(e); return; }
      if (e.metaKey || e.ctrlKey) window.open(link.href, '_blank', 'noopener');
      else location.href = link.href;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (input.value) { input.value = ''; render(); } else hide();
    }
  }

  // ---- the hot keys, and every way in ----

  function typing(t) { return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && k === 'k') {
      e.preventDefault();
      if (panel && !panel.hidden && document.activeElement === input) hide(); else show();
    } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e.target)) {
      e.preventDefault();
      show();
    } else if (e.key === 'Escape' && panel && !panel.hidden && e.target !== input) hide();
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-curator-open]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    show(a.getAttribute('data-curator-open') || null);
  });
  // Fetch the catalogue as soon as a reader shows intent, not on every page view.
  document.addEventListener('pointerover', function (e) { if (e.target.closest && e.target.closest('[data-curator-open]')) load(); }, { passive: true });

  // A tab on the right edge: the curator's place on the page, always one press away.
  tab = el('button', { type: 'button', class: 'thumb curator-tab', 'data-curator-open': '', title: 'Find (press / or ' + (mac ? '\u2318K' : 'Ctrl K') + ')', 'aria-label': 'Find on this site' });
  tab.appendChild(el('span', { class: 'thumb-glyph', 'aria-hidden': 'true' }, '\u2315'));
  tab.appendChild(el('span', { class: 'thumb-word' }, 'Find'));
  if (window.tlnThumb) window.tlnThumb(tab, true); else document.body.appendChild(tab);
  var findLink = document.querySelector('#sidebar .find kbd');
  if (findLink) findLink.textContent = mac ? '\u2318K' : '/';

  // The find page opens the panel at once; its form, and any ?q=, go to the panel too.
  var form = document.querySelector('[data-curator-form]');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); show(form.q.value); });
  var asked = new URLSearchParams(location.search).get('q');
  if (form || (asked && /\/find\/$/.test(location.pathname))) show(asked || '');

  // On the page for a missing address: what the address seems to have been looking for.
  var suggested = false;
  function suggestFromPath() {
    var box = document.getElementById('curator-suggest');
    if (!box || suggested || !catalogue) return;
    var path = decodeURIComponent(location.pathname).replace(/\.(html?|php)$/, '').replace(/\b(sj|e|w|o|t|19\d\d|20\d\d|\d{1,2}|page|feed|tag|category)\b/g, ' ');
    var wanted = words(path.replace(/[-_\/]+/g, ' ')).filter(function (w) { return w.length > 2; }).slice(0, 6);
    if (!wanted.length) return;
    // Try every word, then drop words until something answers.
    var found = { items: [] };
    for (var n = wanted.length; n > 0 && !found.items.length; n--) found = find(wanted.slice(0, n).join(' '), 5);
    if (!found.items.length) return;
    suggested = true;
    box.appendChild(el('h2', {}, 'Perhaps one of these'));
    var ul = el('ul', { class: 'curator-suggest' });
    found.items.forEach(function (f) {
      var li = el('li'), a = el('a', { href: new URL(f.e.u, SITE).href }, f.e.t);
      li.appendChild(a);
      li.appendChild(document.createTextNode(' '));
      li.appendChild(el('span', { class: 'ctx' }, KIND_NAME[f.e.k] + (f.e.d ? ', ' + nice(f.e.d) : '')));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    var more = el('p'), m = el('a', { href: new URL('find/?q=' + encodeURIComponent(wanted.join(' ')), SITE).href, 'data-curator-open': wanted.join(' ') }, 'Search for more');
    more.appendChild(m);
    box.appendChild(more);
  }
  if (document.getElementById('curator-suggest')) load().then(suggestFromPath);

  remember();

  // A small handle for what comes later (annotations, a conversation, progress), and for tests.
  window.curator = { open: show, close: hide, find: function (q, n) { return load().then(function () { return find(q, n); }); } };
})();
