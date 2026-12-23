// Sensorium: the reader's own settings for how the site feels, kept in localStorage (tln-sense) and
// applied on every page. Each is an experiment from the workboard at /exp/; all are off until chosen.
//
//   palette   one of the named Palettes (theme/palettes.js), tinting links, selection, focus, counts,
//             quotation rules, footnote numbers and the logo itself. Dynamic ones repaint each minute.
//   light     Sunlight: a soft shadow under boxes and pictures, falling from where the sun is at your
//             hour (long and to the west in the morning, short at noon, long and east by evening).
//             Lamplight: a warm falloff at the edges of the page, as under a reading lamp.
//   font      the face of the text: Source Serif (the site's own), Literata, EB Garamond, Atkinson
//             Hyperlegible, or Plex Mono, as on a typewriter.
//   measure   the line's length: narrow, normal or wide.   leading: tight, normal or airy.
//   wrap      Pretty: lines balanced and long words hyphenated, where the browser can.
// The sound, if set to Carry (theme/sound.js), resumes here at the reader's first touch of the page.
(function () {
  'use strict';
  var root = document.documentElement;
  var me = document.currentScript && document.currentScript.src;
  var ASSETS = me ? me.replace(/[^/]*$/, '') : '/assets/';
  var KEY = 'tln-sense';
  var PALETTE_NAMES = ['Almanac', 'Sundial', 'Tide', 'Leaf', 'Inkwell', 'Rubric', 'Lichen', 'Tidepool', 'Ember', 'Plum'];   // as in palettes.js (tested)
  var FONTS = {
    'Source Serif': null,
    Literata: 'Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400',
    'EB Garamond': 'EB+Garamond:ital,wght@0,400;0,600;1,400',
    'Atkinson Hyperlegible': 'Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400',
    'Plex Mono': 'IBM+Plex+Mono:ital,wght@0,400;0,600;1,400',
  };
  var FAMILY = { Literata: "'Literata', Georgia, serif", 'EB Garamond': "'EB Garamond', Garamond, Georgia, serif", 'Atkinson Hyperlegible': "'Atkinson Hyperlegible', system-ui, sans-serif", 'Plex Mono': "'IBM Plex Mono', ui-monospace, monospace" };
  var MEASURE = { narrow: '28rem', wide: '36rem' };

  function get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var dark = function () { return root.dataset.theme === 'dark' || (root.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); };

  var painted = [];
  function cached() { try { var c = JSON.parse(localStorage.getItem('tln-paint') || '{}'); var k = Object.keys(c)[0]; return k ? c[k] : {}; } catch (e) { return {}; } }
  // Palettes load only for a reader who has chosen one; the head's bootstrap paints the last colours
  // from tln-paint before the first frame, and this repaints them fresh once palettes.js arrives.
  var palettesLoading = null;
  function palettes() {
    if (window.Palettes) return Promise.resolve(window.Palettes);
    return palettesLoading || (palettesLoading = new Promise(function (ok, no) {
      var sc = document.createElement('script'); sc.src = ASSETS + 'palettes.js';
      sc.onload = function () { ok(window.Palettes); }; sc.onerror = no; document.head.appendChild(sc);
    }));
  }
  function paintPalette(name) {
    if (name && !window.Palettes) { palettes().then(function () { if (get().palette === name) paintPalette(name); }).catch(function () {}); return null; }
    painted.concat(name ? [] : Object.keys(cached())).forEach(function (k) { root.style.removeProperty(k); }); painted = [];
    if (!name) { delete root.dataset.palette; try { localStorage.removeItem('tln-paint'); } catch (e) {} return null; }
    var reading;
    try { reading = Palettes.read(name); } catch (e) { delete root.dataset.palette; return null; }
    var set = reading[dark() ? 'dark' : 'light'];
    Object.keys(set).forEach(function (k) { root.style.setProperty(k, set[k]); painted.push(k); });
    var keep = {}; keep[name + '/l'] = reading.light; keep[name + '/d'] = reading.dark;
    try { localStorage.setItem('tln-paint', JSON.stringify(keep)); } catch (e) {}
    root.dataset.palette = reading.name.toLowerCase();
    document.querySelectorAll('.logo').forEach(function (a) { a.title = reading.name + ' palette: hues ' + reading.hues.join(', ') + '\u00b0'; });
    return reading;
  }

  function sun() {
    var d = new Date(), hour = d.getHours() + d.getMinutes() / 60, from = (hour - 12) / 6; // -1 at six in the morning, +1 at six at night
    var up = Math.abs(from) <= 1.15;
    root.style.setProperty('--sx-shadow-x', (up ? (from * 7).toFixed(1) : 0) + 'px');
    root.style.setProperty('--sx-shadow-y', (up ? (2 + 3 * Math.abs(from)).toFixed(1) : 3) + 'px');
    root.style.setProperty('--sx-shadow-blur', (up ? 6 + 8 * Math.abs(from) : 14).toFixed(1) + 'px');
    root.style.setProperty('--sx-shadow-a', up ? (0.16 - 0.06 * Math.abs(from)).toFixed(3) : '0.06');
  }

  function loadFont(name) {
    if (!FONTS[name] || document.getElementById('sx-font-' + name.replace(/\W/g, ''))) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'sx-font-' + name.replace(/\W/g, '');
    l.href = 'https://fonts.googleapis.com/css2?family=' + FONTS[name] + '&display=swap'; document.head.appendChild(l);
  }

  function apply() {
    var s = get();
    paintPalette(s.palette);
    ['light', 'leading', 'wrap', 'riddles'].forEach(function (k) { if (s[k]) root.dataset['sx' + k[0].toUpperCase() + k.slice(1)] = s[k]; else delete root.dataset['sx' + k[0].toUpperCase() + k.slice(1)]; });
    if (s.light === 'sun') sun();
    if (s.font && FAMILY[s.font]) { loadFont(s.font); root.style.setProperty('--serif', FAMILY[s.font]); } else root.style.removeProperty('--serif');
    if (MEASURE[s.measure]) root.style.setProperty('--w-text', MEASURE[s.measure]); else root.style.removeProperty('--w-text');
    if (s.context === 'show') root.dataset.sxContext = 'show'; else delete root.dataset.sxContext;
    if (typeof longAlt === 'function') { longAlt(); riddles(); sayContext(); }
    if (s.webmcp === 'off' && webmcp.on) { webmcp.on.abort(); webmcp.on = null; } else if (typeof webmcp === 'function') webmcp();
    return s;
  }

  var soundLoading = null;
  function sound() {
    if (window.Sound) return Promise.resolve(window.Sound);
    return soundLoading || (soundLoading = new Promise(function (ok, no) {
      var sc = document.createElement('script'); sc.src = ASSETS + 'sound.js';
      sc.onload = function () { ok(window.Sound); }; sc.onerror = no; document.head.appendChild(sc);
    }));
  }
  function cue(kind) { sound().then(function (S) { S && S.cue(kind); }).catch(function () {}); }

  // One setting changed: keep it, apply it, and give the faintest acknowledgement.
  function set(key, value, kind) {
    var s = get();
    if (value === '' || value == null) delete s[key]; else s[key] = value;
    save(s); apply(); cue(kind || (key === 'palette' ? 'sparkle' : key === 'light' ? 'chime' : 'sparkle'));
    document.dispatchEvent(new CustomEvent('sensorium', { detail: s }));
    return s;
  }

  // Carry: the mix keeps playing from page to page, picking up at the first touch.
  function carry() {
    var kept; try { kept = JSON.parse(localStorage.getItem('tln-sound') || '{}'); } catch (e) { kept = {}; }
    if (!kept.carry || !kept.playing || document.getElementById('sound-board')) return;
    var chip = document.createElement('button'); chip.type = 'button'; chip.className = 'sx-chip'; chip.textContent = '\u266a';
    chip.title = 'The sound is carried from page to page: it resumes at your first touch. Click to stop it.';
    document.body.appendChild(chip);
    var go = function () {
      removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true);
      sound().then(function (S) { if (S.state.playing) S.start(); chip.classList.add('on'); });
    };
    addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
    chip.addEventListener('click', function (e) { e.stopPropagation(); sound().then(function (S) { S.stop(); chip.remove(); }); });
  }

  // ---- Settings by address: ?sense=palette:tide,light:lamp (an empty value clears one) ----
  var KEYS = ['palette', 'light', 'font', 'measure', 'leading', 'wrap', 'context', 'twins', 'alt', 'riddles', 'webmcp'];
  (function byAddress() {
    var q = new URLSearchParams(location.search), sense = q.get('sense');
    if (sense == null) return;
    var s = get();
    sense.split(',').forEach(function (pair) {
      var i = pair.indexOf(':'), k = (i < 0 ? pair : pair.slice(0, i)).trim().toLowerCase(), v = i < 0 ? '' : pair.slice(i + 1).trim();
      if (KEYS.indexOf(k) < 0) return;
      if (k === 'palette' && v) { var hit = PALETTE_NAMES.filter(function (n) { return n.toLowerCase() === v.toLowerCase(); })[0]; v = hit || ''; }
      if (k === 'font' && v) { var f = Object.keys(FONTS).filter(function (n) { return n.toLowerCase() === v.toLowerCase(); })[0]; v = f || ''; }
      if (v) s[k] = v; else delete s[k];
    });
    save(s); q.delete('sense');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  })();

  // ---- The context line's last part: how the page is set for this reader, in words ----
  function describe() {
    var s = get(), out = [];
    out.push(s.palette ? s.palette + ' palette' : 'the site\u2019s own colours');
    if (s.light) out.push(s.light === 'sun' ? 'sunlight on' : 'lamplight on');
    if (s.riddles === 'on') out.push('colophon riddles on');
    if (s.font) out.push(s.font + ' type');
    if (s.measure) out.push(s.measure + ' lines');
    if (s.leading) out.push(s.leading + ' leading');
    if (s.twins === 'on') out.push('links open markdown twins');
    if (s.alt === 'long') out.push('long descriptions shown');
    var snd; try { snd = JSON.parse(localStorage.getItem('tln-sound') || '{}'); } catch (e) { snd = {}; }
    if (snd.playing) out.push('sound ' + (snd.scene ? '\u2018' + snd.scene + '\u2019' : 'a mix') + ' at ' + Math.round((snd.master || 0) * 100) + '%' + (snd.carry ? ', carried' : ''));
    else out.push('sound off');
    if (document.documentElement.classList.contains('trowel-on') || document.querySelector('.trowel-editing')) out.push('edit mode');
    return 'Set for you: ' + out.join(', ') + '.';
  }
  // The settings are not printed: the word Settings carries them as hovertext (see .hovertext in sensorium.css).
  function sayContext() {
    var n = document.querySelector('#sx-context .sx-now'); if (!n) return;
    var list = describe().replace(/^Set for you: /, '').replace(/\.$/, '');
    var h = n.querySelector('.hovertext');
    if (!h) { h = document.createElement('span'); h.className = 'hovertext'; h.tabIndex = 0; h.textContent = 'Settings'; n.textContent = ''; n.appendChild(h); }
    h.setAttribute('data-hover', list); h.setAttribute('aria-label', 'Settings: ' + list);
  }

  // ---- Random: the sidebar's die opens a post or note at random, from the site's catalogue ----
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-random]'); if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); cue('sparkle');
    fetch(SITE + 'search-index.json').then(function (r) { return r.json(); }).then(function (j) {
      var pool = j.entries.filter(function (x) { return x.k === 'post' || x.k === 'note'; }), x = pool[Math.floor(Math.random() * pool.length)];
      location.href = SITE + x.u + (get().twins === 'on' ? 'index.md' : '');
    }).catch(function () { location.href = a.href; });
  });

  // ---- Markdown first: links to posts and notes open their twins ----
  document.addEventListener('click', function (e) {
    if (get().twins !== 'on' || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !/\/(e|w)\/[^/]+\/$/.test(u.pathname)) return;
    if (u.pathname === location.pathname) return;   // a jump within this page (a \u00b6, a footnote, a riddle's clue) stays here
    e.preventDefault(); location.href = u.pathname + 'index.md' + u.hash;
  });

  // ---- Long descriptions: each picture's full description beneath it ----
  function longAlt() {
    var on = get().alt === 'long';
    document.querySelectorAll('.sx-alt').forEach(function (n) { if (!on) n.remove(); });
    if (!on) return;
    document.querySelectorAll('main img').forEach(function (img) {
      var text = img.getAttribute('data-describe') || img.alt || img.title;
      if (!text || (img.nextElementSibling && img.nextElementSibling.classList.contains('sx-alt'))) return;
      var d = document.createElement('span'); d.className = 'sx-alt'; d.textContent = text; img.insertAdjacentElement('afterend', d);
    });
  }

  // ---- Colophon riddles: a word hidden in one paragraph, its answer sealed as a hash (lib/sensorium.js) ----
  function riddles() {
    var on = get().riddles === 'on', art = document.querySelector('article.post[data-riddle]'), box = document.querySelector('.sx-riddle');
    if (!on || !art) { if (box) box.remove(); return; }
    if (box || !window.crypto || !crypto.subtle) return;
    var r; try { r = JSON.parse(art.dataset.riddle); } catch (e) { return; }
    var solved = (localStorage.getItem('tln-riddles') || '').split(',').indexOf(art.dataset.id) >= 0;
    box = document.createElement('p'); box.className = 'sx-riddle' + (solved ? ' solved' : '');
    box.innerHTML = '<b>Colophon riddle.</b> Somewhere in <a href="#p' + r.p + '">\u00b6' + r.p + '</a> is a word of ' + r.n + ' letters found nowhere else on this page. It begins with \u2018' + r.a + '\u2019 and ends with \u2018' + r.z + '\u2019. <input aria-label="Your answer, then Enter" autocomplete="off" spellcheck="false"><span class="mark" aria-hidden="true">\u2713</span>';
    art.appendChild(box);
    var input = box.querySelector('input');
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var guess = art.dataset.id + ':' + input.value.trim().toLowerCase();
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(guess)).then(function (buf) {
        var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 16);
        var right = hex === r.h;
        box.classList.toggle('solved', right); box.classList.toggle('wrong', !right);
        if (right) { cue('sparkle'); try { localStorage.setItem('tln-riddles', ((localStorage.getItem('tln-riddles') || '') + ',' + art.dataset.id).replace(/^,/, '')); } catch (x) {} }
      });
    });
  }

  // ---- Pilcrows: a \u00b6 beside the paragraph under the pointer, linking to its own address ----
  var pil = null;
  document.addEventListener('mouseover', function (e) {
    var para = e.target.closest && e.target.closest('article.post p[id^="p"]'); if (!para || (pil && pil.parentNode === para)) return;
    if (!pil) {
      pil = document.createElement('span'); pil.className = 'sx-pils';
      pil.innerHTML = '<a class="sx-pil" title="This paragraph\u2019s own address: click to keep it in the address bar, to cite or come back to">\u00b6</a>'
        + '<button type="button" class="sx-copy" title="Copy passage: its link, a few exact words (or what you have selected here) and the date it last changed, to give another reader">copy</button>';
      pil.querySelector('.sx-copy').addEventListener('click', function (ev) { ev.preventDefault(); copyPassage(pil.parentNode, ev.currentTarget); });
    }
    pil.querySelector('.sx-pil').href = '#' + para.id; para.appendChild(pil);
  });

  // ---- Copy passage: link, exact words and last change, ready to hand to another reader ----
  function copyPassage(para, button) {
    if (!para) return;
    var sel = getSelection && String(getSelection()).trim(), own = para.cloneNode(true);
    own.querySelectorAll('.sx-pils, sup.footnote-ref').forEach(function (n) { n.remove(); });
    var words = (sel && para.contains(getSelection().anchorNode) ? sel : own.textContent).replace(/\s+/g, ' ').trim().split(' ');
    var quote = words.slice(0, sel ? 40 : 14).join(' ') + (words.length > (sel ? 40 : 14) ? '\u2026' : '');
    var changed = (document.querySelector('meta[name="last-modified"]') || {}).content;
    var title = (document.querySelector('.head h1') || {}).textContent || document.title;
    var text = '\u201c' + quote + '\u201d \u2014 ' + title.trim() + ', ' + location.origin + location.pathname + '#' + para.id + (changed ? ' (last changed ' + changed + ')' : '');
    var done = function () { button.textContent = 'copied'; cue('chime'); setTimeout(function () { button.textContent = 'copy'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { prompt('Copy this passage:', text); });
  }

  // ---- WebMCP: tools a browsing agent can call directly (document.modelContext) ----
  function webmcp() {
    var mc = document.modelContext || (navigator && navigator.modelContext);
    if (!mc || !mc.registerTool || get().webmcp === 'off' || webmcp.on) return;
    webmcp.on = new AbortController();
    var opts = { signal: webmcp.on.signal };
    var reg = function (tool) { try { var r = mc.registerTool(tool, opts); if (r && r.catch) r.catch(function () {}); } catch (e) {} };
    reg({ name: 'read_page_context', description: 'Where this page sits on The Longest Now, when it changed, how it is set for the reader, its sections and its markdown twin.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true },
      execute: async function () { var c = document.getElementById('sx-context'); var toc = Array.prototype.map.call(document.querySelectorAll('.toc a, .toc-top a'), function (a) { return a.textContent; }); var tw = document.querySelector('link[rel="alternate"][type="text/markdown"]');
        return JSON.stringify({ context: c ? c.textContent.trim() : '', title: document.title, sections: toc.filter(function (t, i) { return toc.indexOf(t) === i; }), markdown: tw ? new URL(tw.getAttribute('href'), location.href).href : null, preferences: get() }); } });
    reg({ name: 'list_preferences', description: 'The reader settings this site offers, with their values, as documented at /exp/prefs/.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true },
      execute: async function () { return JSON.stringify({ current: get(), keys: KEYS, palettes: PALETTE_NAMES, fonts: Object.keys(FONTS) }); } });
    reg({ name: 'set_preference', description: 'Set one reader setting (palette, light, font, measure, leading, wrap, context, twins, alt, webmcp). An empty value restores the site default. Kept only in this browser.',
      inputSchema: { type: 'object', properties: { key: { type: 'string', enum: KEYS }, value: { type: 'string' } }, required: ['key'] },
      execute: async function (input) { if (KEYS.indexOf(input.key) < 0) return 'Unknown key.'; set(input.key, input.value || ''); return describe(); } });
    reg({ name: 'wander', description: 'The address of a post or note of this site chosen at random.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true },
      execute: async function () { var r = await fetch(SITE + 'search-index.json'); var j = await r.json(); var pool = j.entries.filter(function (x) { return x.k === 'post' || x.k === 'note'; }); var x = pool[Math.floor(Math.random() * pool.length)]; return JSON.stringify({ title: x.t, url: SITE + x.u, markdown: SITE + x.u + 'index.md', date: x.d || null }); } });
    reg({ name: 'play_sound', description: 'Play the site\u2019s background sound: a scene (Rainy study, Night garden, Seashore, Hearth, Long Now, Deep focus) or a mix like rain60,clock18. Browsers allow it only after the page has been touched.',
      inputSchema: { type: 'object', properties: { scene: { type: 'string' }, mix: { type: 'string' } } },
      execute: async function (input) { var S = await sound(); if (input.mix) S.decode(input.mix); else S.scene(input.scene || 'Rainy study'); S.start(); sayContext(); return S.state.playing ? 'Playing.' : 'Not started.'; } });
    reg({ name: 'stop_sound', description: 'Fade out the site\u2019s background sound.', inputSchema: { type: 'object', properties: {} },
      execute: async function () { var S = await sound(); S.stop(); sayContext(); return 'Stopped.'; } });
  }
  var SITE = ASSETS.replace(/assets\/$/, '');

  window.Sensorium = { get: get, set: set, apply: apply, cue: cue, sound: sound, describe: describe, FONTS: Object.keys(FONTS), KEYS: KEYS };
  apply();
  new MutationObserver(function () { paintPalette(get().palette); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  setInterval(function () { var s = get(); if (s.palette) paintPalette(s.palette); if (s.light === 'sun') sun(); }, 60000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', carry); else carry();
  if (window.Sound && Sound.on) Sound.on(sayContext);
  addEventListener('storage', sayContext);
})();
