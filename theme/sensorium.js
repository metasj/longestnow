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
  function paintPalette(name) {
    painted.forEach(function (k) { root.style.removeProperty(k); }); painted = [];
    if (!name || !window.Palettes) { delete root.dataset.palette; return null; }
    var reading;
    try { reading = Palettes.read(name); } catch (e) { delete root.dataset.palette; return null; }
    var set = reading[dark() ? 'dark' : 'light'];
    Object.keys(set).forEach(function (k) { root.style.setProperty(k, set[k]); painted.push(k); });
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
    ['light', 'leading', 'wrap'].forEach(function (k) { if (s[k]) root.dataset['sx' + k[0].toUpperCase() + k.slice(1)] = s[k]; else delete root.dataset['sx' + k[0].toUpperCase() + k.slice(1)]; });
    if (s.light === 'sun') sun();
    if (s.font && FAMILY[s.font]) { loadFont(s.font); root.style.setProperty('--serif', FAMILY[s.font]); } else root.style.removeProperty('--serif');
    if (MEASURE[s.measure]) root.style.setProperty('--w-text', MEASURE[s.measure]); else root.style.removeProperty('--w-text');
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

  window.Sensorium = { get: get, set: set, apply: apply, cue: cue, sound: sound, FONTS: Object.keys(FONTS) };
  apply();
  new MutationObserver(function () { paintPalette(get().palette); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  setInterval(function () { var s = get(); if (s.palette) paintPalette(s.palette); if (s.light === 'sun') sun(); }, 60000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', carry); else carry();
})();
