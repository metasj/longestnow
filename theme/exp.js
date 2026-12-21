// The Sensorium's pages (/exp/, /exp/color/, /exp/sound/): buttons that set a reader's own settings
// through window.Sensorium, the two serendipity doors, and the Sound board.
(function () {
  'use strict';
  var S = window.Sensorium; if (!S) return;
  var ROOT = (document.currentScript && document.currentScript.src || '').replace(/assets\/[^/]*$/, '') || '/';
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var say = function (html) { var o = $('#sx-out'); if (o) o.innerHTML = html; };
  var cuesOn = function () { try { return localStorage.getItem('tln-cues') !== 'off'; } catch (e) { return true; } };

  function mark() {
    var s = S.get();
    $$('[data-sx-set]').forEach(function (b) {
      var key = b.dataset.sxSet, v = b.dataset.sxValue, now = key === 'cues' ? (cuesOn() ? 'on' : 'off') : (s[key] || '');
      var dflt = { measure: 'normal', leading: 'normal', font: 'Source Serif', webmcp: 'on' }[key];
      b.setAttribute('aria-pressed', String(now === v || (!now && v === (dflt || ''))));
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sx-set], [data-sx-act], [data-feedback-open], [data-sx-sample]');
    if (!b) return;
    if (b.dataset.feedbackOpen !== undefined) { var f = document.getElementById('feedback-open'); if (f) { e.preventDefault(); f.click(); } return; }
    e.preventDefault();
    if (b.hasAttribute('data-sx-sample')) { var r = document.createRange(); r.selectNodeContents(b.parentNode); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); return; }
    if (b.dataset.sxSet === 'cues') { try { localStorage.setItem('tln-cues', b.dataset.sxValue); } catch (x) {} if (b.dataset.sxValue === 'on') S.cue('chime'); mark(); return; }
    if (b.dataset.sxSet) { S.set(b.dataset.sxSet, b.dataset.sxValue); mark(); return; }
    var act = b.dataset.sxAct;
    if (act === 'reset') { try { localStorage.removeItem('tln-sense'); } catch (x) {} S.apply(); S.cue('rumble'); mark(); say('Everything is as the site has it.'); return; }
    entries().then(function (list) {
      if (act === 'wander') {
        var pool = list.filter(function (x) { return x.k === 'post' || x.k === 'note'; });
        var pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick) { S.cue('sparkle'); say('A door: <a href="' + ROOT + pick.u + '">' + esc(pick.t) + '</a>' + (pick.d ? ' <span class="quiet">(' + pick.d.slice(0, 4) + ')</span>' : '') + ' <a href="#" data-sx-act="wander" title="Another">\u21bb</a>'); }
      } else if (act === 'onthisday') {
        var d = new Date(), md = '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        var hits = list.filter(function (x) { return x.d && x.d.slice(4) === md; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
        say(hits.length ? 'On this day: ' + hits.map(function (x) { return '<a href="' + ROOT + x.u + '">' + esc(x.t) + '</a> <span class="quiet">' + x.d.slice(0, 4) + '</span>'; }).join(' \u00b7 ')
          : 'Nothing was posted on this day in other years. <a href="#" data-sx-act="wander">Wander</a> instead?');
      }
    }).catch(function () { say('The catalogue could not be read just now.'); });
  });

  var catalogue = null;
  function entries() { return catalogue || (catalogue = fetch(ROOT + 'search-index.json').then(function (r) { return r.json(); }).then(function (j) { return j.entries || []; })); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  mark();
  document.addEventListener('sensorium', mark);

  // ---- the Sound board ----
  var board = $('#sound-board'); if (!board) return;
  S.sound().then(function (Sound) {
    var st = Sound.state, was = st.playing;
    st.playing = false;   // a browser will not start sound unbidden: wait for a touch
    if (was) { var resume = function () { removeEventListener('pointerdown', resume, true); if (!st.playing) { Sound.start(); sync(); } }; addEventListener('pointerdown', resume, true); }
    var h = location.hash.match(/mix=([^&]+)/); if (h) Sound.decode(decodeURIComponent(h[1]));
    var bandName = function (f) { return f >= 1000 ? f / 1000 + 'k' : String(f); };
    board.innerHTML = '<div class="sx-transport"><button type="button" class="sx-play" aria-pressed="false">Play</button>'
      + '<label title="The whole mix">Volume <input type="range" min="0" max="1" step="0.01" data-master></label>'
      + '<button type="button" class="sx-btn" data-drift aria-pressed="false" title="Let the levels wander slowly about where you set them">Drift</button>'
      + '<label title="Fade out after a while">Sleep <select data-sleep><option value="0">never</option><option>15</option><option>30</option><option>60</option><option>90</option></select></label>'
      + '<button type="button" class="sx-btn" data-carry aria-pressed="false" title="Keep the sound going as you move from page to page; it resumes at your first touch on each">Carry</button>'
      + '<button type="button" class="sx-btn" data-share title="Copy an address that plays this mix">Share</button>'
      + '<button type="button" class="sx-btn" data-pop title="Open the board in a small window of its own, so the sound plays on while you read">Pop out</button></div>'
      + '<div class="sx-scenes">' + Sound.SCENES.map(function (s) { return '<button type="button" class="sx-btn" data-scene="' + esc(s.name) + '" title="' + esc(s.note) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>'
      + '<div class="sx-layers">' + Sound.LAYERS.map(function (l) { return '<label class="sx-layer" title="' + esc(l.note) + '"><span>' + esc(l.name) + '</span><input type="range" min="0" max="1" step="0.01" data-layer="' + l.key + '"></label>'; }).join('') + '</div>'
      + '<details class="sx-bed"' + (st.v.bed ? ' open' : '') + '><summary title="The ten octave bands of the Bed, 31 Hz to 16 kHz">The Bed, band by band</summary><div class="sx-bands">'
      + Sound.BANDS.map(function (f, i) { return '<label><input type="range" min="0" max="1" step="0.01" data-band="' + i + '">' + bandName(f) + '</label>'; }).join('') + '</div></details>'
      + '<canvas class="sx-scope" width="600" height="52" aria-hidden="true"></canvas><p class="sx-out" role="status"></p>';
    var out = $('.sx-out', board), play = $('.sx-play', board);
    var sync = function () {
      play.setAttribute('aria-pressed', String(!!st.playing)); play.textContent = st.playing ? 'Pause' : 'Play';
      $('[data-master]', board).value = st.master;
      $('[data-drift]', board).setAttribute('aria-pressed', String(!!st.drift));
      $('[data-carry]', board).setAttribute('aria-pressed', String(!!st.carry));
      $$('[data-layer]', board).forEach(function (r) { r.value = st.v[r.dataset.layer] || 0; r.parentNode.classList.toggle('on', r.value > 0); });
      $$('[data-band]', board).forEach(function (r) { r.value = st.bands[r.dataset.band]; });
      $$('[data-scene]', board).forEach(function (b) { b.setAttribute('aria-pressed', String(st.scene === b.dataset.scene)); });
    };
    sync();
    if (!Object.keys(st.v).some(function (k) { return st.v[k] > 0; })) { Sound.scene('Rainy study'); sync(); }
    if (/[?&]mini\b/.test(location.search)) document.documentElement.classList.add('sx-mini');
    play.addEventListener('click', function () { st.playing ? Sound.stop() : Sound.start(); sync(); });
    board.addEventListener('input', function (e) {
      var r = e.target;
      if (r.dataset.layer) { Sound.set(r.dataset.layer, r.value); st.scene = ''; if (!st.playing && r.value > 0) Sound.start(); r.parentNode.classList.toggle('on', r.value > 0); }
      else if (r.dataset.band) { Sound.setBand(+r.dataset.band, r.value); if (!st.v.bed) { Sound.set('bed', 0.4); sync(); } }
      else if (r.dataset.master !== undefined) Sound.setMaster(r.value);
      $$('[data-scene]', board).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    });
    board.addEventListener('change', function (e) {
      if (e.target.dataset.sleep !== undefined) { var m = +e.target.value; Sound.sleep(m); out.textContent = m ? 'It will fade away in ' + m + ' minutes.' : ''; }
    });
    board.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b === play) return;
      if (b.dataset.scene) { Sound.scene(b.dataset.scene); if (!st.playing) Sound.start(); out.textContent = b.title; }
      else if (b.hasAttribute('data-drift')) Sound.setDrift(!st.drift);
      else if (b.hasAttribute('data-carry')) { Sound.carry(!st.carry); out.textContent = st.carry ? 'The sound will follow you round the site.' : 'The sound stays on this page.'; }
      else if (b.hasAttribute('data-share')) {
        var url = location.origin + location.pathname + '#mix=' + Sound.encode();
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { out.textContent = 'Copied: ' + url; }, function () { out.textContent = url; });
        history.replaceState(null, '', '#mix=' + Sound.encode());
      } else if (b.hasAttribute('data-pop')) {
        Sound.stop(0.3); window.open(location.pathname + '?mini#mix=' + Sound.encode(), 'tln-sound', 'width=420,height=560');
      }
      sync();
    });
    // a quiet picture of the sound: the spectrum, in the logo's colour
    var cv = $('.sx-scope', board), g = cv.getContext('2d'), bins = null;
    (function draw() {
      requestAnimationFrame(draw);
      var an = Sound.analyser(); if (!an || !st.playing) return;
      bins = bins || new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(bins);
      var w = cv.width, ht = cv.height, n = 96; g.clearRect(0, 0, w, ht);
      g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ln-1') || '#888';
      for (var i = 0; i < n; i++) { var k = Math.floor(Math.pow(bins.length, i / n)), v = bins[k] / 255; g.globalAlpha = 0.25 + 0.5 * v; g.fillRect(i * w / n, ht - v * ht, w / n - 1, v * ht); }
    })();
  });
})();
