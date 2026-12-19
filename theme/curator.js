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
  var KIND_BONUS = { section: 6, project: 5, note: 1, post: 0, tag: 0.5 };
  var KIND_NAME = { section: 'Place', project: 'Project', note: 'Wiki', post: 'Post', tag: 'Tag' };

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

  function find(query, limit) {
    var terms = words(query);
    if (!terms.length || !catalogue) return [];
    var phrase = norm(query).replace(/\s+/g, ' ').trim();
    var found = [];
    for (var i = 0; i < catalogue.length; i++) {
      var s = score(catalogue[i], terms, phrase);
      if (s) found.push({ e: catalogue[i], s: s, where: catalogue[i]._where });
    }
    found.sort(function (a, b) { return b.s - a.s || (b.e.d || '').localeCompare(a.e.d || ''); });
    return { terms: terms, items: found.slice(0, limit || 40), total: found.length };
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
    results.addEventListener('mousemove', function (e) {
      var row = e.target.closest && e.target.closest('.curator-row');
      if (row && rows.indexOf(row) !== active) select(rows.indexOf(row), false);
    });
    sheet.addEventListener('keydown', function (e) {        // keep focus inside the panel while it is open
      if (e.key !== 'Tab') return;
      var stops = [input, close].concat(rows[active] ? [rows[active].querySelector('a')] : []);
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
    var a = el('a', { href: new URL(e.u, SITE).href, tabindex: '-1' });
    var top = el('span', { class: 'curator-top' });
    var title = el('span', { class: 'curator-title' });
    title.appendChild(marked(e.t, terms));
    top.appendChild(title);
    var meta = el('span', { class: 'curator-meta' }, KIND_NAME[e.k] + (e.d ? ' \u00b7 ' + nice(e.d) : e.y ? ' \u00b7 ' + e.y : '') + (e.k === 'tag' && e.n ? ' \u00b7 ' + e.n : ''));
    top.appendChild(meta);
    a.appendChild(top);
    var line = '';
    if (terms.length && where && where.b && !where.t && !where.x) line = snippet(e, terms);
    if (!line) line = e.x || '';
    if (line) { var p = el('span', { class: 'curator-line' }); p.appendChild(marked(line, terms)); a.appendChild(p); }
    if (e.g && e.g.length && where && where.g) a.appendChild(el('span', { class: 'curator-tags' }, e.g.slice(0, 5).join(' \u00b7 ')));
    li.appendChild(a);
    rows.push(li);
    return li;
  }

  function heading(text) { return el('li', { class: 'curator-group', role: 'presentation' }, text); }

  function render() {
    if (!panel) return;
    var q = input.value.trim();
    results.textContent = '';
    rows = []; active = -1;
    if (!catalogue) return;
    if (!q) { welcome(); return; }
    var found = find(q, 40);
    if (!found.items.length) {
      status.textContent = textLoaded ? 'Nothing found for \u201c' + q + '\u201d.' : 'Nothing in the titles yet; still reading the full text\u2026';
      return;
    }
    status.textContent = found.total + (found.total === 1 ? ' match' : ' matches') + (found.total > found.items.length ? ', the best ' + found.items.length + ' shown' : '') + (textLoaded ? '' : ' (titles only so far)');
    found.items.forEach(function (f, i) {
      if (i === 0) results.appendChild(heading('Best match'));
      else if (i === 1) results.appendChild(heading('More'));
      results.appendChild(row(f.e, found.terms, f.where));
    });
    select(0, false);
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
    results.appendChild(el('li', { class: 'curator-note', role: 'presentation' }, 'For now the curator only finds things. In time it will also greet, guide and keep your place.'));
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
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { e.preventDefault(); select(active + 1); }
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { e.preventDefault(); select(active - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      var link = rows[active] && rows[active].querySelector('a');
      if (!link) return;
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
  tab = el('button', { type: 'button', class: 'curator-tab', 'data-curator-open': '', title: 'Find (press / or ' + (mac ? '\u2318K' : 'Ctrl K') + ')', 'aria-label': 'Find on this site' });
  tab.appendChild(el('span', { class: 'curator-tab-glyph', 'aria-hidden': 'true' }, '\u2315'));
  tab.appendChild(el('span', { class: 'curator-tab-word' }, 'Find'));
  document.body.appendChild(tab);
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
