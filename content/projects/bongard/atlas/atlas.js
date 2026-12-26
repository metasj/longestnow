// Bongard Atlas: the pages a reader walks through. Explore, Sky, Clusters, Umbrellas, Forge, Frontiers.
// The reckoning lives in atlas-core.js; the drawing of new problems in forge.js.
(function () {
  'use strict';
  const C = window.AtlasCore;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const view = $('#view'), detail = $('#detail');
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('atlas-' + k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('atlas-' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const S = { data: null, ix: null, pages: false, held: new Set(store.get('held', [])), puzzle: store.get('puzzle', false), q: '', family: '', author: '', concept: '', key: '', k: 36 };
  const famColour = f => `var(--f-${f})`;
  // A problem's name: its BP number, or a label for those from beyond the encyclopedia.
  const nm = id => { const p = S.ix && S.ix.byId.get(+id); return p && p.label ? p.label : 'BP' + id; };

  // Panels come from one strip per problem; each is a window onto it.
  const seen = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) { const el = e.target; el.style.backgroundImage = el.dataset.bg; seen.unobserve(el); }
  }, { rootMargin: '300px' });
  // Each panel is a window onto its problem's row of a sheet (img/sheet-<k>.png, 64 problems a sheet).
  const sheetStyle = (p, i, px) => {
    const M = S.data.meta, rows = Math.min(M.sheet, (M.drawn || S.data.problems.length) - p.sheet * M.sheet);
    return { bg: `url(img/sheet-${p.sheet}.png)`, style: `background-size:${M.cols * px}px ${rows * px}px;background-position:${-i * px}px ${-p.row * px}px;` };
  };
  function panels(p, px, { lazy = true, hide = [] } = {}) {
    const [nl, nr] = p.n || [6, 6];
    if (!nl || !nr || p.sheet == null) return `<div class="bp undrawn" style="--p:${px}px" title="Its panels are not in the Atlas yet; see it at the encyclopedia">${px > 40 ? 'Its panels are not in the Atlas yet.' : 'no panels yet'}</div>`;
    const one = i => {
      const { bg, style } = sheetStyle(p, i, px);
      return `<div class="panel${hide.includes(i) ? ' gone' : ''}" data-i="${i}" ${lazy ? `data-bg="${bg}"` : ''} style="${style}${lazy ? '' : `background-image:${bg}`}"></div>`;
    };
    const side = (from, n) => `<div class="side${n > 6 ? ' wide' : ''}">${Array.from({ length: n }, (_, k) => one(from + k)).join('')}</div>`;
    return `<div class="bp" style="--p:${px}px">${side(0, nl)}<div class="divide"></div>${side(nl, nr)}</div>`;
  }
  function wake(root) { root.querySelectorAll('.panel[data-bg]').forEach(el => seen.observe(el)); }
  const ruleText = p => p.unstated ? `<span class="quiet" title="The author gives no words for it; solve it, then name it in the Forge or as an umbrella">rule unstated: yours to find</span>` : p.right ? `<span class="l">${esc(p.left)}</span> <span class="quiet">vs.</span> <span class="r">${esc(p.right)}</span>` : `<span class="l">${esc(p.left)}</span>`;
  const chip = (c, on) => `<span class="chip${on ? ' on' : ''}" data-concept="${esc(c)}" style="--fc:${famColour(C.familyOf(c).id)}" title="${esc(C.familyOf(c).name)}; ${S.ix.conceptCount.get(c) || 0} problems">${esc(C.human(c))}</span>`;
  const memberLinks = (ids, max = 30) => { const have = ids.filter(x => S.ix.byId.has(x)); return have.slice(0, max).map(x => `<a href="#bp/${x}">${nm(x)}</a>`).join(', ') + (have.length > max ? ` and ${have.length - max} more` : ''); };
  function card(p) {
    if (C.isPage(p)) return `<div class="card page" data-id="${p.id}"><span class="no">${nm(p.id)} · ${p.kind} page</span><div class="rule">${p.about ? chip(p.about) + ' ' : ''}${ruleText(p)}</div><div class="quiet" style="font-size:0.8rem">${p.members.length} problems on its left</div></div>`;
    return `<div class="card" data-id="${p.id}"><span class="no">${nm(p.id)}</span><button class="hold${S.held.has(p.id) ? ' on' : ''}" data-hold="${p.id}" title="Hold this problem for an umbrella">hold</button>${panels(p, 20)}<div class="rule">${ruleText(p)}</div></div>`;
  }
  function updateHeld() {
    store.set('held', [...S.held]);
    $('#held').innerHTML = S.held.size ? `<a href="#umbrellas">${S.held.size} held for an umbrella</a>` : '';
  }

  // Explore: every problem, filtered.
  function filtered() {
    const q = C.words(S.q);
    const num = S.q.trim().replace(/^bp/i, '');
    return S.data.problems.filter(p => {
      if (C.isPage(p) && !S.pages && !(/^\d+$/.test(num) && String(p.id) === num) && !(S.concept && p.about === S.concept)) return false;
      if (S.family && !p.concepts.some(c => C.familyOf(c).id === S.family)) return false;
      if (S.author && p.author !== S.author) return false;
      if (S.concept && !p.concepts.includes(S.concept)) return false;
      if (S.key && !p.keywords.includes(S.key)) return false;
      if (!q.length) return true;
      if (/^\d+$/.test(S.q.trim().replace(/^bp/i, ''))) return String(p.id) === S.q.trim().replace(/^bp/i, '');
      const hay = new Set(C.words(p.left + ' ' + p.right + ' ' + p.concepts.map(C.human).join(' ') + ' ' + p.author + ' ' + p.comments));
      return q.every(w => [...hay].some(h => h.startsWith(w)));
    });
  }
  function explore() {
    const authors = [...new Set(S.data.problems.map(p => p.author))].map(a => [a, S.data.problems.filter(p => p.author === a).length]).sort((a, b) => b[1] - a[1]);
    const telling = ['beyond-oebp', 'unsolved', 'easy', 'hard', 'meta', 'math', 'physics', 'dual', 'spectrum', 'unwordable', 'anticomputer', 'funny', 'culture', 'miniproblems'];
    view.innerHTML = `<p class="lead intro">Bongard problems (1967) traditionally take six panels on each side of a line, demonstrating examples of a scene that follows or does not follow some rule.  The viewer is invited to discern the rule, and apply it to another image.  This atlas includes over 750 historical Bongard problems, and over 100 meta-problems (clusters of problems sharing a property).  Hover a rule to read it in puzzle mode; or 'HOLD' multiple problems to see a shared property that would separate them from the rest.</p>
<div class="bar"><input type="search" id="q" placeholder="Search: a word, a concept, BP42, an author" value="${esc(S.q)}">
<select id="fam" title="Concept family"><option value="">every family</option>${C.FAMILIES.map(f => `<option value="${f.id}"${S.family === f.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
<select id="auth" title="Author"><option value="">every author</option>${authors.map(([a, n]) => `<option${S.author === a ? ' selected' : ''} value="${esc(a)}">${esc(a)} (${n})</option>`).join('')}</select>
<select id="key" title="Keyword from the encyclopedia"><option value="">any keyword</option>${telling.map(k => `<option${S.key === k ? ' selected' : ''}>${k}</option>`).join('')}</select>
<button id="puz" class="${S.puzzle ? 'on' : ''}" title="Blur the rules so you can solve first">puzzle mode</button>
<button id="pg" class="${S.pages ? 'on' : ''}" title="Also list the encyclopedia's own page for each concept and keyword: problems whose panels are other problems">concept pages</button>
${S.concept ? `<span>concept: ${chip(S.concept, true)} <a href="#" id="unc">clear</a></span>` : ''}<span class="count" id="count"></span></div>
<div class="grid${S.puzzle ? ' puzzle' : ''}" id="grid"></div>`;
    const draw = () => {
      const list = filtered();
      $('#count').textContent = `${list.length} of ${S.data.meta.count}`;
      $('#grid').innerHTML = list.map(card).join('');
      wake($('#grid'));
    };
    draw();
    let t;
    $('#q').oninput = e => { S.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 150); };
    $('#fam').onchange = e => { S.family = e.target.value; draw(); };
    $('#auth').onchange = e => { S.author = e.target.value; draw(); };
    $('#key').onchange = e => { S.key = e.target.value; draw(); };
    $('#pg').onclick = e => { S.pages = !S.pages; e.target.classList.toggle('on'); draw(); };
    $('#puz').onclick = e => { S.puzzle = !S.puzzle; store.set('puzzle', S.puzzle); e.target.classList.toggle('on'); $('#grid').classList.toggle('puzzle'); };
    if ($('#unc')) $('#unc').onclick = e => { e.preventDefault(); S.concept = ''; explore(); };
  }

  // Detail: one problem on the template, with its rule veiled until asked.
  function open(id) {
    const p = S.ix.byId.get(+id);
    if (!p) return;
    const near = C.neighbours(S.ix, S.ix.vectors.get(p.id), { exclude: [p.id], limit: 6 });
    const xref = p.xref.filter(x => S.ix.byId.has(x));
    detail.hidden = false;
    detail.innerHTML = `<div class="sheet" role="dialog" aria-label="${nm(p.id)}"><button class="close" data-close>close</button>
<div class="title">${nm(p.id)} <span class="quiet">· ${esc(p.author)}${p.year ? ', ' + esc(p.year) : ''}</span></div>
<div id="board">${C.isPage(p) && p.members.length ? `<div class="strip">${p.members.filter(x => S.ix.byId.has(x)).slice(0, 60).map(x => { const q = S.ix.byId.get(x); return `<a class="mini" href="#bp/${x}" title="${esc(q.left)} vs. ${esc(q.right)}">${panels(q, 13)}${nm(x)}</a>`; }).join('')}</div>` : panels(p, 86, { lazy: false })}</div>
<div class="rulebox${S.puzzle ? ' hidden' : ''}" id="rulebox"><span class="says">${ruleText(p)}</span></div>
<div class="bar"><button id="reveal">${S.puzzle ? 'show the rule' : 'hide the rule'}</button>
<button id="trial" title="Two panels are taken out; put each back on its side">sort a stranger</button>
<button id="leak" title="Do plain pixel measures (ink, pieces, holes, extent, centre) already sort the two sides?">leak check</button>
<button data-hold="${p.id}" class="${S.held.has(p.id) ? 'on' : ''}">hold</button>
${p.source ? `<a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(p.author)}'s page</a>` : `<a href="https://oebp.org/BP${p.id}" target="_blank" rel="noopener">BP${p.id} at the OEBP</a>`}</div>
<div id="extra"></div>
${p.members && p.members.length ? `<p>Its left side holds ${p.members.length} problems: ${memberLinks(p.members, 60)}. <button data-holdall="${p.id}" title="Hold them all, to see the umbrella the Atlas would propose">hold them all</button></p>` : ''}
<dl><dt>Concepts</dt><dd class="chips">${(p.about && !p.concepts.includes(p.about) ? [p.about] : []).concat(p.concepts).map(c => chip(c)).join('') || '<span class="quiet">none listed</span>'}</dd>
<dt>Families</dt><dd>${[...new Set(p.concepts.map(c => C.familyOf(c).name))].map(esc).join(', ') || '—'}</dd>
<dt>Keywords</dt><dd class="quiet">${p.keywords.map(esc).join(', ')}</dd>
${p.comments ? `<dt>Notes</dt><dd>${esc(p.comments)}</dd>` : ''}
${xref.length ? `<dt>See also</dt><dd>${xref.map(x => `<a href="#bp/${x}">${nm(x)}</a>`).join(', ')}</dd>` : ''}
<dt>Kin</dt><dd class="near">${near.map(({ p: q, s }) => `<a href="#bp/${q.id}" title="kinship ${s.toFixed(2)}">${nm(q.id)}${q.left ? ': ' : ''}${esc(q.left)}${q.right ? ' vs. ' + esc(q.right) : ''}</a>`).join('')}</dd></dl></div>`;
    wake(detail);
    $('#reveal').onclick = e => { const b = $('#rulebox'); b.classList.toggle('hidden'); e.target.textContent = b.classList.contains('hidden') ? 'show the rule' : 'hide the rule'; };
    if (!p.n[0] || p.sheet == null) { $('#leak').hidden = true; $('#trial').hidden = true; }
    $('#leak').onclick = () => leakOf(p).then(rows => { $('#extra').innerHTML = leakTable(rows, 'pixel'); });
    $('#trial').onclick = () => trial(p);
  }
  function close() { detail.hidden = true; detail.innerHTML = ''; if (/^#bp\//.test(location.hash)) history.replaceState(null, '', '#' + (S.tab || 'explore')); }

  // Leak check for an existing problem: read its strip, measure each panel.
  const sheets = new Map();
  function sheetImage(k) {
    if (!sheets.has(k)) sheets.set(k, new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = `img/sheet-${k}.png`; }));
    return sheets.get(k);
  }
  function stripPixels(p) {
    return sheetImage(p.sheet).then(im => {
      const P = S.data.meta.panel, total = p.n[0] + p.n[1];
      const cv = document.createElement('canvas'); cv.width = total * P; cv.height = P;
      const g = cv.getContext('2d'); g.drawImage(im, 0, p.row * P, total * P, P, 0, 0, total * P, P);
      const d = g.getImageData(0, 0, total * P, P).data, out = [];
      for (let i = 0; i < total; i++) {
        const px = new Uint8Array(P * P);
        for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const k = (y * total * P + i * P + x) * 4; px[y * P + x] = (d[k] + d[k + 1] + d[k + 2]) / 3; }
        // Trim the frame many panels carry, so it is not counted as ink.
        for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) if (x < 3 || y < 3 || x > P - 4 || y > P - 4) px[y * P + x] = 255;
        out.push(C.pixelFeatures(px, P, P));
      }
      return out;
    });
  }
  function leakOf(p) {
    return stripPixels(p).then(f => C.leakCheck(f.slice(0, p.n[0]), f.slice(p.n[0])));
  }
  function leakTable(rows, kind) {
    const clean = rows.filter(r => r.clean);
    const say = clean.length ? `<p class="verdict">A side door: ${clean.map(r => `<b>${esc(r.name)}</b>`).join(', ')} alone already sorts every panel. If that is not the rule, the problem leaks; if it is, the rule is plainer than it looks.</p>`
      : `<p class="verdict">No plain ${kind} measure sorts the sides cleanly; the rule has to be ${kind === 'sound' ? 'heard' : 'seen'}, not merely measured.</p>`;
    return say + `<table class="leak"><tr><th>measure</th><th>misplaced</th><th>left is</th></tr>${rows.slice(0, 8).map(r => `<tr class="${r.clean ? 'clean' : ''}"><td>${esc(r.name)}</td><td>${r.errors} of ${r.of}</td><td>${r.leftIs}</td></tr>`).join('')}</table>`;
  }

  // Sort a stranger: two panels are withdrawn, one from each side, and offered back unlabelled.
  function trial(p) {
    const [nl, nr] = p.n;
    if (nl < 2 || nr < 2) { $('#extra').innerHTML = '<p class="quiet">Too few panels for a trial.</p>'; return; }
    const a = Math.floor(Math.random() * nl), b = nl + Math.floor(Math.random() * nr);
    $('#board').innerHTML = panels(p, 86, { lazy: false, hide: [a, b] });
    const order = Math.random() < 0.5 ? [a, b] : [b, a];
    const one = i => { const px = 86, { bg, style } = sheetStyle(p, i, px); return `<div class="panel pick" data-i="${i}" style="width:${px}px;height:${px}px;background-image:${bg};${style}"></div>`; };
    $('#extra').innerHTML = `<p>Two panels have stepped out. For each, say where it belongs.</p><div class="trial">${order.map(i => `<div>${one(i)}<div class="bar"><button data-put="L" data-i="${i}">left</button><button data-put="R" data-i="${i}">right</button></div></div>`).join('')}</div><p id="tally" class="verdict"></p>`;
    let right = 0, done = 0;
    $('#extra').onclick = e => {
      const btn = e.target.closest('[data-put]');
      if (!btn || btn.disabled) return;
      const i = +btn.dataset.i, truth = i < nl ? 'L' : 'R';
      btn.parentNode.querySelectorAll('button').forEach(x => { x.disabled = true; });
      const ok = btn.dataset.put === truth;
      btn.classList.add(ok ? 'on' : 'no'); right += ok; done++;
      if (done === 2) {
        $('#tally').innerHTML = right === 2 ? 'Both home. You have seen it, or guessed well twice.' : right === 1 ? 'One home, one astray.' : 'Both astray; the rule is still hiding.';
        $('#board').innerHTML = panels(p, 86, { lazy: false });
      }
    };
  }

  // Sky: the concept graph, laid out once by a small force simulation, rooms of a family drawn together.
  let skyCache = null;
  function layout(g) {
    if (skyCache) return skyCache;
    const W = 1200, H = 820, fams = C.FAMILIES.map(f => f.id).concat('other');
    const at = new Map();
    g.nodes.forEach((n, i) => {
      const fi = fams.indexOf(n.family), a = (fi / fams.length) * Math.PI * 2;
      n.x = W / 2 + Math.cos(a) * 300 + (Math.random() - 0.5) * 120; n.y = H / 2 + Math.sin(a) * 260 + (Math.random() - 0.5) * 120;
      n.vx = 0; n.vy = 0; n.r = 3 + Math.sqrt(n.n) * 1.6; at.set(n.id, n);
    });
    const E = g.edges.map(e => ({ s: at.get(e.a), t: at.get(e.b), w: e.j }));
    for (let it = 0; it < 320; it++) {
      const cool = 1 - it / 320;
      for (let i = 0; i < g.nodes.length; i++) for (let j = i + 1; j < g.nodes.length; j++) {
        const a = g.nodes[i], b = g.nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 25;
        if (d2 > 14400) continue;
        const f = (a.family === b.family ? 36 : 60) / d2;
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
      }
      for (const e of E) {
        const dx = e.t.x - e.s.x, dy = e.t.y - e.s.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 45) * 0.04 * (0.5 + e.w);
        e.s.vx += dx / d * f; e.s.vy += dy / d * f; e.t.vx -= dx / d * f; e.t.vy -= dy / d * f;
      }
      for (const n of g.nodes) {
        n.vx += (W / 2 - n.x) * 0.015; n.vy += (H / 2 - n.y) * 0.015;
        n.x += Math.max(-12, Math.min(12, n.vx)) * cool; n.y += Math.max(-12, Math.min(12, n.vy)) * cool;
        n.vx *= 0.5; n.vy *= 0.5;
      }
    }
    // Stretch the settled sky to fill its frame.
    const q = (xs, f) => xs.slice().sort((a, b) => a - b)[Math.floor(f * (xs.length - 1))];
    const xs = g.nodes.map(n => n.x), ys = g.nodes.map(n => n.y);
    const x0 = q(xs, 0.03), x1 = q(xs, 0.97), y0 = q(ys, 0.03), y1 = q(ys, 0.97);
    for (const n of g.nodes) {
      n.x = Math.max(16, Math.min(W - 110, 50 + (n.x - x0) / ((x1 - x0) || 1) * (W - 200)));
      n.y = Math.max(12, Math.min(H - 12, 40 + (n.y - y0) / ((y1 - y0) || 1) * (H - 80)));
    }
    skyCache = { W, H, nodes: g.nodes, edges: E, at };
    return skyCache;
  }
  function skySvg(L, hot = new Set(), warm = new Set()) {
    const lit = hot.size || warm.size;
    return `<svg class="sky" viewBox="0 0 ${L.W} ${L.H}" role="img" aria-label="Concept graph">
${L.edges.map(e => `<line x1="${e.s.x.toFixed(1)}" y1="${e.s.y.toFixed(1)}" x2="${e.t.x.toFixed(1)}" y2="${e.t.y.toFixed(1)}" stroke-width="${(0.4 + e.w * 3).toFixed(2)}" class="${lit && !(hot.has(e.s.id) || hot.has(e.t.id)) ? 'dim' : ''}"/>`).join('')}
${L.nodes.map(n => `<g class="${lit && !hot.has(n.id) && !warm.has(n.id) ? 'dim' : ''}"><circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="${famColour(n.family)}" data-concept="${esc(n.id)}" class="${hot.has(n.id) ? 'hot' : ''}"><title>${esc(C.human(n.id))}: ${n.n} problems (${esc(C.familyOf(n.id).name)})</title></circle>${n.n >= 12 || hot.has(n.id) || warm.has(n.id) ? `<text x="${(n.x + n.r + 2).toFixed(1)}" y="${(n.y + 3).toFixed(1)}">${esc(C.human(n.id))}</text>` : ''}</g>`).join('')}</svg>`;
  }
  const legend = () => `<div class="legend">${C.FAMILIES.map(f => `<span style="--fc:${famColour(f.id)}">${esc(f.name)}</span>`).join('')}</div>`;
  function sky(focus) {
    const L = layout(C.conceptGraph(S.ix));
    const hot = new Set(focus ? [focus] : []), warm = new Set();
    if (focus) for (const e of L.edges) { if (e.s.id === focus) warm.add(e.t.id); if (e.t.id === focus) warm.add(e.s.id); }
    const side = focus ? (() => {
      const list = S.data.problems.filter(p => p.concepts.includes(focus));
      const info = (S.data.concepts || {})[focus] || {};
      const meta = info.meta ? ` Its page at the encyclopedia is <a href="${S.ix.byId.has(info.meta) ? '#bp/' + info.meta : 'https://oebp.org/BP' + info.meta}">BP${info.meta}</a>.` : '';
      return `<h3>${chip(focus, true)}</h3><p class="quiet">${list.length} problems · ${esc(C.familyOf(focus).name)}.${meta} Keeps company with: ${[...warm].map(c => chip(c)).join(' ') || 'no one in particular'}.</p>
<div class="strip">${list.slice(0, 60).map(p => `<a class="mini" href="#bp/${p.id}" title="${esc(p.left)} vs. ${esc(p.right)}">${panels(p, 13)}${nm(p.id)}</a>`).join('')}</div>
<p><a href="#explore" data-explore-concept="${esc(focus)}">all ${list.length} in Explore</a></p>`;
    })() : `<p class="quiet">Each star is a concept of the encyclopedia, sized by how many problems use it and coloured by its family. A line joins two concepts that share problems more often than chance would; thicker lines share more. Click a star to see its problems and its company.</p>`;
    view.innerHTML = `<p class="lead">The Sky: ${L.nodes.length} concepts that appear in three or more problems, and ${L.edges.length} of the strongest ties between them.</p>${legend()}<div class="two"><div id="skyw">${skySvg(L, hot, warm)}</div><div>${side}</div></div>`;
    wake(view);
  }

  // Clusters: Kinship gathered into families of problems; each gets a name and an umbrella.
  function clustersView() {
    view.innerHTML = `<p class="lead">Problems gathered by kinship (their concepts, the words of their rules, their telling keywords), with no hand on the scale. Each cluster is named by what its members share, and offered as an umbrella: a higher problem that would sort the cluster's problems from the rest.</p>
<div class="bar"><label>clusters <input type="range" id="k" min="8" max="90" value="${S.k}"></label><span id="kv" class="count"></span></div><div id="cl"><p class="quiet">Gathering…</p></div>`;
    const draw = () => {
      $('#kv').textContent = S.k;
      setTimeout(() => {
        const cl = C.clusters(S.ix, S.k);
        $('#cl').innerHTML = cl.map((c, i) => umbrellaBlock(c, i)).join('');
        wake($('#cl'));
      }, 10);
    };
    draw();
    let t;
    $('#k').oninput = e => { S.k = +e.target.value; $('#kv').textContent = S.k; clearTimeout(t); t = setTimeout(draw, 250); };
  }
  function umbrellaBlock(c, i, { editable = false } = {}) {
    return `<div class="cluster"><span class="name" style="color:${famColour(c.lead)}">${esc(c.name)}</span> <span class="quiet">· ${c.members.length} problems · ${esc(c.family)}</span>
<p class="says">${esc(c.statement)}</p>
${c.alsoUnder.length ? `<p class="quiet">The same core would also cover ${c.alsoUnder.slice(0, 12).map(x => `<a href="#bp/${x}">${nm(x)}</a>`).join(', ')}${c.alsoUnder.length > 12 ? ` and ${c.alsoUnder.length - 12} more` : ''}.</p>` : ''}
<div class="strip">${c.members.slice(0, 48).map(p => `<a class="mini" href="#bp/${p.id}" title="${esc(p.left)} vs. ${esc(p.right)}">${panels(p, 13)}${nm(p.id)}</a>`).join('')}${c.members.length > 48 ? `<span class="quiet">and ${c.members.length - 48} more</span>` : ''}</div>
${editable ? '' : `<p><button data-adopt="${i}" title="Hold these problems and write this umbrella as your own">adopt as umbrella</button></p>`}</div>`;
  }

  // Umbrellas: problems the reader holds, what covers them, and the umbrellas they keep.
  function umbrellas() {
    const held = [...S.held].map(id => S.ix.byId.get(id)).filter(Boolean);
    const u = held.length ? C.umbrella(S.ix, held) : null;
    const kept = store.get('umbrellas', []);
    const metas = S.data.problems.filter(p => p.keywords.includes('meta') && p.kind !== 'concept');
    const cpages = S.data.problems.filter(p => p.kind === 'concept').length;
    view.innerHTML = `<p class="lead">An umbrella is a Bongard problem one floor up: its panels would be problems themselves, sorted by what kind of idea divides them. Hold a few problems (from Explore, a cluster, or a star of the Sky) and the Atlas proposes what they share; rewrite it in your own words and keep it.</p>
<h2>Held</h2>${held.length ? `<div class="strip">${held.map(p => `<a class="mini" href="#bp/${p.id}">${panels(p, 13)}${nm(p.id)}</a>`).join('')}</div>
<div class="umb"><p class="quiet">Proposed, from what they share (${u.shared.map(esc).join(', ') || 'little in common'}):</p>
<label class="sc">Left <input id="ul" value="${esc(u.statement.split(' vs. ')[0])}" style="width:100%"></label>
<label class="sc">Right <input id="ur" value="${esc((u.statement.split(' vs. ')[1] || '').replace(/\.$/, ''))}" style="width:100%"></label>
<label class="sc">Note <textarea id="un" placeholder="Why these belong together; what would not fit"></textarea></label>
${u.alsoUnder.length ? `<p class="quiet">Also under it, by the same core: ${u.alsoUnder.slice(0, 20).map(x => `<a href="#bp/${x}">${nm(x)}</a>`).join(', ')}${u.alsoUnder.length > 20 ? '…' : ''}</p>` : ''}
<div class="bar"><button id="keep">keep this umbrella</button><button id="clear">let go of all</button></div></div>` : '<p class="quiet">Nothing held yet. Press <span class="sc">hold</span> on any problem.</p>'}
<h2>Kept</h2>${kept.length ? kept.map((k, i) => `<div class="cluster"><span class="name">${esc(k.left)}</span> <span class="quiet">vs.</span> <span class="name">${esc(k.right)}</span><p class="quiet">${esc(k.note || '')} · ${k.members.map(x => `<a href="#bp/${x}">${nm(x)}</a>`).join(', ')} · ${esc(k.when)}</p><button data-unkeep="${i}">remove</button></div>`).join('') + `<p><button id="export">export as JSON</button> <span class="quiet">Kept in this browser only, until reader accounts arrive.</span></p>` : '<p class="quiet">None yet.</p>'}
<h2>The encyclopedia's own umbrellas</h2><p class="quiet">${metas.length} problems carry the keyword <i>meta</i>: their panels are themselves Bongard problems, or speak of them.${cpages ? ` Beside them stand ${cpages} concept pages, one umbrella for each concept; open any star in the <a href="#sky">Sky</a> to reach its page.` : ''}</p>
<div class="grid">${metas.map(card).join('')}</div>`;
    wake(view);
    if (held.length) {
      $('#keep').onclick = () => {
        kept.push({ left: $('#ul').value, right: $('#ur').value, note: $('#un').value, members: held.map(p => p.id), shared: u.shared, when: new Date().toISOString().slice(0, 10) });
        store.set('umbrellas', kept); umbrellas();
      };
      $('#clear').onclick = () => { S.held.clear(); updateHeld(); umbrellas(); };
    }
    if ($('#export')) $('#export').onclick = () => download('bongard-umbrellas.json', kept);
  }
  function download(name, obj) {
    // Where downloads are refused (inside some frames), the JSON is also put on the clipboard.
    const text = JSON.stringify(obj, null, 2);
    try { navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* no clipboard */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Frontiers: what is missing, measured.
  function frontiers() {
    const f = C.frontierCounts(S.data.problems), max = Math.max(...f.map(x => x.count));
    view.innerHTML = `<p class="lead">The encyclopedia is a small lit room in a large dark house. Nearly all of it is simple line art, shapes and counting; there is a little colour and texture, a few problems that imagine motion, almost nothing of detailed art, and nothing at all that moves, sounds, or is written in a score. Each empty row below is an invitation: the Forge can begin a problem there.</p>
<div class="front">${f.map(x => `<span>${esc(x.name)}</span><span><span class="barv${x.count ? '' : ' zero'}" style="display:block;width:${x.count ? Math.max(1, x.count / max * 100) : 100}%"></span></span><span class="count">${x.count}</span><span>${['animation', 'notation', 'audio', 'art', 'line'].includes(x.id) ? `<a href="#forge/${x.id}">forge one</a>` : ''}</span><span class="note">${esc(x.note)}</span>`).join('')}</div>
<p class="quiet">Counts are drawn from the problems' own keywords and rules each time this page loads (implied motion, for instance, is the concepts motion, gravity, collision, liquid flow and tumbling, and the keyword physics). The encyclopedia numbers its pages up to BP${S.data.meta.highest}; the Atlas holds ${S.data.problems.filter(p => !C.isPage(p)).length} of its problems (${S.data.meta.drawn || S.data.meta.count} with their panels) and ${S.data.problems.filter(C.isPage).length} of its concept and keyword pages, which these counts leave out.</p>`;
  }

  // Solvers: the programs that have tried, after the notes at notes.fringeling.com/BongardSolvers.
  const SOLVERS = [
    ['Maksimov\u2019s mentored recogniser', 'V. V. Maksimov', 1975, 'Learns from a teacher\u2019s feedback on training sets and solves simplified problems by combinatorial search.', ''],
    ['Copycat and Metacat', 'Douglas Hofstadter and the Fluid Analogies Research Group', 1995, 'Letter-string analogy-makers, not Bongard solvers, whose architecture of codelets and a workspace Phaeaco follows.', 'https://cogsci.indiana.edu/research.html'],
    ['RF4', 'cited with Saito and Nakano', 1996, 'Searches first-order logic formulas over hand-coded descriptions of each problem.', ''],
    ['Phaeaco', 'Harry Foundalis', 2006, 'A cognitive architecture that looks at the pixels and builds its own descriptions; the thesis that brought the problems back into view.', 'https://www.foundalis.com/res/diss_research.html'],
    ['Visual-language solver', 'Depeweg, Rothkopf and J\u00e4kel', 2018, 'A context-free grammar of shapes, Bayesian inference and pragmatic reasoning; solved 35 of 39 target problems.', 'http://arxiv.org/abs/1804.04452'],
    ['Deep Bongard classifier', 'Sergii Kharagorgiev', 2018, 'Treats each problem as a binary classification, with transfer learning from a synthetic dataset of shapes.', 'https://k10v.github.io/2018/02/25/Solving-Bongard-problems-with-deep-learning/'],
  ];
  const READING = [
    ['G\u00f6del, Escher, Bach', 'Douglas Hofstadter, 1979', 'Brought the problems to a wide audience.', 'https://en.wikipedia.org/wiki/G%C3%B6del,_Escher,_Bach'],
    ['Pattern Recognition', 'M. M. Bongard, 1967 (English 1970)', 'The first hundred.', ''],
    ['High-level perception, representation, and analogy', 'Chalmers, French and Hofstadter, 1992', 'Why perception cannot be handed to a solver ready-made.', 'https://doi.org/10.1080/09528139208953747'],
    ['A glimpse at the metaphysics of Bongard problems', 'Alexandre Linhares, 2000', 'What the problems say about concepts.', 'https://doi.org/10.1016/S0004-3702(00)00042-4'],
    ['A rational analysis of rule-based concept learning', 'Goodman et al., 2008', 'The Rational Rules model of concept learning.', 'https://doi.org/10.1080/03640210701802071'],
    ['Index of Bongard problems', 'Harry Foundalis', 'The older catalogue, with rules for invalid problems.', 'https://www.foundalis.com/res/bps/bpidx.htm'],
    ['On Bongard problems and the shape of thought', 'Chris Rybicki, 2025', 'Induction, perceptual vocabulary, and the kinship with ARC.', 'https://rybicki.io/blog/2025/04/05/on-bongard-problems.html'],
    ['ARC-AGI', 'ARC Prize Foundation', 'The Abstraction and Reasoning Corpus and its successors; see the ARC room.', 'https://arcprize.org/arc-agi'],
    ['Bongard solvers', 'notes.fringeling.com', 'The notes this room draws on.', 'https://notes.fringeling.com/BongardSolvers/'],
  ];
  function solvers() {
    const a = (t, h) => h ? `<a href="${esc(h)}">${esc(t)}</a>` : esc(t);
    view.innerHTML = `<p class="lead">Fifty years of machines that tried to see what a person sees: from Maksimov's mentored recogniser to programs that read pixels, grammars of shapes, and deep networks. Each has met some of Bongard's first hundred; none, so far as these notes record, has met the whole encyclopedia. The Atlas's own <a href="#explore">leak check</a> is a humbler cousin: it asks only whether a plain measure would already give a problem away.</p>
<h2>Solvers</h2><div class="front" style="grid-template-columns:minmax(0,14rem) 4rem minmax(0,1fr)">${SOLVERS.map(([n, w, y, d, h]) => `<span>${a(n, h)}</span><span class="count">${y}</span><span>${esc(d)} <span class="quiet">${esc(w)}</span></span>`).join('')}</div>
<h2>Reading</h2><div class="front" style="grid-template-columns:minmax(0,18rem) minmax(0,1fr)">${READING.map(([n, w, d, h]) => `<span>${a(n, h)}</span><span>${esc(d)} <span class="quiet">${esc(w)}</span></span>`).join('')}</div>
<p class="quiet">After <a href="https://notes.fringeling.com/BongardSolvers/">the notes on Bongard solvers</a> at notes.fringeling.com.</p>`;
  }

  // Routing and the shared click handler.
  function route() {
    const h = location.hash.replace(/^#/, '');
    const [tab, arg] = h.split('/');
    if (tab === 'bp') { if (!S.tab) { S.tab = 'explore'; explore(); markTab(); } open(arg); return; }
    detail.hidden = true;
    S.tab = tab || 'explore';
    markTab();
    if (S.tab === 'sky') sky(arg && decodeURIComponent(arg));
    else if (S.tab === 'clusters') clustersView();
    else if (S.tab === 'umbrellas') umbrellas();
    else if (S.tab === 'forge') window.AtlasForge.render(view, { ix: S.ix, data: S.data, medium: arg, panels, chip, wake, leakTable, download, store, skySvg: hot => skySvg(layout(C.conceptGraph(S.ix)), hot) });
    else if (S.tab === 'frontiers') frontiers();
    else if (S.tab === 'arc') window.AtlasARC.render(view, { data: S.data, ix: S.ix, chip, leakTable });
    else if (S.tab === 'solvers') solvers();
    else explore();
    window.scrollTo(0, 0);
  }
  function markTab() { document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === S.tab)); }
  document.addEventListener('click', e => {
    const hold = e.target.closest('[data-hold]');
    if (hold) {
      e.stopPropagation();
      const id = +hold.dataset.hold;
      S.held.has(id) ? S.held.delete(id) : S.held.add(id);
      document.querySelectorAll(`[data-hold="${id}"]`).forEach(b => b.classList.toggle('on', S.held.has(id)));
      updateHeld();
      return;
    }
    if (e.target.closest('[data-close]') || e.target === detail) { close(); return; }
    const adopt = e.target.closest('[data-adopt]');
    if (adopt) {
      const cl = C.clusters(S.ix, S.k)[+adopt.dataset.adopt];
      if (cl) { cl.members.forEach(p => S.held.add(p.id)); updateHeld(); location.hash = '#umbrellas'; }
      return;
    }
    const ha = e.target.closest('[data-holdall]');
    if (ha) { (S.ix.byId.get(+ha.dataset.holdall).members || []).filter(x => S.ix.byId.has(x)).forEach(x => S.held.add(x)); updateHeld(); location.hash = '#umbrellas'; return; }
    const unkeep = e.target.closest('[data-unkeep]');
    if (unkeep) { const k = store.get('umbrellas', []); k.splice(+unkeep.dataset.unkeep, 1); store.set('umbrellas', k); umbrellas(); return; }
    const ex = e.target.closest('[data-explore-concept]');
    if (ex) { S.concept = ex.dataset.exploreConcept; S.q = ''; S.family = ''; }
    const ch = e.target.closest('[data-concept]');
    if (ch && !e.target.closest('.forge')) { location.hash = '#sky/' + encodeURIComponent(ch.dataset.concept); return; }
    const c = e.target.closest('.card');
    if (c && !e.target.closest('a')) { location.hash = '#bp/' + c.dataset.id; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !detail.hidden) close(); });
  window.addEventListener('hashchange', route);

  fetch('data/problems.json').then(r => r.json()).then(d => {
    S.data = d; S.ix = C.buildIndex(d.problems, d.concepts);
    updateHeld(); route();
  }).catch(err => { view.innerHTML = `<p>The encyclopedia did not load (${esc(err.message)}).</p>`; });
})();
