// Bongard Atlas, the ARC room: the Abstraction and Reasoning Corpus read as sequences. Each ARC task is a few
// worked steps (an input grid and what it becomes) and a test step to complete. Today a step is a pair; the
// "Longer sequences" part runs a rule for more steps. Names (docs/glossary.md): ARC room, Step, Before and after,
// Longer sequences.
(function () {
  'use strict';
  const C = window.AtlasCore;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const PALETTE = ['#111111', '#0074D9', '#FF4136', '#2ECC40', '#FFDC00', '#AAAAAA', '#F012BE', '#FF851B', '#7FDBFF', '#870C25'];
  // ConceptARC's sixteen groups, and the encyclopedia's words for the same ideas.
  const GROUPS = {
    AboveBelow: ['above_below'], Center: ['center'], CleanUp: ['pattern_or_random', 'imperfection_small'],
    CompleteShape: ['completeness', 'missing_part'], Copy: ['same_shape', 'identical'], Count: ['number', 'counting'],
    ExtendToBoundary: ['bounding_box', 'imagined_line_or_curve'], ExtractObjects: ['cluster', 'feature_cluster'],
    FilledNotFilled: ['outlined_filled', 'filled'], HorizontalVertical: ['horizontal', 'vertical'],
    InsideOutside: ['inside', 'interior_exterior'], MoveToBoundary: ['bounding_box', 'motion'], Order: ['order', 'increasing'],
    SameDifferent: ['same', 'same_feature'], TopBottom2D: ['uppermost_lowermost', 'above_below'], TopBottom3D: ['3d_front_back', 'above_below'],
  };
  const groupOf = id => (/^(.*?)(\d+)$/.exec(id) || [0, id])[1];
  const human = g => g.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1$2').toLowerCase();
  const parse = s => s.split('/').map(r => [...r].map(Number));

  function grid(m, max = 120) {
    const g = typeof m === 'string' ? parse(m) : m, h = g.length, w = g[0].length;
    const cell = Math.max(2, Math.floor(max / Math.max(w, h)));
    const cv = document.createElement('canvas'); cv.width = w * cell; cv.height = h * cell; cv.className = 'grid';
    const x = cv.getContext('2d');
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { x.fillStyle = PALETTE[g[r][c]] || '#000'; x.fillRect(c * cell, r * cell, cell, cell); }
    if (cell >= 6) { x.strokeStyle = 'rgba(128,128,128,0.35)'; x.lineWidth = 1; for (let r = 0; r <= h; r++) { x.beginPath(); x.moveTo(0, r * cell + 0.5); x.lineTo(w * cell, r * cell + 0.5); x.stroke(); } for (let c = 0; c <= w; c++) { x.beginPath(); x.moveTo(c * cell + 0.5, 0); x.lineTo(c * cell + 0.5, h * cell); x.stroke(); } }
    return cv;
  }
  // Grid measures, for the Leak check of Before and after.
  function gridFeatures(s) {
    const g = parse(s), h = g.length, w = g[0].length, count = new Map();
    for (const row of g) for (const v of row) count.set(v, (count.get(v) || 0) + 1);
    const bg = [...count].sort((a, b) => b[1] - a[1])[0][0];
    let cells = 0, mirror = 0;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { if (g[r][c] !== bg) cells++; if (g[r][c] === g[r][w - 1 - c]) mirror++; }
    const seen = new Uint8Array(w * h); let objects = 0;
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || g[(i / w) | 0][i % w] === bg) continue;
      objects++; const st = [i]; seen[i] = 1;
      while (st.length) { const j = st.pop(), y = (j / w) | 0, x = j % w; for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = y + dy, xx = x + dx, k = yy * w + xx; if (yy >= 0 && yy < h && xx >= 0 && xx < w && !seen[k] && g[yy][xx] !== bg) { seen[k] = 1; st.push(k); } } }
    }
    return { 'width': w, 'height': h, 'coloured cells': cells, 'share coloured': +(cells / (w * h)).toFixed(3), 'colours': count.size, 'objects': objects, 'mirror symmetry': +(mirror / (w * h)).toFixed(3) };
  }

  // ---- Longer sequences: one rule, run for several steps ----
  const SEQ = [
    { id: 'fall', name: 'Gravity: every coloured cell falls one row a step', step: g => { const h = g.length, w = g[0].length, n = g.map(r => r.slice()); for (let r = h - 2; r >= 0; r--) for (let c = 0; c < w; c++) if (n[r][c] && !n[r + 1][c]) { n[r + 1][c] = n[r][c]; n[r][c] = 0; } return n; }, seed: r => scatter(r, 8, 8, 7) },
    { id: 'grow', name: 'Growth: each coloured cell spreads to its four neighbours', step: g => g.map((row, r) => row.map((v, c) => v || [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].map(([y, x]) => (g[y] || [])[x] || 0).find(Boolean) || 0)), seed: r => scatter(r, 9, 9, 2) },
    { id: 'turn', name: 'Turning: the grid turns a quarter clockwise', step: g => g[0].map((_, c) => g.map(row => row[c]).reverse()), seed: r => scatter(r, 6, 6, 6) },
    { id: 'life', name: 'Life: Conway\u2019s rule, in one colour', step: g => g.map((row, r) => row.map((v, c) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dy || dx) && (g[r + dy] || [])[c + dx]) n++; return (v && (n === 2 || n === 3)) || (!v && n === 3) ? 3 : 0; })), seed: r => { const g = scatter(r, 10, 10, 0); const sh = [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]]; const y = 1 + Math.floor(r() * 3), x = 1 + Math.floor(r() * 3); sh.forEach(([a, b]) => { g[y + a][x + b] = 3; }); return g; } },
    { id: 'count', name: 'Counting: one more cell each step, in reading order', step: g => { const n = g.map(r => r.slice()); for (let r = 0; r < n.length; r++) for (let c = 0; c < n[0].length; c++) if (!n[r][c]) { n[r][c] = 4; return n; } return n; }, seed: () => Array.from({ length: 4 }, () => Array(5).fill(0)) },
  ];
  function scatter(r, h, w, k) {
    const g = Array.from({ length: h }, () => Array(w).fill(0));
    for (let i = 0; i < k; i++) g[Math.floor(r() * h)][Math.floor(r() * w)] = 1 + Math.floor(r() * 8);
    return g;
  }

  const cache = {};
  const load = which => cache[which] || (cache[which] = fetch(`data/arc-${which}.json`).then(r => r.json()));
  const state = { which: 'concept', group: '', task: '', seq: 'fall', steps: 4, seed: 7 };

  function render(view, X) {
    view.innerHTML = `<p class="lead">ARC, the Abstraction and Reasoning Corpus, is Bongard's younger cousin: where a Bongard problem asks what sorts twelve pictures into two kinds, an ARC task shows a few worked steps (a grid, and what it becomes) and asks for the next. A Bongard rule is a category; an ARC rule is a function (the distinction is drawn in <a href="https://rybicki.io/blog/2025/04/05/on-bongard-problems.html">Chris Rybicki's essay</a>). Every ARC task today is a sequence of one step; the last part of this room lets a rule run for more.</p>
<div class="bar"><button data-which="concept" class="${state.which === 'concept' ? 'on' : ''}" title="ConceptARC: 160 tasks in 16 concept groups">ConceptARC</button><button data-which="training" class="${state.which === 'training' ? 'on' : ''}" title="The ARC-AGI-1 public training set: 400 tasks">ARC-AGI-1 training</button><span class="count" id="arcn"></span></div>
<div id="arcbody"><p class="quiet">Loading…</p></div>
<h2>Longer sequences</h2><p class="quiet">The same rule, applied again and again: say what comes after the last step shown.</p>
<div class="bar"><select id="seq">${SEQ.map(s => `<option value="${s.id}"${state.seq === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
<label>steps <input type="range" id="steps" min="2" max="7" value="${state.steps}"></label><button id="reseed">redraw</button></div><div id="seqw"></div>`;
    view.querySelectorAll('[data-which]').forEach(b => { b.onclick = () => { state.which = b.dataset.which; state.group = ''; state.task = ''; render(view, X); }; });
    $('#seq').onchange = e => { state.seq = e.target.value; sequence(); };
    $('#steps').oninput = e => { state.steps = +e.target.value; sequence(); };
    $('#reseed').onclick = () => { state.seed = (state.seed * 48271 + 3) % 2147483647; sequence(); };
    sequence();
    load(state.which).then(tasks => body(tasks, X)).catch(err => { $('#arcbody').innerHTML = `<p>The ARC tasks did not load (${esc(err.message)}).</p>`; });
  }

  function body(tasks, X) {
    $('#arcn').textContent = `${tasks.length} tasks`;
    const b = $('#arcbody');
    if (state.which === 'concept') {
      const groups = [...new Set(tasks.map(t => groupOf(t.id)))];
      if (!state.group) state.group = groups[0];
      const kin = cs => X.data.problems.filter(p => !C.isPage(p) && cs.some(c => p.concepts.includes(c))).slice(0, 8);
      b.innerHTML = `<div class="chips" style="margin:0.3rem 0">${groups.map(g => `<span class="chip${g === state.group ? ' on' : ''}" data-group="${g}" title="${esc((GROUPS[g] || []).map(C.human).join(', '))}">${esc(human(g))}</span>`).join('')}</div>
<p>In the encyclopedia's words: ${(GROUPS[state.group] || []).map(c => X.chip(c)).join(' ')} · Bongard kin: ${kin(GROUPS[state.group] || []).map(p => `<a href="#bp/${p.id}" title="${esc(p.left)} vs. ${esc(p.right)}">BP${p.id}</a>`).join(', ') || 'none yet'}.</p>
<div class="bar">${tasks.filter(t => groupOf(t.id) === state.group).sort((a, b) => +a.id.slice(state.group.length) - +b.id.slice(state.group.length)).map(t => `<button data-task="${t.id}" class="${state.task === t.id ? 'on' : ''}">${esc(t.id.replace(state.group, '#'))}</button>`).join('')}</div><div id="task"></div>`;
      b.querySelectorAll('[data-group]').forEach(el => { el.onclick = () => { state.group = el.dataset.group; state.task = ''; body(tasks, X); }; });
    } else {
      b.innerHTML = `<div class="bar"><input type="range" id="tn" min="1" max="${tasks.length}" value="${state.task ? +state.task.split(' ')[1] : 1}" style="flex:1;max-width:30rem"><span id="tl" class="count"></span><button id="tr">any</button></div><div id="task"></div>`;
      const pickN = n => { state.task = tasks[n - 1].id; $('#tl').textContent = state.task; showTask(tasks.find(t => t.id === state.task), X); };
      $('#tn').oninput = e => pickN(+e.target.value);
      $('#tr').onclick = () => { const n = 1 + Math.floor(Math.random() * tasks.length); $('#tn').value = n; pickN(n); };
      pickN(+$('#tn').value);
      return;
    }
    b.querySelectorAll('[data-task]').forEach(el => { el.onclick = () => { state.task = el.dataset.task; body(tasks, X); }; });
    const t = tasks.find(x => x.id === state.task) || tasks.find(x => x.id === state.group + '1') || tasks.find(x => groupOf(x.id) === state.group);
    state.task = t.id;
    b.querySelectorAll('[data-task]').forEach(el => el.classList.toggle('on', el.dataset.task === t.id));
    showTask(t, X);
  }

  function showTask(t, X) {
    const el = $('#task');
    el.innerHTML = `<h3>${esc(t.id)}</h3><div class="steps" id="worked"></div><h3>Test</h3><div class="steps" id="tests"></div>
<div class="bar"><button id="ba" title="Inputs on the left, outputs on the right: is the change itself a Bongard rule?">before and after</button></div><div id="baw"></div>`;
    t.train.forEach(([a, b], i) => step($('#worked'), a, b, `step ${i + 1}`));
    t.test.forEach(([a, b], i) => step($('#tests'), a, b, `test ${i + 1}`, true));
    $('#ba').onclick = () => {
      const ins = t.train.map(p => p[0]).concat(t.test.map(p => p[0])), outs = t.train.map(p => p[1]).concat(t.test.map(p => p[1]));
      const w = $('#baw');
      w.innerHTML = `<p class="quiet">Read as a Bongard problem: every input on the left, every output on the right. What is true of all the outputs and none of the inputs?</p><div class="board"><div class="side" id="bal"></div><div class="divide"></div><div class="side" id="bar"></div></div>`;
      ins.forEach(s => { const d = document.createElement('div'); d.className = 'slot'; d.appendChild(grid(s, 96)); $('#bal').appendChild(d); });
      outs.forEach(s => { const d = document.createElement('div'); d.className = 'slot'; d.appendChild(grid(s, 96)); $('#bar').appendChild(d); });
      w.insertAdjacentHTML('beforeend', X.leakTable(C.leakCheck(ins.map(gridFeatures), outs.map(gridFeatures)), 'grid'));
    };
  }
  function step(where, a, b, label, hide) {
    const row = document.createElement('div'); row.className = 'step';
    row.innerHTML = `<span class="quiet">${label}</span>`;
    row.appendChild(grid(a));
    row.insertAdjacentHTML('beforeend', '<span class="arrow">\u2192</span>');
    const out = document.createElement('span'); out.className = 'out';
    if (hide) { const btn = document.createElement('button'); btn.textContent = 'show'; btn.title = 'What it becomes'; btn.onclick = () => { out.innerHTML = ''; out.appendChild(grid(b)); }; out.appendChild(btn); } else out.appendChild(grid(b));
    row.appendChild(out);
    where.appendChild(row);
  }

  function sequence() {
    const s = SEQ.find(x => x.id === state.seq), r = window.AtlasForge.rng(state.seed);
    let g = s.seed(r);
    const frames = [g];
    for (let i = 0; i < state.steps; i++) { g = s.step(g); frames.push(g); }
    const answer = frames.pop();
    const w = $('#seqw'); w.innerHTML = '<div class="steps seq"></div><p class="quiet">What comes next?</p><div class="trial" id="cands"></div><p class="verdict" id="seqv"></p>';
    const row = $('.seq', w);
    frames.forEach((f, i) => { if (i) row.insertAdjacentHTML('beforeend', '<span class="arrow">\u2192</span>'); row.appendChild(grid(f, 90)); });
    // Two decoys: the last step again, and the answer disturbed.
    const last = frames[frames.length - 1], wrong = answer.map(rr => rr.slice());
    const y = Math.floor(r() * wrong.length), x = Math.floor(r() * wrong[0].length); wrong[y][x] = wrong[y][x] ? 0 : 5;
    const same = (p, q) => JSON.stringify(p) === JSON.stringify(q);
    const cands = [answer, same(last, answer) ? wrong : last, wrong].filter((c, i, a) => a.findIndex(z => same(z, c)) === i).sort(() => r() - 0.5);
    cands.forEach(c => { const d = document.createElement('div'); d.className = 'cand'; d.appendChild(grid(c, 90)); const btn = document.createElement('button'); btn.textContent = 'this one'; btn.onclick = () => { $('#seqv').textContent = same(c, answer) ? 'Yes: the rule, once more.' : 'Not quite; look at the last two steps again.'; }; d.appendChild(btn); $('#cands').appendChild(d); });
  }

  window.AtlasARC = { render, gridFeatures, GROUPS };
})();
