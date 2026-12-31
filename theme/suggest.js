// Suggestions: any reader may propose new text for one section of a page, on the live site.
//
// "Edit, or suggest an edit" (or "Edit this page") turns the page into suggest mode. Each section, split at
// its headings, gets a pencil at once, before the text has arrived; the pencil or a double-click opens that section's markdown in place, with a
// short note of what changed, a name, and the same puzzle comments use. Send holds it at the Gatehouse
// (POST /gate/suggest); the admin reads it in the Trowel's Gate queue beside comments, and applying it
// commits the new text, only if the old text is still in the page, exactly once.
//
// The page's markdown is read from the repository (the article's data-src). Sections are matched to the
// rendered headings by order, with a check on their words; where they do not match, the whole page is one
// section. Without the Gatehouse nothing here runs. See docs/gate.md, "Suggestions".
(function () {
  'use strict';
  var tln = window.tln;
  if (!tln) return;
  var el = tln.el, main = document.getElementById('main');
  var on = false, article = null, bar = null, quiet = null, sections = [], file = null, loaded = null;
  // Signed in to the Trowel: the admin's own edits skip the puzzle and wait in the queue all the same, so a
  // day's edits are read together and applied in one commit. The pencils are there from the start.
  var admin = null;
  ['sessionStorage', 'localStorage'].forEach(function (kind) {
    try { if (!admin && window[kind].getItem('tln-trowel')) admin = JSON.parse(window[kind].getItem('tln-trowel')); } catch (e) {}
  });
  if (admin && !admin.token) admin = null;
  var GATE = document.documentElement.dataset.gate;
  // The admin's section edit is saved straight to the repository by the Trowel (window.tlnTrowel, from
  // theme/trowel.js, which loads first): no puzzle, no queue, no Worker. Readers' suggestions go to the Gate.
  var trowel = function () { return admin && window.tlnTrowel; };
  function sendSuggestion(body) {
    if (trowel()) return trowel().saveSection(body);
    if (!admin) return tln.talk('suggest', body);
    return fetch(new URL('suggest', new URL(GATE, location.href)), { method: 'POST', headers: { authorization: 'Bearer ' + admin.token, 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) { return res.json().then(function (j) { if (!res.ok) throw new Error(j.error || 'not accepted'); return j; }); });
  }

  var HEADER = /^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/;
  var ATX = /^(#{1,6})[ \t]+(.*?)[ \t#]*$/;
  var FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/;

  // The body's sections: [{ start, end, heading }] as offsets into the file, split at ATX headings outside fences.
  function splitSections(text) {
    var m = text.match(HEADER), start = m ? m[0].length : 0;
    var out = [{ start: start, heading: '' }], fence = null, pos = start;
    text.slice(start).split('\n').forEach(function (line) {
      var f = line.match(FENCE);
      if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; }
      else if (!fence) {
        var h = line.match(ATX);
        if (h) out.push({ start: pos, heading: h[2] });
      }
      pos += line.length + 1;
    });
    out.forEach(function (s, i) { s.end = i + 1 < out.length ? out[i + 1].start : text.length; });
    return out;
  }

  var words = function (s) { return String(s).toLowerCase().replace(/\[\[([^\]|]*\|)?|\]\]|\]\([^)]*\)|[^a-z0-9]+/g, ''); };
  var trimEnd = function (s) { return s.replace(/\s+$/, ''); };

  // Pair each markdown section with the article's nodes, walking the children once and starting a new
  // section at each heading. False if the headings do not line up.
  function group(parts) {
    var kids = [];
    Array.prototype.forEach.call(article.children, function (n) {
      if (/(^| )sg-(bar|quiet|pen|sent)( |$)/.test(n.className)) return;
      if (!n.classList.contains('read-on')) { kids.push(n); return; }
      Array.prototype.forEach.call(n.children, function (c) { if (c.tagName !== 'SUMMARY') kids.push(c); }); // sections go on inside a fold
    });
    var heads = kids.filter(function (n) { return /^H[1-6]$/.test(n.tagName); });
    if (heads.length !== parts.length - 1) return false;
    for (var i = 0; i < heads.length; i++) {
      var a = words(heads[i].textContent), b = words(parts[i + 1].heading);
      if (b && a.indexOf(b.slice(0, 6)) < 0) return false;
    }
    var k = 0;
    parts.forEach(function (p) { p.nodes = []; });
    kids.forEach(function (n) { if (n === heads[k]) k++; parts[k].nodes.push(n); });
    return true;
  }

  function headingsOf() {
    var found = article.querySelectorAll(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6, :scope > .read-on > h1, :scope > .read-on > h2, :scope > .read-on > h3, :scope > .read-on > h4, :scope > .read-on > h5, :scope > .read-on > h6');
    return Array.prototype.map.call(found, function (h) { return { heading: h.textContent }; });
  }

  // The whole page as one section, for when the headings and the markdown do not line up.
  function wholeOf(start) {
    var whole = { start: start, end: file.length, heading: '', nodes: [] };
    Array.prototype.forEach.call(article.children, function (n) { if (!/(^| )sg-(bar|quiet|pen|sent)( |$)/.test(n.className)) whole.nodes.push(n); });
    return whole;
  }

  function pencil(p, i, many) {
    p.nodes.forEach(function (n) { n.sgSection = p; });
    var pen = el('button', { type: 'button', 'class': 'sg-pen', title: (admin ? 'Edit ' : 'Suggest new text for ') + (p.heading ? '“' + p.heading.replace(/✎/g, '').trim() + '”' : many ? 'the opening' : 'this page') }, '✎');
    pen.addEventListener('click', function () { open(p); });
    var first = p.nodes[0];
    if (/^H[1-6]$/.test(first.tagName)) first.appendChild(pen); else first.parentNode.insertBefore(pen, first);
    p.pen = pen;
  }

  function clearPencils() { sections.forEach(function (p) { if (p.pen) p.pen.remove(); }); sections = []; }

  // The page's markdown, asked for once. The admin reads it through GitHub's API, which is never behind a
  // cache, so a page made or saved a minute ago is there; readers read the raw file.
  function read() {
    var reading = trowel() ? trowel().read(article.dataset.source).then(function (f) {
      if (!f) throw new Error('the page’s text is not in the repository yet (a page made on the local preview is only on that computer until it is pushed)');
      return f.text;
    }) : fetch(article.dataset.src, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('the page’s text could not be read');
      return res.text();
    });
    return reading.then(function (text) {
      file = text.replace(/\r\n/g, '\n');
      var parts = splitSections(file);
      if (!group(parts)) {                 // the headings do not line up: offer the whole page as one section
        clearPencils();
        var whole = wholeOf(parts[0].start);
        whole.index = 0;
        sections = [whole];
        if (on) pencil(whole, 0, false); else whole.nodes.forEach(function (n) { n.sgSection = whole; });
        return;
      }
      // The pencils already stand by the right words; give each its place in the file.
      sections.forEach(function (s) {
        var p = parts[s.index];
        s.start = p.start; s.end = p.end; s.heading = p.heading;
      });
    });
  }

  function enter() {
    article = main.querySelector('.post:not(.stream)[data-src]');
    if (!article) return false;
    if (on) { bar.scrollIntoView({ block: 'nearest' }); return true; }
    on = true;
    document.documentElement.classList.add('suggesting');
    if (quiet) { quiet.remove(); quiet = null; }
    bar = el('p', { 'class': 'sg-bar', role: 'status' });
    article.insertBefore(bar, article.firstChild);
    var done = el('button', { type: 'button' }, 'Hide pencils');
    done.addEventListener('click', leave);
    bar.appendChild(document.createTextNode(trowel()
      ? 'Editing: double-click a section, or click ✎. Save commits to the site, which shows it after the next build, in a minute or two. '
      : admin ? 'Editing: double-click a section, or click ✎. Edits wait in the Gate queue until you apply them together. '
      : 'Suggesting: click ✎ by a section, or double-click it, to propose new text. Someone reads each suggestion before it goes in. '));
    bar.appendChild(done);
    // Pencils first, by the headings on the page; the text follows.
    var parts = [{ heading: '' }].concat(headingsOf());
    if (file === null && group(parts)) {
      sections = parts.filter(function (p, i) { p.index = i; return p.nodes.length; });
    } else if (file !== null) {
      var real = splitSections(file);
      if (group(real)) sections = real.filter(function (p, i) { p.index = i; return p.nodes.length && file.slice(p.start, p.end).trim(); });
      else { var whole = wholeOf(real[0].start); whole.index = 0; sections = [whole]; }
    }
    sections.forEach(function (p, i) { pencil(p, i, sections.length > 1); });
    if (!loaded) loaded = read().catch(function (err) {
      loaded = null;
      clearPencils();
      bar.textContent = (admin ? 'Editing is' : 'Suggestions are') + ' not open here: ' + err.message + '.';
      throw err;
    });
    loaded.catch(function () {});
    return true;
  }

  // Put the pencils away; a quiet link stays, to bring them back.
  function leave() {
    var t = document.querySelector('.sg-editor');
    if (t) { t.scrollIntoView({ block: 'center' }); return; }
    on = false;
    document.documentElement.classList.remove('suggesting');
    clearPencils();
    if (bar) bar.remove();
    quietLink();
  }

  function quietLink() {
    quiet = el('p', { 'class': 'sg-quiet' });
    var link = el('button', { type: 'button' }, admin ? '✎ edit' : '✎ suggest an edit');
    link.addEventListener('click', enter);
    quiet.appendChild(link);
    article.insertBefore(quiet, article.firstChild);
  }

  // The section under a double-click: the one holding the target, or else (a gap between blocks, loose text)
  // the last one that starts above the pointer.
  function sectionAt(e) {
    var n = e.target;
    while (n && n !== article && !n.sgSection) n = n.parentNode;
    if (n && n.sgSection) return n.sgSection;
    var hit = sections[0];
    sections.forEach(function (p) { if (p.nodes[0].getBoundingClientRect().top <= e.clientY) hit = p; });
    return hit;
  }

  // The admin may double-click at any time, pencils shown or not.
  main.addEventListener('dblclick', function (e) {
    if (!on && !admin) return;
    var post = main.querySelector('.post:not(.stream)[data-src]');
    if (!post || !post.contains(e.target) || e.target.closest('.sg-editor, .sg-bar, .sg-quiet, .sg-sent, a, button, input, textarea, summary')) return;
    if (!on && !enter()) return;
    var p = sectionAt(e);
    if (p) { var s = getSelection(); if (s) s.removeAllRanges(); open(p); }
  });

  function open(p) {
    if (p.editor) { p.editor.querySelector('textarea').focus(); return; }
    if (p.start === undefined) {
      var node = p.nodes[0];
      if (p.opening) return;
      p.opening = true;
      if (p.pen) p.pen.textContent = '…';
      loaded.then(function () {
        p.opening = false;
        if (p.pen) p.pen.textContent = '✎';
        var q = node.sgSection;
        if (on && q && q.start !== undefined) open(q);
      }, function () {});
      return;
    }
    var base = trimEnd(file.slice(p.start, p.end));
    var box = el('form', { 'class': 'sg-editor', novalidate: '' });
    var text = el('textarea', { name: 'body', rows: String(Math.min(24, Math.max(4, base.split('\n').length + 1))), spellcheck: 'true', 'aria-label': 'New text, in markdown' });
    text.value = base;
    var line = el('p', { 'class': 'sg-line' });
    var why = el('input', { name: 'summary', maxlength: '300', placeholder: 'What changed, and why (optional)' });
    var who = el('input', { name: 'author', maxlength: '60', autocomplete: 'name', placeholder: 'Your name' });
    var nym = admin ? null : window.tlnNym;
    if (nym) nym.field(who);
    var hp = el('label', { 'class': 'hp', 'aria-hidden': 'true' }, 'Leave this empty ');
    var website = el('input', { name: 'website', tabindex: '-1', autocomplete: 'off' });
    hp.appendChild(website);
    line.appendChild(why); line.appendChild(who);
    var puzzle = el('div', { 'class': 'puzzle' });
    puzzle.innerHTML = tln.puzzleHtml;
    var actions = el('p', { 'class': 'sg-actions' });
    var send = el('button', { type: 'submit', disabled: '' }, 'Send for review');
    var cancel = el('button', { type: 'button' }, 'Cancel');
    var result = el('span', { 'class': 'result', role: 'status' });
    actions.appendChild(send); actions.appendChild(document.createTextNode(' ')); actions.appendChild(cancel); actions.appendChild(document.createTextNode(' ')); actions.appendChild(result);
    [text, line, hp, puzzle, actions].forEach(function (n) { box.appendChild(n); });

    p.nodes[0].parentNode.insertBefore(box, p.nodes[0]);
    p.nodes.forEach(function (n) { n.classList.add('sg-hidden'); });
    if (p.pen) p.pen.classList.add('sg-hidden');
    p.editor = box;
    text.focus();

    if (admin) { puzzle.hidden = true; who.value = admin.name || admin.login || who.value; send.disabled = false; send.textContent = trowel() ? 'Save' : 'Queue edit'; }
    if (trowel()) who.hidden = true;
    var pz = admin ? { pass: function () { return null; }, fresh: function () {} } : tln.attachPuzzle(puzzle, {
      passed: function () { send.disabled = false; result.textContent = ''; },
      reset: function () { send.disabled = true; },
      say: function (t) { result.textContent = t; },
    });
    if (!admin) tln.ready().then(function (first) { if (first) pz.show(first); else pz.fresh(); }, function () { result.textContent = 'Suggestions cannot be sent just now.'; });

    function close() {
      box.remove(); p.editor = null;
      p.nodes.forEach(function (n) { n.classList.remove('sg-hidden'); });
      if (p.pen) p.pen.classList.remove('sg-hidden');
    }
    cancel.addEventListener('click', close);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    box.addEventListener('submit', function (e) {
      e.preventDefault();
      var typed = who.value.trim(), author = nym ? nym.sign(typed) : typed, next = trimEnd(text.value.replace(/\r\n/g, '\n'));
      if (!author) { result.textContent = 'A name is needed.'; who.focus(); return; }
      if (next === base) { result.textContent = 'Nothing has changed yet.'; return; }
      send.disabled = true; result.textContent = trowel() ? 'Saving…' : 'Sending…';
      sendSuggestion({
        post: article.dataset.id, page: location.pathname, source: article.dataset.source, section: p.index, heading: p.heading,
        base: base, body: next, summary: why.value.trim(), author: author, website: website.value, pass: pz.pass(),
        title: (document.querySelector('#main .head h1') || {}).textContent,
      }).then(function (made) {
        close();
        var saved = !!trowel();
        if (saved) {
          // The file now holds the new text: shift this section's end, and every later section, so the next edit starts from it.
          var old = file.slice(p.start, p.end), seg = next + old.slice(trimEnd(old).length), delta = seg.length - old.length;
          file = file.slice(0, p.start) + seg + file.slice(p.end);
          p.end += delta;
          sections.forEach(function (q) { if (q !== p && q.start >= p.start + old.length) { q.start += delta; q.end += delta; } });
          p.nodes.forEach(function (n) { n.classList.add('sg-was'); });
        }
        var note = el('div', { 'class': 'sg-sent' }, saved ? 'Saved as a commit. The page shows the new text after the next build, usually within two minutes; until then the old text stays here, dimmed.'
          : admin ? 'Queued: apply it from the Trowel desk with the rest.' : 'Thank you: your suggestion for this section is held for review, and will go in once someone has read it.');
        if (saved && made && made.html_url) { note.appendChild(document.createTextNode(' ')); note.appendChild(el('a', { href: made.html_url, target: '_blank', rel: 'noopener' }, 'The commit')); }
        p.nodes[0].parentNode.insertBefore(note, p.nodes[p.nodes.length - 1].nextSibling);
        if (nym) nym.did(typed, note);
      }, function (err) {
        result.textContent = 'Not sent: ' + err.message + '.';
        pz.fresh();
      });
    });
  }

  tln.suggest = enter;
  if (/[?&]suggest\b/.test(location.search) || (admin && (GATE || trowel()))) enter();
})();
