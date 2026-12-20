// Sound: a background-sound generator for reading by. Every sound is made on the spot by the browser's
// Web Audio, from noise and a few oscillators; nothing is downloaded and nothing is recorded.
//
// After the generators of myNoise (Stéphane Pigeon, mynoise.net: ten bands of one sound, each with its
// own slider, and an Animate button that lets the sliders wander) and the layered mixer of Moodist
// (moodist.mvze.net, MIT licence: many sounds at once, fades, a sleep timer, mixes shared by address).
// None of their recordings are used: the textures here are synthesised, so they are ours to share.
//
// Names, so we can talk about the parts:
//   Layer      one sound in the mix (Rain, Wind, Surf, Brook, Hearth, Crickets, Birds, Thunder, Bowl,
//              Clock, Bed, Binaural), with its own level.
//   Bed        a bed of pink noise split into ten octave Bands, 31 Hz to 16 kHz, each with a slider:
//              the myNoise idea, a noise you can colour by hand.
//   Scene      a named mix: Rainy study, Night garden, Seashore, Hearth, Long Now, Deep focus.
//   Drift      the levels wander slowly about where you set them, so the mix never quite repeats.
//   Sleep      fade out after 15, 30, 60 or 90 minutes.
//   Carry      keep playing from page to page (it picks up again at your first touch on the next page,
//              since browsers will not start sound unbidden).
//   Cue        a faint sparkle, chime or rumble of thunder for a change of setting, quiet enough to miss.
// The mix is kept in localStorage (tln-sound) and can be shared as an address: /exp/sound/#mix=rain60,wind25
(function (root) {
  'use strict';
  if (typeof window === 'undefined') return;

  const BANDS = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  let ctx = null, out = null, master = null, cueBus = null, analyser = null, ticker = null, sleepTimer = null, driftTimer = null;
  const live = {};          // layers that have been built: key -> { gain, tick?, stop? }
  const noise = {};
  const state = { v: {}, bands: [0.5, 0.6, 0.7, 0.7, 0.65, 0.6, 0.5, 0.4, 0.3, 0.2], master: 0.7, drift: false, playing: false };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const listeners = [];

  function audio() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -18; squeeze.ratio.value = 3;
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
    master.connect(squeeze); squeeze.connect(analyser);
    cueBus = ctx.createGain(); cueBus.connect(analyser); analyser.connect(ctx.destination);
    out = ctx.createGain(); out.connect(master);
    return ctx;
  }

  // Six seconds of white, pink (Paul Kellet's filter) or brown noise, made once and looped.
  function buffer(kind) {
    if (noise[kind]) return noise[kind];
    const len = 6 * ctx.sampleRate, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.5;
        else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        }
      }
    }
    return (noise[kind] = buf);
  }
  function source(kind, to) {
    const s = ctx.createBufferSource(); s.buffer = buffer(kind); s.loop = true;
    s.connect(to); s.start(0, rnd(0, 5.5)); return s;
  }
  const filter = (type, f, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; };
  const gainNode = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };
  // a short burst of noise, for drops, crackles and ticks
  function burst(to, { at, f, q = 2, len = 0.02, level = 0.3, kind = 'white', type = 'bandpass', pan = 0 }) {
    const s = ctx.createBufferSource(); s.buffer = buffer(kind);
    const bp = filter(type, f, q), g = gainNode(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) p.pan.value = pan;
    chain(s, bp, g); (p ? (g.connect(p), p) : g).connect(to);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.start(at, rnd(0, 5)); s.stop(at + len + 0.05);
  }
  function tone(to, { at, f, f2, len, level, type = 'sine', pan = 0, attack = 0.005 }) {
    const o = ctx.createOscillator(), g = gainNode(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + len);
    if (p) p.pan.value = pan;
    o.connect(g); (p ? (g.connect(p), p) : g).connect(to);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at); o.stop(at + len + 0.05);
  }
  // events at random, Poisson-fashion, at a given rate per second, over the scheduling window
  function every(rate, from, to, fn) { let t = from + -Math.log(1 - Math.random()) / rate; while (t < to) { fn(t); t += -Math.log(1 - Math.random()) / rate; } }

  // ---- the Layers. Each build(g) wires its sound into g and may return tick(from, to) for events ----
  const LAYERS = [
    { key: 'rain', name: 'Rain', note: 'A steady hiss on the roof, and drops near at hand.', build(g) {
      chain(source('pink', filter('highpass', 500)), filter('lowpass', 7000), gainNode(0.5)).connect(g);
      return (a, b) => every(28, a, b, t => burst(g, { at: t, f: rnd(1800, 6500), q: rnd(2, 6), len: rnd(0.012, 0.05), level: rnd(0.05, 0.35), pan: rnd(-0.8, 0.8) }));
    } },
    { key: 'wind', name: 'Wind', note: 'Air moving through trees, rising and falling of its own accord.', build(g) {
      const bp = filter('bandpass', 500, 1.1), lvl = gainNode(0.6), low = filter('lowpass', 220);
      chain(source('brown', bp), lvl, g); chain(source('brown', low), gainNode(0.5), g);
      let next = 0;
      return (a) => { if (a < next) return; next = a + rnd(1.2, 3); bp.frequency.setTargetAtTime(rnd(260, 950), a, 1.4); lvl.gain.setTargetAtTime(rnd(0.25, 1), a, 1.6); };
    } },
    { key: 'surf', name: 'Surf', note: 'Waves arriving on a long beach, one every eight or twelve seconds.', build(g) {
      const lp = filter('lowpass', 500), swell = gainNode(0.1);
      chain(source('brown', lp), swell, g); chain(source('pink', filter('bandpass', 900, 0.6)), gainNode(0.25), swell);
      let next = 0;
      return (a) => { if (a < next) return; const len = rnd(7, 12); next = a + len;
        swell.gain.setTargetAtTime(rnd(0.7, 1.1), a, len * 0.18); swell.gain.setTargetAtTime(0.08, a + len * 0.45, len * 0.2);
        lp.frequency.setTargetAtTime(rnd(1100, 1700), a, len * 0.2); lp.frequency.setTargetAtTime(420, a + len * 0.45, len * 0.25); };
    } },
    { key: 'brook', name: 'Brook', note: 'Water over stones: many small voices that never settle.', build(g) {
      const voices = [0, 1, 2].map(() => { const bp = filter('bandpass', 1500, 7); chain(source('pink', bp), gainNode(1.4), g); return bp; });
      chain(source('pink', filter('lowpass', 900)), gainNode(0.25), g);
      return (a, b) => voices.forEach(bp => every(9, a, b, t => bp.frequency.setTargetAtTime(rnd(700, 3400), t, 0.03)));
    } },
    { key: 'fire', name: 'Hearth', note: 'A fire in the grate: a low roar and the crack of the wood.', build(g) {
      const roar = gainNode(0.6); chain(source('brown', filter('lowpass', 260)), roar, g);
      return (a, b) => { roar.gain.setTargetAtTime(rnd(0.4, 0.8), a, 0.8);
        every(7, a, b, t => burst(g, { at: t, f: rnd(1500, 5000), type: 'highpass', q: 0.7, len: rnd(0.003, 0.012), level: Math.random() < 0.08 ? 0.9 : rnd(0.08, 0.4), pan: rnd(-0.5, 0.5) })); };
    } },
    { key: 'crickets', name: 'Crickets', note: 'Three crickets in the long grass, each to its own time.', build(g) {
      const kin = [4300, 4750, 5200].map((f, i) => ({ f, period: rnd(0.45, 0.8), next: 0, pan: [-0.6, 0.1, 0.7][i] }));
      return (a, b) => kin.forEach(c => { if (c.next < a) c.next = a; while (c.next < b) { for (let k = 0; k < 3; k++) tone(g, { at: c.next + k * 0.045, f: c.f, len: 0.03, level: 0.06, pan: c.pan }); c.next += c.period * rnd(0.95, 1.05); } });
    } },
    { key: 'birds', name: 'Birds', note: 'Now and then a phrase of song from somewhere in the garden.', build(g) {
      let next = 0;
      return (a) => { if (a < next) return; next = a + rnd(3, 10);
        const f0 = rnd(2300, 4200), pan = rnd(-0.9, 0.9), n = Math.floor(rnd(2, 6));
        for (let k = 0; k < n; k++) tone(g, { at: a + k * rnd(0.09, 0.16), f: f0 * rnd(0.85, 1.1), f2: f0 * rnd(1.1, 1.5), len: rnd(0.05, 0.12), level: 0.05, pan }); };
    } },
    { key: 'thunder', name: 'Thunder', note: 'A storm far off: a roll every minute or so, more felt than heard.', build(g) {
      let next = 0;
      return (a) => { if (a < next) return; next = a + rnd(25, 80); rumble(g, a + 0.2, rnd(5, 9), 0.9); };
    } },
    { key: 'bowl', name: 'Bowl', note: 'A singing bowl, struck now and again and left to ring.', build(g) {
      const base = 110, parts = [1, 2.76, 5.4, 8.93];
      const ring = parts.map((r, i) => { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), gg = gainNode(0.02 / (i + 1));
        o.frequency.value = base * r; o2.frequency.value = base * r + 0.35 + i * 0.2; o.connect(gg); o2.connect(gg); gg.connect(g); o.start(); o2.start(); return gg; });
      let next = 0;
      return (a) => { if (a < next) return; next = a + rnd(18, 40);
        ring.forEach((gg, i) => { gg.gain.cancelScheduledValues(a); gg.gain.setTargetAtTime(0.22 / (i + 1), a, 0.01); gg.gain.setTargetAtTime(0.02 / (i + 1), a + 0.05, 3 + 4 / (i + 1)); }); };
    } },
    { key: 'clock', name: 'Clock', note: 'A slow clock in another room. Every second, tick and tock.', build(g) {
      let next = 0, tock = false;
      return (a, b) => { if (next < a) next = Math.ceil(a); while (next < b) { burst(g, { at: next, f: tock ? 2100 : 2900, q: 9, len: 0.03, level: 0.5 }); burst(g, { at: next, f: 500, q: 3, len: 0.05, level: 0.15 }); tock = !tock; next += 1; } };
    } },
    { key: 'bed', name: 'Bed', note: 'Pink noise in ten bands, to colour by hand with the sliders below: the myNoise way.', build(g) {
      const src = source('pink', gainNode(1));
      live.bands = BANDS.map((f, i) => { const bp = filter('bandpass', f, 1.4), bg = gainNode(level(state.bands[i])); src.connect(bp); chain(bp, bg, g); return bg; });
    } },
    { key: 'binaural', name: 'Binaural', note: 'Two tones a few beats apart, one in each ear: for headphones. 200 Hz, beating at 6 a second.', build(g) {
      const merge = ctx.createChannelMerger(2);
      [200, 206].forEach((f, ch) => { const o = ctx.createOscillator(); o.frequency.value = f; const gg = gainNode(0.12); o.connect(gg); gg.connect(merge, 0, ch); o.start(); });
      merge.connect(g);
    } },
  ];
  const byKey = Object.fromEntries(LAYERS.map(l => [l.key, l]));
  const level = v => v * v * 1.6;   // sliders feel even when the gain goes as the square

  function rumble(to, at, len, level0) {
    const s = ctx.createBufferSource(); s.buffer = buffer('brown');
    const lp = filter('lowpass', 140), g = gainNode(0);
    chain(s, lp, g, to);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level0, at + len * 0.12);
    for (let k = 1; k < 4; k++) g.gain.setTargetAtTime(level0 * rnd(0.4, 1), at + len * (0.12 + k * 0.12), 0.25);
    g.gain.setTargetAtTime(0.0001, at + len * 0.5, len * 0.18);
    lp.frequency.setTargetAtTime(70, at + len * 0.3, len * 0.3);
    s.start(at, rnd(0, 4)); s.stop(at + len + 1);
  }

  function ensure(key) {
    if (live[key]) return live[key];
    const g = gainNode(0); g.connect(out);
    const tick = byKey[key].build(g);
    return (live[key] = { gain: g, tick });
  }

  function apply(key) {
    const v = state.v[key] || 0;
    if (!ctx || (!v && !live[key])) return;
    const layer = ensure(key);
    layer.base = level(v);
    layer.gain.gain.setTargetAtTime(layer.base, ctx.currentTime, 0.4);
  }

  function tickAll() {
    if (!ctx || ctx.state !== 'running') return;
    const a = ctx.currentTime, b = a + 0.25;
    for (const [key, layer] of Object.entries(live)) if (layer.tick && (state.v[key] || 0) > 0) layer.tick(a, b);
  }

  function emit() { save(); listeners.forEach(fn => { try { fn(state); } catch (e) {} }); }

  // ---- what the page calls ----
  function start() {
    audio(); if (ctx.state === 'suspended') ctx.resume();
    Object.keys(state.v).forEach(apply);
    master.gain.setTargetAtTime(level(state.master), ctx.currentTime, 0.8);
    if (!ticker) ticker = setInterval(tickAll, 100);
    tickAll();
    state.playing = true; setDrift(state.drift); emit();
  }
  function stop(fadeSeconds = 1.5) {
    state.playing = false; emit();
    if (!ctx) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, fadeSeconds / 4);
    clearTimeout(sleepTimer); sleepTimer = null;
    setTimeout(() => { if (!state.playing && ctx) ctx.suspend(); }, fadeSeconds * 1000 + 200);
  }
  function set(key, v) { state.v[key] = +v; if (state.playing) apply(key); emit(); }
  function setBand(i, v) { state.bands[i] = +v; if (live.bands) live.bands[i].gain.setTargetAtTime(level(+v), ctx.currentTime, 0.2); emit(); }
  function setMaster(v) { state.master = +v; if (ctx && state.playing) master.gain.setTargetAtTime(level(+v), ctx.currentTime, 0.3); emit(); }
  function setDrift(on) {
    state.drift = !!on; clearInterval(driftTimer); driftTimer = null;
    if (on && ctx) driftTimer = setInterval(() => {
      for (const [key, layer] of Object.entries(live)) if (layer.base) layer.gain.gain.setTargetAtTime(layer.base * rnd(0.55, 1.3), ctx.currentTime, 3);
      if (live.bands) live.bands.forEach((bg, i) => bg.gain.setTargetAtTime(level(Math.min(1, Math.max(0, state.bands[i] + rnd(-0.12, 0.12)))), ctx.currentTime, 4));
    }, 5000);
    if (!on && ctx) Object.keys(live).forEach(k => k !== 'bands' && apply(k));
  }
  function sleep(minutes) {
    clearTimeout(sleepTimer); sleepTimer = null; state.sleepAt = minutes ? Date.now() + minutes * 60000 : 0;
    if (minutes) sleepTimer = setTimeout(() => stop(30), Math.max(0, minutes * 60000 - 30000));
    emit();
  }
  function scene(name) {
    const s = SCENES.find(x => x.name === name); if (!s) return;
    LAYERS.forEach(l => { state.v[l.key] = s.v[l.key] || 0; });
    if (s.bands) state.bands = s.bands.slice();
    if (state.playing) { Object.keys(state.v).forEach(apply); if (live.bands) state.bands.forEach((v, i) => live.bands[i].gain.setTargetAtTime(level(v), ctx.currentTime, 0.5)); }
    state.scene = name; emit();
  }

  const SCENES = [
    { name: 'Rainy study', note: 'Rain on the roof, a clock, a far-off storm.', v: { rain: 0.6, clock: 0.18, thunder: 0.4, bed: 0.12 } },
    { name: 'Night garden', note: 'Crickets and a little wind.', v: { crickets: 0.45, wind: 0.3, bed: 0.1 } },
    { name: 'Seashore', note: 'Surf, wind, an occasional bird.', v: { surf: 0.7, wind: 0.25, birds: 0.2 } },
    { name: 'Hearth', note: 'A fire, rain at the window.', v: { fire: 0.6, rain: 0.25, clock: 0.12 } },
    { name: 'Long Now', note: 'A slow clock, a struck bowl, wind round the mountain.', v: { clock: 0.3, bowl: 0.5, wind: 0.35 } },
    { name: 'Deep focus', note: 'A dark bed of noise and a theta beat, for headphones.', v: { bed: 0.5, binaural: 0.3, brook: 0.15 }, bands: [0.7, 0.75, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25, 0.15, 0.1] },
  ];

  // ---- keeping and sharing a mix ----
  function encode() {
    const v = LAYERS.filter(l => state.v[l.key] > 0).map(l => l.key + Math.round(state.v[l.key] * 100)).join(',');
    return v + (state.v.bed > 0 ? ';b=' + state.bands.map(x => Math.round(x * 9)).join('') : '');
  }
  function decode(text) {
    const [v, b] = String(text || '').split(';b=');
    const levels = {};
    for (const part of v.split(',')) { const m = /^([a-z]+)(\d{1,3})$/.exec(part); if (m && byKey[m[1]]) levels[m[1]] = Math.min(100, +m[2]) / 100; }
    LAYERS.forEach(l => { state.v[l.key] = levels[l.key] || 0; });
    if (b && /^\d{10}$/.test(b)) state.bands = [...b].map(d => +d / 9);
    if (state.playing) Object.keys(state.v).forEach(apply);
    emit();
  }
  function save() { try { localStorage.setItem('tln-sound', JSON.stringify({ v: state.v, bands: state.bands, master: state.master, drift: state.drift, carry: state.carry, playing: state.playing, scene: state.scene })); } catch (e) {} }
  function load() { try { Object.assign(state, JSON.parse(localStorage.getItem('tln-sound') || '{}')); } catch (e) {} }
  load();

  // ---- Cues: a frisson for a change of setting, so faint it may pass unnoticed ----
  function cue(kind = 'sparkle') {
    try {
      if (localStorage.getItem('tln-cues') === 'off') return;
      audio(); if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime + 0.02, g = gainNode(1); g.connect(cueBus);
      if (kind === 'rumble') rumble(g, t, 1.6, 0.05);
      else if (kind === 'chime') tone(g, { at: t, f: 1320, len: 1.4, level: 0.012 });
      else for (let k = 0; k < 4; k++) tone(g, { at: t + k * rnd(0.03, 0.06), f: rnd(2600, 5200), len: rnd(0.12, 0.3), level: 0.006, pan: rnd(-0.6, 0.6) });
    } catch (e) {}
  }

  root.Sound = { LAYERS, SCENES, BANDS, state, start, stop, set, setBand, setMaster, setDrift, sleep, scene, encode, decode, cue,
    analyser: () => analyser, on: fn => listeners.push(fn), carry: on => { state.carry = !!on; emit(); } };
})(typeof self !== 'undefined' ? self : this);
