// The Tally: visits to the site and the countries they came from, shown in The site box where a page has one
// (every .tally element). Every page counts, whether or not it shows the Tally.
// It counts once per page view, with no cookie. A browsing session's first page also counts as a visit;
// sessionStorage remembers that for this tab only, and it is gone when the tab closes.
// A reader who asks not to be tracked (Global Privacy Control or Do Not Track) sees the Tally but is not counted.
(function () {
  'use strict';
  var root = document.documentElement;
  var boxes = document.querySelectorAll('.tally');
  if (!window.fetch) return;

  var SITE = new URL('../', document.currentScript.src);
  var endpoint = root.dataset.tally
    ? new URL(root.dataset.tally)
    : new URL('api/tally', new URL(root.dataset.service || '.', SITE));

  var session = {
    get: function () { try { return sessionStorage.getItem('tln-tally'); } catch (e) { return '1'; } },
    set: function () { try { sessionStorage.setItem('tln-tally', '1'); } catch (e) {} }
  };
  var quiet = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  var here = location.pathname;
  var path = here.indexOf(SITE.pathname) === 0 ? '/' + here.slice(SITE.pathname.length) : here;
  var visit = !quiet && !session.get();

  var number = function (n) { return Number(n).toLocaleString('en-US'); };
  var names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  var nameOf = function (code) {
    if (code === 'XX') return 'Somewhere unknown';
    try { return (names && names.of(code)) || code; } catch (e) { return code; }
  };
  // Two regional-indicator letters make a flag wherever the reader's fonts have one.
  var flagOf = function (code) {
    if (code === 'XX') return '\u{1F310}';
    return String.fromCodePoint(0x1F1E6 + code.charCodeAt(0) - 65, 0x1F1E6 + code.charCodeAt(1) - 65);
  };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var name in attrs || {}) node.setAttribute(name, attrs[name]);
    if (text != null) node.textContent = text;
    return node;
  }

  function fill(box, t) {
    var known = t.countries.filter(function (c) { return c[0] !== 'XX'; }).length;
    box.textContent = '';
    // The fine print lives in the hover, not on the page.
    box.title = number(t.views) + ' page views in all' + (t.page ? ', ' + number(t.page) + ' of this page' : '')
      + '. Counted without cookies; no addresses are kept.';
    box.appendChild(el('p', { 'class': 'tally-total' },
      number(t.visits) + ' visit' + (t.visits === 1 ? '' : 's') + ' from ' + number(known) + ' countr' + (known === 1 ? 'y' : 'ies')));
    var flags = el('p', { 'class': 'tally-flags' });
    t.countries.slice(0, 8).forEach(function (c) {
      var span = el('span', { title: nameOf(c[0]) + ': ' + number(c[1]) }, flagOf(c[0]) + '\u00a0' + number(c[1]));
      flags.appendChild(span);
      flags.appendChild(document.createTextNode(' '));
    });
    if (t.countries.length > 8) flags.appendChild(el('span', { 'class': 'tally-more' }, 'and ' + (t.countries.length - 8) + ' more'));
    box.appendChild(flags);
    box.hidden = false;
  }

  function show(t) {
    if (!t || !t.views) return;
    for (var i = 0; i < boxes.length; i++) fill(boxes[i], t);
  }

  fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },  // a plain body needs no preflight across origins
    body: JSON.stringify({ path: path, visit: visit, count: !quiet }),
    credentials: 'omit',
    keepalive: true
  }).then(function (res) { return res.ok ? res.json() : null; })
    .then(function (t) { if (visit) session.set(); show(t); }, function () {});
})();
