// The Quill: the admin edits any text on the site where it stands, and each save is a commit.
//
// Signed in to the Trowel, the admin double-clicks a paragraph, heading, list item, table cell or other run of
// text on a page that has no markdown of its own to edit (a project's page, the Bongard Atlas, a restored old
// site), types the change in place, and saves it (Ctrl-Enter). The Trowel looks for the old text in the files
// of the page's project folder, puts the new text in its place where it is found exactly once, and commits.
//
// Essays and wiki pages are edited by section in their markdown instead (theme/suggest.js); the Quill stays
// out of their article. Without a Trowel key in this browser the Quill does nothing at all, so it is safe
// to load on standalone pages too (lib/projects.js adds it to their HTML). See docs/gate.md, "The Quill".
(function () {
  'use strict';
  var script = document.currentScript;
  var KEY = 'tln-trowel';
  var key = null;
  ['sessionStorage', 'localStorage'].forEach(function (kind) {
    try { if (!key && window[kind].getItem(KEY)) key = JSON.parse(window[kind].getItem(KEY)); } catch (e) {}
  });
  if (!key || !key.token) return;

  var SITE = new URL('../', script.src);
  var rel = decodeURIComponent(location.pathname).slice(SITE.pathname.length);
  var m = rel.match(/^o\/([\w.-]+)\//);
  var scope = (script && script.dataset.scope) || (m ? 'content/projects/' + m[1] + '/' : '');
  if (!scope) return;   // only project pages for now: elsewhere the text comes from the engine itself

  var BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dd, dt, figcaption, blockquote, .lead';
  var main = document.getElementById('main') || document.body;
  var editing = null;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) n.setAttribute(a, attrs[a]);
    if (text != null) n.textContent = text;
    return n;
  }

  // The pill in the corner: a standing reminder that the page can be edited, and the way to the desk.
  var pill = el('div', { id: 'quill-pill', 'class': 'quill-pill', title: 'Double-click any text on this page to edit it. Each save is a commit; the site shows it after the next build.' });
  pill.appendChild(el('a', { href: new URL('gatehouse/', SITE).href }, '\u270e double-click to edit'));
  var style = el('style', {}, [
    '.quill-pill{position:fixed;right:10px;bottom:10px;z-index:99;font:12px/1.4 system-ui,sans-serif;background:#fff;color:#222;border:1px solid #888;border-radius:12px;padding:2px 10px;opacity:.85}',
    '.quill-pill a{color:inherit}',
    '.quill-on{outline:1px dashed #888;outline-offset:3px;min-height:1em}',
    '.quill-bar{display:flex;gap:6px;align-items:center;margin:4px 0;font:12px/1.4 system-ui,sans-serif}',
    '.quill-bar input{flex:1;min-width:8em;font:inherit;padding:1px 4px}',
    '.quill-bar button{font:inherit;padding:0 8px}',
    '.quill-saved{text-decoration:underline dotted;text-underline-offset:3px}',
  ].join('\n'));
  document.head.appendChild(style);
  document.body.appendChild(pill);

  function target(node) {
    var n = node && node.nodeType === 1 ? node : node && node.parentElement;
    // A listed block, or else the nearest element that holds words of its own (a div or span on a hand-made page).
    var block = n && n.closest(BLOCKS);
    if (!block) while (n && n !== main && !Array.prototype.some.call(n.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); })) n = n.parentElement;
    n = block || n;
    if (!n || n === main || !main.contains(n)) return null;
    if (n.closest('a, button, input, textarea, select, label, canvas, nav, form, script, style, svg, .tabs, #trowel-desk, .quill-bar, .quill-pill, article.post[data-src], .comments, #comments')) return null;
    if (!n.textContent.trim()) return null;
    return n;
  }

  document.addEventListener('dblclick', function (e) {
    if (editing) return;
    var n = target(e.target);
    if (!n) return;
    e.preventDefault();
    var sel = getSelection(); if (sel) sel.removeAllRanges();
    open(n);
  });

  var tidy = function (html) { return html.replace(/(<br\s*\/?>|\s|&nbsp;)+$/g, '').replace(/^\s+/, ''); };

  function open(n) {
    var before = n.innerHTML;
    editing = n;
    n.contentEditable = 'true';
    n.classList.add('quill-on');
    var bar = el('div', { 'class': 'quill-bar' });
    var note = el('input', { placeholder: 'Why (optional)', maxlength: '300', 'aria-label': 'What changed, and why' });
    var save = el('button', { type: 'button', title: 'Ctrl-Enter' }, 'Save');
    var cancel = el('button', { type: 'button', title: 'Esc' }, 'Cancel');
    var said = el('span', { role: 'status' });
    [note, save, cancel, said].forEach(function (x) { bar.appendChild(x); });
    // A table cell or list item cannot hold the bar; it goes after the table or list instead.
    var after = n.closest('table, ul, ol') || n;
    after.parentNode.insertBefore(bar, after.nextSibling);
    n.focus();

    function close(keep) {
      n.contentEditable = 'false'; n.removeAttribute('contenteditable');
      n.classList.remove('quill-on');
      if (!keep) n.innerHTML = before;
      n.removeEventListener('keydown', keys);
      bar.remove(); editing = null;
    }
    // The Trowel is only fetched when something is saved: most visits to a project page edit nothing.
    function trowel() {
      if (window.tlnTrowel) return Promise.resolve(window.tlnTrowel);
      return ['pagekit.js', 'trowel.js'].reduce(function (before, name) {
        return before.then(function () {
          return new Promise(function (ok, no) {
            var sc = el('script', { src: new URL('assets/' + name, SITE).href });
            sc.onload = ok;
            sc.onerror = function () { sc.remove(); no(new Error('the editor could not be loaded')); };
            document.head.appendChild(sc);
          });
        });
      }, Promise.resolve()).then(function () { return window.tlnTrowel; });
    }
    function store() {
      var after = tidy(n.innerHTML);
      if (after === tidy(before)) { close(false); return; }
      if (save.disabled) return;
      save.disabled = true; said.textContent = 'Saving\u2026';
      var post = (document.querySelector('[data-id]') || {}).dataset;
      trowel().then(function (t) {
        return t.saveQuill({ post: post && /^\d+$/.test(post.id) ? post.id : '0', page: location.pathname + location.hash, source: scope,
          base: tidy(before), body: after, summary: note.value.trim(), author: key.name || key.login || 'admin' });
      }).then(function () {
          close(true);
          n.classList.add('quill-saved');
          n.title = 'Saved as a commit: the site shows it after the next build';
        }, function (err) { save.disabled = false; said.textContent = 'Not saved: ' + err.message; });
    }
    save.addEventListener('click', store);
    cancel.addEventListener('click', function () { close(false); });
    function keys(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); store(); }
      else if (e.key === 'Enter' && e.target === note) { e.preventDefault(); store(); }
      e.stopPropagation();
    }
    n.addEventListener('keydown', keys);
    note.addEventListener('keydown', keys);
  }
})();
