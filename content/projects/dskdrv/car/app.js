// Four rooms: the car, its panels, the spray booth and the deck-out box.
(function () {
  'use strict';
  const D = window.DSK, P = D.panels, $ = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('dskdrv.' + k)) || []; } catch (e) { return []; } },
    set(k, v) { try { localStorage.setItem('dskdrv.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const SKIN = ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'rearwindow', 'windscreen', 'hubcaps', 'cuecat'];
  // a window panel's keys also live on a side; which side it belongs to
  const WINDOWS = { Lwindows: 'L', Rwindows: 'R' };

  let disks = store.get('disks'), designs = store.get('designs');
  const loadPaint = d => new Promise(done => { const img = new Image(); img.onload = () => { img.dskType = d.type; D.paints[d.id] = img; done(); }; img.onerror = done; img.src = d.src; });

  // ---- a loupe shows the piece under the pointer ----
  function show(loupe, hit, design) {
    const n = hit ? D.pieceAt(hit.panel, hit.x, hit.y) : -1;
    loupe.hidden = n < 0;
    if (n < 0) return;
    D.zoom(loupe.querySelector('canvas'), hit.panel, n, design);
    const id = D.idOf(hit.panel, n), f = D.panelOf(hit.panel, n);
    loupe.querySelector('figcaption').textContent = `${id ? id + ' · ' : ''}${D.describe(hit.panel, n, design && design.colours[n])}, ${(f || P[hit.panel]).name.toLowerCase()}`;
  }

  // ---- the car ----
  let car;
  function openCar() {
    if (car !== undefined) return car && car.draw();
    car = D.view3d($('gl'), hit => show($('loupe'), hit));
    if (!car) { $('gl').replaceWith(make('p', { textContent: 'This browser cannot draw in three dimensions; the panels tab shows the whole car flat.' })); return; }
    car.wear(Object.fromEntries(SKIN.map(id => [id, D.canvasFor(id, { skin: true }, 2)])));
    [['Left', 0, .08], ['Front', 1.5708, .28], ['Right', 3.1416, .08], ['Back', -1.5708, .28], ['Above', 0, 1.45], ['Three quarters', .9, .35]]
      .forEach(([name, y, p]) => $('views').append(make('button', { textContent: name, onclick: () => car.look(y, p) })));
  }

  // ---- the flat panels: the whole car laid open, and one panel at a time ----
  const loupeOn = () => { const l = make('figure', { className: 'loupe', hidden: true }); l.append(make('canvas', { width: 260, height: 260 }), make('figcaption')); return l; };
  const counted = f => {
    const n = t => f.items.filter(o => t.includes(P[o.src].pieces[o.i].t)).length;
    const some = [[n(['d5', 'd35', 'd8']), 'disk'], [n(['chip']), 'chip'], [n(['key']), 'key']].filter(([k]) => k).map(([k, w]) => `${k} ${w}${k > 1 ? 's' : ''}`);
    return `${f.items.length} items: ${some.join(', ')}`;
  };
  function hover(cv, loupe, toSheet) {
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(), k = (e.clientX - r.left) / r.width;
      loupe.style.right = k > .5 ? 'auto' : '.6rem'; loupe.style.left = k > .5 ? '.6rem' : 'auto';
      show(loupe, D.netAt(...toSheet(k, (e.clientY - r.top) / r.height)));
    });
    cv.addEventListener('pointerleave', () => loupe.hidden = true);
  }
  function showPanel(f) {
    const box = $('one'), cv = D.drawNet(3, f), loupe = loupeOn(), [x0, y0, x1, y1] = f.box;
    cv.style.width = Math.min(1080, (x1 - x0 + 12) * 2) + 'px';
    hover(cv, loupe, (kx, ky) => [x0 - 6 + kx * (x1 - x0 + 12), y0 - 6 + ky * (y1 - y0 + 12)]);
    const note = [...new Set(f.parts.map(q => P[q.src].note))].join(' ');
    const src = f.parts.find(q => P[q.src].pieces.some(D.isDisk));
    const p = make('p', { className: 'quiet', textContent: note + ' ' });
    if (src) p.append(make('a', { href: '#deck', textContent: 'Deck it out', onclick: () => { $('panel').value = src.src; pickPanel(); } }));
    box.replaceChildren(make('h2', { textContent: `${f.n} · ${f.name}` }), make('p', { textContent: counted(f) }), p, cv, loupe);
    $('which').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', D.flat[i] === f));
  }
  let sheetsDone = false;
  function openPanels() {
    if (sheetsDone) return; sheetsDone = true;
    const cv = D.drawNet(2), loupe = loupeOn(), [w, h] = D.NET, sheet = make('article', { className: 'sheet net' });
    cv.style.width = Math.min(1080, w) + 'px';
    hover(cv, loupe, (kx, ky) => [kx * w, ky * h]);
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), hit = D.netAt((e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * h); if (hit) showPanel(hit.flat); });
    sheet.append(cv, loupe);
    const which = make('p', { className: 'views', id: 'which' });
    D.flat.forEach(f => which.append(make('button', { type: 'button', textContent: `${f.n} ${f.name} (${f.items.length})`, onclick: () => showPanel(f) })));
    $('sheets').append(sheet, which, make('article', { className: 'sheet', id: 'one' }));
    showPanel(D.flat[0]);
  }

  // ---- the spray booth ----
  const CANS = [['red', '#d0222c'], ['orange', '#ee7a12'], ['yellow', '#f2d21c'], ['lime', '#5cc233'], ['blue', '#2459c9'], ['violet', '#7a3fb0'], ['white', '#f4f4f0'], ['silver', 'silver']];
  const TYPES = { d5: ['5¼″', 300, 300], d35: ['3½″', 230, 240], d8: ['8″', 400, 400] };
  const FOUND = ['black', 'sky', 'salmon', 'tan', 'yellow', 'pink'];
  const booth = $('boothc'), bc = booth.getContext('2d');
  const layer = () => make('canvas', { width: booth.width, height: booth.height });
  const cardboard = layer(), cardPaint = layer(), diskPaint = layer(), mask = layer(), stamp = document.createElement('canvas');
  let type = 'd5', labels = {}, base = 'black', can = CANS[0][1], lifted = false, spraying = null, seed = 7, boothReady = false;

  function rect() { const [, w, h] = TYPES[type]; return [(booth.width - w) / 2, (booth.height - h) / 2, w, h]; }
  function newCardboard() {
    const c = cardboard.getContext('2d');
    c.fillStyle = '#b28a58'; c.fillRect(0, 0, booth.width, booth.height);
    for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() > .5 ? 'rgba(90,62,30,.12)' : 'rgba(235,205,160,.14)'; c.fillRect(Math.random() * booth.width, Math.random() * booth.height, 1 + Math.random() * 7, 1); }
    c.fillStyle = 'rgba(80,52,22,.07)'; for (let x = 0; x < booth.width; x += 14) c.fillRect(x, 0, 5, booth.height);
    cardPaint.getContext('2d').clearRect(0, 0, booth.width, booth.height);
  }
  function newDisk() {
    diskPaint.getContext('2d').clearRect(0, 0, booth.width, booth.height);
    const c = mask.getContext('2d'), [x, y, w, h] = rect();
    c.clearRect(0, 0, booth.width, booth.height);
    D.diskShape(c, type, x, y, w, h); c.fillStyle = '#000'; c.fill();
    c.globalCompositeOperation = 'destination-out';
    D.diskHoles(type, x, y, w, h).forEach(([cx, cy, rx, ry]) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.fill(); });
    c.globalCompositeOperation = 'source-over';
    lifted = false; $('lift').textContent = 'Lift the disk';
    labels = D.dealLabels(type);
    paint();
  }
  // the disk and its paint, without the cardboard
  function diskPicture() {
    const out = layer(), c = out.getContext('2d'), [x, y, w, h] = rect();
    D.drawDisk(c, type, x, y, w, h, base, seed);
    D.stick(c, type, x, y, w, h, labels);
    c.globalCompositeOperation = 'source-atop'; c.drawImage(diskPaint, 0, 0);
    if (type === 'd35') D.slider(c, x, y, w, h, labels.brand);        // paint slides off the metal
    c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0);
    return out;
  }
  function paint() {
    bc.drawImage(cardboard, 0, 0); bc.drawImage(cardPaint, 0, 0);
    if (lifted) return;
    bc.save(); bc.shadowColor = 'rgba(0,0,0,.45)'; bc.shadowBlur = 14; bc.shadowOffsetY = 5; bc.drawImage(diskPicture(), 0, 0); bc.restore();
  }
  function puff([x, y]) {
    const R = +$('spread').value, S = R * 2 + 6;
    stamp.width = stamp.height = S;
    const s = stamp.getContext('2d');
    for (let i = 0; i < R * 3; i++) {
      const a = Math.random() * 6.283, d = Math.abs(Math.random() + Math.random() - 1) * R;
      const v = 130 + Math.random() * 125 | 0;                       // silver glints: each fleck catches its own light
      s.fillStyle = can === 'silver' ? `rgb(${v},${v + 3},${v + 8})` : can;
      s.globalAlpha = .35 + Math.random() * .5;
      s.beginPath(); s.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, .6 + Math.random() * 2.2, 0, 7); s.fill();
    }
    const put = (target, op) => {
      const t = make('canvas', { width: S, height: S }), c = t.getContext('2d');
      c.drawImage(stamp, 0, 0);
      if (op) { c.globalCompositeOperation = op; c.drawImage(mask, -(x - S / 2), -(y - S / 2)); }
      target.getContext('2d').drawImage(t, x - S / 2, y - S / 2);
    };
    if (lifted) put(cardPaint);
    else { put(diskPaint, 'destination-in'); put(cardPaint, 'destination-out'); }
  }
  const where = e => { const r = booth.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * booth.width, (e.clientY - r.top) / r.height * booth.height]; };
  function hiss() { if (!spraying) return; puff(spraying); paint(); requestAnimationFrame(hiss); }
  booth.addEventListener('pointerdown', e => { booth.setPointerCapture(e.pointerId); const was = spraying; spraying = where(e); if (!was) hiss(); });
  booth.addEventListener('pointermove', e => { if (spraying) spraying = where(e); });
  ['pointerup', 'pointercancel'].forEach(n => booth.addEventListener(n, () => spraying = null));

  const press = (box, btn) => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === btn)); };
  function choices(box, list, chosen, label, pick) {
    list.forEach(v => {
      const b = make('button', { type: 'button' });
      label(b, v); b.setAttribute('aria-pressed', v === chosen);
      b.onclick = () => { press(box, b); pick(v); };
      box.append(b);
    });
  }
  const swatch = (b, colour, name) => { b.className = 'swatch'; b.title = name; b.setAttribute('aria-label', name); b.style.background = colour === 'silver' ? 'linear-gradient(135deg,#777,#fff 40%,#999 60%,#eee)' : colour; };

  const about = d => [TYPES[d.type] ? `A ${TYPES[d.type][0]} disk` : 'A painted disk', d.brand && `by ${D.BRANDS[d.brand][0]}`,
    d.soft != null && `once ${D.SOFTWARE[d.soft].name}`].filter(Boolean).join(', ');
  // a disk picked off the shelf is held up close; it can be thrown away from there
  let held = null;
  const toss = $('cu-toss'), closeup = $('closeup');
  const calm = () => { toss.textContent = 'Discard this disk'; delete toss.dataset.sure; };
  function lookAt(d) {
    held = d; calm();
    $('cu-img').src = d.src; $('cu-cap').textContent = about(d) + '.';
    closeup.showModal();
  }
  $('cu-close').onclick = () => closeup.close();
  closeup.onclick = e => { if (e.target === closeup) closeup.close(); };
  toss.onclick = () => {
    if (!toss.dataset.sure) { toss.dataset.sure = '1'; toss.textContent = 'Discard for good?'; $('cu-cap').textContent = 'Designs that use it will show black instead.'; return; }
    disks = disks.filter(x => x.id !== held.id); delete D.paints[held.id]; store.set('disks', disks); closeup.close(); shelf(); palette();
  };
  function shelf() {
    $('shelf').replaceChildren(...disks.map(d => {
      const b = make('button', { type: 'button', title: about(d) + '. Look closer' });
      b.append(make('img', { src: d.src, alt: about(d) }));
      b.onclick = () => lookAt(d);
      return b;
    }));
    if (!disks.length) $('shelf').append(make('span', { className: 'quiet', textContent: 'Empty so far.' }));
  }
  function openSpray() {
    if (boothReady) return; boothReady = true;
    choices($('types'), Object.keys(TYPES), type, (b, v) => b.textContent = TYPES[v][0] + ' disk', v => { type = v; seed++; newDisk(); });
    $('found').append(make('span', { className: 'quiet', textContent: 'Start from a blank, or one found already coloured' }));
    choices($('found'), FOUND, base, (b, v) => swatch(b, D.INK[v], v === 'black' ? 'blank black disk' : v + ' disk, as found'), v => { base = v; seed++; newDisk(); });
    choices($('cans'), CANS.map(c => c[1]), can, (b, v) => { swatch(b, v, CANS.find(c => c[1] === v)[0] + ' spray paint'); b.className = 'can'; }, v => can = v);
    $('lift').onclick = () => { lifted = !lifted; $('lift').textContent = lifted ? 'Put the disk back' : 'Lift the disk'; paint(); };
    $('card').onclick = () => { newCardboard(); paint(); };
    $('keep').onclick = async () => {
      if (disks.length >= 24) return $('said').textContent = '· full: throw one away first';
      const [x, y, w, h] = rect(), k = Math.min(1, 320 / Math.max(w, h)), out = make('canvas', { width: w * k, height: h * k });
      out.getContext('2d').drawImage(diskPicture(), x, y, w, h, 0, 0, out.width, out.height);
      // webp where the browser can write it (much smaller), png where it cannot
      const d = { id: Date.now().toString(36), src: out.toDataURL('image/webp', .9), type, brand: labels.brand, soft: labels.soft };
      disks.push(d); await loadPaint(d);
      $('said').textContent = store.set('disks', disks) ? '· kept' : '· kept until this page closes';
      shelf(); palette(); seed++; newDisk();
    };
    newCardboard(); newDisk(); shelf();
  }

  // ---- the deck-out box ----
  const HUES = ['black', 'white', 'silver', 'grey', 'red', 'salmon', 'orange', 'yellow', 'lime', 'green', 'sky', 'blue', 'violet', 'plum', 'pink', 'rust', 'tan'];
  const PATTERNS = {
    'checker': (i, j) => i + j, 'upright stripes': i => i, 'level stripes': (i, j) => j, 'diagonals': (i, j) => i + j * 1, 'wide bands': i => Math.floor(i / 3),
    'rings': (i, j, p, cx, cy) => Math.round(Math.hypot(p.x - cx, p.y - cy) / 62), 'fade across': (i, j, p, cx, cy, w, n) => Math.floor(p.x / w * n * .999), 'scatter': () => Math.random() * 1e6 | 0, 'all one': () => 0
  };
  const work = $('work');
  let panel = 'L', chosen = ['blue', 'yellow'], colours = {}, blocks = [], worn = {}, mine;
  // a painted 8″ disk may only go where an 8″ disk can
  const isEight = v => v.startsWith('p:') && disks.some(d => d.type === 'd8' && 'p:' + d.id === v);
  const DRESSABLE = Object.keys(P).filter(id => !WINDOWS[id] && P[id].pieces.some(D.isDisk));

  const diskIndexes = id => P[id].pieces.map((p, n) => D.isDisk(p) ? n : -1).filter(n => n >= 0);
  function drawWork() {
    const p = P[panel];
    work.width = p.w * 2; work.height = p.h * 2; work.style.width = Math.min(p.w * 2, 1080) + 'px';
    const c = work.getContext('2d'); c.scale(2, 2);
    D.drawPanel(c, panel, { colours, blocks });
  }
  function layPattern() {
    const name = $('pattern').value, ids = diskIndexes(panel), ps = ids.map(n => P[panel].pieces[n]);
    const xs = ps.map(p => p.x), ys = ps.map(p => p.y), w0 = Math.min(...xs), h0 = Math.min(...ys), cw = ps[0].w + .9, ch = ps[0].h + .9;
    const cx = (w0 + Math.max(...xs)) / 2, cy = (h0 + Math.max(...ys)) / 2;
    colours = {}; blocks = [];
    const small = chosen.filter(v => !isEight(v));
    ids.forEach((n, k) => {
      const p = ps[k], i = Math.round((p.x - w0) / cw), j = Math.round((p.y - h0) / ch);
      const v = PATTERNS[name](i, j, p, cx, cy, P[panel].w, chosen.length);
      const from = p.t === 'd8' ? chosen : small.length ? small : ['black'];
      colours[n] = from[(name === 'diagonals' ? Math.floor((i + j) / 2) : v) % from.length];
    });
    drawWork();
  }
  function palette() {
    const box = $('palette'); box.replaceChildren();
    const all = HUES.concat(disks.map(d => 'p:' + d.id));
    chosen = chosen.filter(c => all.includes(c)); if (!chosen.length) chosen = ['black'];
    all.forEach(v => {
      const b = make('button', { type: 'button' });
      if (v.startsWith('p:')) { b.title = 'your painted ' + (isEight(v) ? '8″ disk (goes in blocks of four)' : 'disk'); b.append(make('img', { src: disks.find(d => 'p:' + d.id === v).src, alt: 'your painted disk' })); }
      else swatch(b, D.INK[v], v);
      b.setAttribute('aria-pressed', chosen.includes(v));
      b.onclick = () => {
        chosen = chosen.includes(v) ? (chosen.length > 1 ? chosen.filter(c => c !== v) : chosen) : chosen.concat(v);
        b.parentNode.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', chosen.includes(all[i])));
      };
      box.append(b);
    });
  }
  function pickPanel() { panel = $('panel').value; colours = {}; blocks = []; if (deckReady) drawWork(); }
  $('eight').onclick = () => $('eight').setAttribute('aria-pressed', $('eight').getAttribute('aria-pressed') !== 'true');
  work.addEventListener('click', e => {
    const r = work.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * P[panel].w, y = (e.clientY - r.top) / r.height * P[panel].h;
    const colour = chosen[chosen.length - 1], big = isEight(colour) || $('eight').getAttribute('aria-pressed') === 'true';
    $('said2').textContent = '';
    // a block already there: repaint the quarter, or take the block away if it is that colour already
    const i = blocks.findIndex(b => x >= b.x && x < b.x + b.s && y >= b.y && y < b.y + b.s);
    if (i >= 0) {
      const b = blocks[i], k = (x - b.x >= b.s / 2) + 2 * (y - b.y >= b.s / 2);
      if (b.c[k] === colour) blocks.splice(i, 1); else b.c[k] = colour;
      return drawWork();
    }
    const n = D.pieceAt(panel, x, y);
    if (n < 0 || !D.isDisk(P[panel].pieces[n])) return;
    if (P[panel].pieces[n].t !== 'd8' && big) {
      const found = D.blockAt(P[panel].pieces, n, new Set(blocks.flatMap(b => b.n)));
      if (!found) return $('said2').textContent = 'No room here for 8″ disks: they need a whole three by three of 5¼″ disks.';
      blocks.push(Object.assign(found, { c: [colour, colour, colour, colour] }));
    } else colours[n] = colour;
    drawWork();
  });

  // What the stock car wears on each panel: nothing, today's tiles, or one of your kept designs.
  const designFor = id => {
    const v = worn[id] || 'bare';
    if (v === 'now') return { colours: {} };
    const d = designs.find(x => x.id === v);
    return d ? { colours: d.colours, blocks: d.blocks } : { colours: {}, bare: true };
  };
  function dressCar() { if (mine) mine.wear(Object.fromEntries(SKIN.map(id => [id, D.canvasFor(id, Object.assign({ skin: true }, designFor(id)), 2)]))); }
  function slots() {
    $('slots').replaceChildren(...DRESSABLE.map(id => {
      const label = make('label', { textContent: P[id].name + ' ' }), s = make('select');
      s.append(new Option('bare', 'bare'), new Option('as she is now', 'now'));
      designs.filter(d => d.panel === id).forEach(d => s.append(new Option(d.name, d.id)));
      s.value = worn[id] || 'bare';
      s.onchange = () => { worn[id] = s.value; dressCar(); };
      label.append(s); return label;
    }));
  }
  let deckReady = false;
  function openDeck() {
    palette(); slots();
    if (deckReady) { drawWork(); dressCar(); return; }
    deckReady = true;
    drawWork();
    mine = D.view3d($('gl2'), () => {});
    if (mine) { mine.look(.8, .4); dressCar(); }
  }
  DRESSABLE.forEach(id => $('panel').append(new Option(P[id].name, id)));
  Object.keys(PATTERNS).forEach(n => $('pattern').append(new Option(n, n)));
  $('panel').onchange = pickPanel;
  $('pattern').onchange = $('again').onclick = layPattern;
  $('save').onclick = () => {
    if (!Object.keys(colours).length && !blocks.length) return $('said2').textContent = 'Paint something first.';
    const d = { id: Date.now().toString(36), panel, name: $('name').value.trim() || `${P[panel].name} ${designs.filter(x => x.panel === panel).length + 1}`, colours: Object.assign({}, colours), blocks: blocks.map(b => Object.assign({}, b, { c: b.c.slice() })) };
    designs.push(d); worn[panel] = d.id;
    $('said2').textContent = store.set('designs', designs) ? `Kept “${d.name}” and hung it on the stock car.` : 'Kept until this page closes.';
    $('name').value = ''; slots(); dressCar();
  };
  $('png').onclick = () => make('a', { href: work.toDataURL('image/png'), download: `dskdrv-${panel}.png` }).click();
  $('current').onclick = () => { DRESSABLE.forEach(id => worn[id] = 'now'); slots(); dressCar(); };
  $('bare').onclick = () => { worn = {}; slots(); dressCar(); };

  // ---- rooms ----
  const ROOMS = { car: openCar, panels: openPanels, spray: openSpray, deck: openDeck };
  function turn() {
    const asked = location.hash.slice(1).replace('dress', 'deck');     // old links still find the box
    const room = ROOMS[asked] ? asked : 'car';
    Object.keys(ROOMS).forEach(id => $(id).hidden = id !== room);
    document.querySelectorAll('.tabs a').forEach(a => a.dataset.tab === room ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    ROOMS[room](); window.scrollTo(0, 0);
  }
  Promise.all(disks.map(loadPaint)).then(() => { addEventListener('hashchange', turn); turn(); });
})();
