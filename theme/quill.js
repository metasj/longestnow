// The Quill: the admin edits any text on the site where it stands, and the edit waits in the Gate queue.
//
// Signed in to the Trowel, the admin double-clicks a paragraph, heading, list item or table cell on a page
// that has no markdown of its own to edit (a project's page, the Bongard Atlas, a restored old site), types
// the change in place, and queues it (Ctrl-Enter). Nothing is committed then: the edit joins the Gate queue
// beside readers' comments and Suggestions, so a day's changes can be read together and applied in one
// commit, which keeps Recent changes and the history quiet. On Apply the Trowel looks for the old text in
// the files of the page's project folder and puts the new text in its place, where it is found exactly once.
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
  var gateUrl = document.documentElement.dataset.gate || (script && script.dataset.gate);
  if (!key || !key.token || !gateUrl) return;

  var SITE = new URL('../', script.src);
  var GATE = new URL(gateUrl, SITE);
  var rel = decodeURIComponent(location.pathname).slice(SITE.pathname.length);
  var m = rel.match(/^o\/([\w.-]+)\//);
  var scope = (script && script.dataset.scope) || (m ? 'content/projects/' + m[1] + '/' : '');
  if (!scope) return;   // only project pages for now: elsewhere the text comes from the engine itself

  var BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dd, dt, figcaption, blockquote, .lead';
  var main = document.getElementById('main') || document.body;
  var queued = 0, editing = null;

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) n.setAttribute(a, attrs[a]);
    if (text != null) n.textContent = text;
    return n;
  }

  // The pill in the corner: how many edits wait, and the way to review them.
  var pill = el('div', { id: 'quill-pill', 'class': 'quill-pill', title: 'Double-click any text on this page to edit it. Edits wait in the Gate queue on the Trowel desk until you apply them, all in one commit.' });
  var count = el('a', { href: new URL('trowel/#queue', SITE).href }, '');
  pill.appendChild(document.createTextNode('\u270e Quill '));
  pill.appendChild(count);
  function show() { count.textContent = queued ? queued + ' queued \u00b7 review' : 'review queue'; }
  show();
  var style = el('style', {}, [
    '.quill-pill{position:fixed;right:10px;bottom:10px;z-index:99;font:12px/1.4 system-ui,sans-serif;background:#fff;color:#222;border:1px solid #888;border-radius:12px;padding:2px 10px;opacity:.85}',
    '.quill-pill a{color:inherit}',
    '.quill-on{outline:1px dashed #888;outline-offset:3px;min-height:1em}',
    '.quill-bar{display:flex;gap:6px;align-items:center;margin:4px 0;font:12px/1.4 system-ui,sans-serif}',
    '.quill-bar input{flex:1;min-width:8em;font:inherit;padding:1px 4px}',
    '.quill-bar button{font:inherit;padding:0 8px}',
    '.quill-queued{text-decoration:underline dotted;text-underline-offset:3px}',
  ].join('\n'));
  document.head.appendChild(style);
  document.body.appendChild(pill);

  function target(node) {
    var n = node && node.nodeType === 1 ? node : node && node.parentElement;
    n = n && n.closest(BLOCKS);
    if (!n || !main.contains(n)) return null;
    if (n.closest('nav, form, script, style, svg, .tabs, #trowel-desk, .quill-bar, .quill-pill, article.post[data-src], .comments, #comments')) return null;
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
    var save = el('button', { type: 'button', title: 'Ctrl-Enter' }, 'Queue');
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
    function queue() {
      var after = tidy(n.innerHTML);
      if (after === tidy(before)) { close(false); return; }
      save.disabled = true; said.textContent = 'Queuing\u2026';
      var post = (document.querySelector('[data-id]') || {}).dataset;
      fetch(new URL('suggest', GATE), {
        method: 'POST',
        headers: { 'authorization': 'Bearer ' + key.token, 'content-type': 'application/json' },
        body: JSON.stringify({ post: post && /^\d+$/.test(post.id) ? post.id : '0', page: location.pathname + location.hash, source: scope, section: 0,
          heading: n.textContent.trim().slice(0, 60), base: tidy(before), body: after, summary: note.value.trim(), author: key.name || key.login || 'admin' }),
      }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw new Error(j.error || res.status); return j; }); })
        .then(function () {
          close(true);
          n.classList.add('quill-queued');
          n.title = 'Edit queued: it goes live once applied from the Trowel desk';
          queued++; show();
        }, function (err) { save.disabled = false; said.textContent = 'Not queued: ' + err.message; });
    }
    save.addEventListener('click', queue);
    cancel.addEventListener('click', function () { close(false); });
    function keys(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); queue(); }
      else if (e.key === 'Enter' && e.target === note) { e.preventDefault(); queue(); }
      e.stopPropagation();
    }
    n.addEventListener('keydown', keys);
    note.addEventListener('keydown', keys);
  }

  // How many of this admin's edits already wait, for the pill.
  fetch(new URL('queue', GATE), { headers: { authorization: 'Bearer ' + key.token }, cache: 'no-store' })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (q) { if (q && q.suggestions) { queued = q.suggestions.filter(function (x) { return x.source === scope; }).length; show(); } }, function () {});
})();
