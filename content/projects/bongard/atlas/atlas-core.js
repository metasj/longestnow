// Bongard Atlas core: the reckoning beneath the pictures. No page, no drawing; only problems, concepts and
// the measures between them, so that the browser and the tests (test/bongard.test.js) share one mind.
// Names (docs/glossary.md): Families, Kinship, Clusters, Umbrella, Tag well, Placement, Leak check, Frontiers.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.AtlasCore = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // The encyclopedia's own pages for a concept or a keyword are problems over problems, not puzzles to solve.
  const isPage = p => p.kind === 'concept' || p.kind === 'keyword';

  // Families: the dozen great rooms of the concept house. Each concept of the encyclopedia is shelved in the
  // first room whose pattern it answers to; what answers to none waits in the hall ("other").
  const FAMILIES = [
    { id: 'meta', name: 'Self-reference and meta', re: /self-reference|recursion|bongard_problem|bp_solution|same_concept|convey_enough|categorization|true_false|impossible|specificity/ },
    { id: 'number', name: 'Number and counting', re: /^\d|^(zero|one|two|three|four|five)$|number|count|numerosity|even|odd|prime|multiple|square_number|sum|product|addition|subtraction|division|fraction|ratio|percentage|quantity|more|fewer|less|greater|lesser|exponential|infinity|finite|average|variance|proportional|half|^most$|^plus$|dimensionality/ },
    { id: 'size', name: 'Size and measure', re: /size|big|large|small|length|area|perimeter|larger|smaller|elongated|increasing|decreasing|speed|distance/ },
    { id: 'shape', name: 'Shape and form', re: /triangle|square|circle|shape|convex|concave|angle|acute|cusp|notch|indentation|protrusion|neck|hole|gear|arrow|cube|3d|dot|curved_straight|wave|knot|loop|extra_part|missing_part|simplicity|specific_style/ },
    { id: 'line', name: 'Lines and curves', re: /line|curve|endpoint|slope|tangent|path|crossing|-point|vertex|branch|trunk|maze|stroke|parallel|perpendicular|collinear|cyclic|tracing/ },
    { id: 'place', name: 'Position and direction', re: /position|direction|above|below|left|right|up|down|horizontal|vertical|center|between|diagonal|near|far|close|adjacent|antipodal|coordinate|uppermost|innermost|on_sides|sides_of|border|base|pointing|bounding_box|midpoint|order/ },
    { id: 'topology', name: 'Inside, outside, touching', re: /inside|interior|nesting|connected|overlap|intersection|separat|together|cluster|grouping|entangled|reachable|entrance|closed_open|topolog|wrapping|object_line|coincide|union|belongs|physically_fitting|jigsaw|completed|completeness/ },
    { id: 'fill', name: 'Fill, colour and texture', re: /fill|outline|color|colour|texture|black_white|light_dark|shape_background|background|dither|tiling|tessellation|fractal|pattern|entropy|disorder|contrast|ghost|visual/ },
    { id: 'same', name: 'Sameness and difference', re: /same|similar|identical|analogy|correspondence|permutation|choice|every_other|specific_value|approximately|imperfection|regular_irregular/ },
    { id: 'symmetry', name: 'Symmetry and transformation', re: /symmetr|rotation|rotational|turn|projection|cross_section|net|inversion|transform|rigid/ },
    { id: 'imagined', name: 'Imagined things', re: /imagined|mentally|absence_as_presence|convex_hull|infinite_plane|empty|nothing|existence|exists/ },
    { id: 'motion', name: 'Motion and physics', re: /motion|gravity|collision|liquid|tumbles|acceleration|capture|chess|game/ },
    { id: 'logic', name: 'Logic and operations', re: /logical|^and$|^or$|^xor$|^iff$|^all$|function|graph|inputs|set_|sequence|iteration|local|ordinal|element_wise|decidable|discrete/ },
  ];
  const OTHER = { id: 'other', name: 'Not yet shelved' };
  const famCache = new Map();
  function familyOf(concept) {
    if (famCache.has(concept)) return famCache.get(concept);
    const c = String(concept).toLowerCase();
    const f = FAMILIES.find(f => f.re.test(c)) || OTHER;
    famCache.set(concept, f);
    return f;
  }

  // Words: a small stemmer, enough to let "triangles", "triangular" and "triangle" meet at one door.
  const STOP = new Set('a an the of and or vs versus is are in on to with than each all any not no its it be as at by for from that this which one some more less there their these those both same'.split(' '));
  function stem(w) {
    w = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (w.length > 5) w = w.replace(/(ations?|ness|ments?|ings?|edly|ity|ies|ular|al|ed|es|s)$/, m => m === 'ies' ? 'y' : '');
    return w;
  }
  function words(text) {
    return String(text || '').split(/[^A-Za-z0-9]+/).filter(w => w && !STOP.has(w.toLowerCase())).map(stem).filter(w => w.length > 1);
  }
  const human = c => String(c).replace(/_/g, ' ');

  // Synonyms that the encyclopedia does not spell but a describer will.
  const SYNONYMS = {
    count: ['number', 'counting'], many: ['number', 'more'], few: ['fewer', 'number'], numer: ['number'],
    big: ['big', 'size'], tiny: ['small', 'size'], huge: ['large', 'size'], tall: ['vertical', 'elongated_compact'], wide: ['horizontal', 'elongated_compact'],
    round: ['circle', 'curved_straight'], curvy: ['curved_straight'], straight: ['curved_straight'], bent: ['angle'], corner: ['angle', 'vertex_of_meeting_lines'],
    spin: ['rotational_direction', 'motion'], rotat: ['rotation_required', 'rotational_direction'], move: ['motion', 'imagined_motion'], fall: ['gravity', 'motion'], fast: ['speed', 'motion'], slow: ['speed'],
    animat: ['motion', 'imagined_motion'], frame: ['sequence'], loop: ['loop', 'cyclic_path'],
    black: ['filled', 'color'], white: ['outlined_filled'], solid: ['filled', 'outlined_filled'], hollow: ['outlined_filled'], colour: ['color'], color: ['color'], shade: ['texture', 'light_dark'],
    mirror: ['symmetry', 'symmetry_axis'], symmetric: ['symmetry'], reflect: ['symmetry'],
    insid: ['inside', 'nesting'], contain: ['inside', 'nesting'], nest: ['nesting'], touch: ['overlap', 'together'], cross: ['intersection', 'x-crossing'], overlap: ['overlap'],
    same: ['same', 'same_shape'], differ: ['same_feature'], alike: ['similar'], repeat: ['iteration', 'tiling'], pattern: ['pattern_or_random', 'texture'], random: ['pattern_or_random', 'entropy'],
    note: ['sequence', 'order'], melody: ['sequence', 'increasing', 'decreasing'], rise: ['increasing', 'downward_upward'], fall_: ['decreasing'], ascend: ['increasing', 'downward_upward'], descend: ['decreasing', 'downward_upward'],
    pitch: ['order', 'increasing'], chord: ['element_grouping', 'cluster'], rhythm: ['every_other', 'sequence'], tone: ['specific_value'], loud: ['size_increase_decrease'], quiet: ['size_increase_decrease'],
    face: ['specific_shape', 'imagined_entity'], letter: ['specific_style'], symbol: ['specific_style'], picture: ['specific_style'], art: ['specific_style'], paint: ['texture', 'specific_style'],
    open: ['closed_open'], closed: ['closed_open'], hole: ['hole', 'interior_exterior'], line: ['length_line_or_curve'], dot: ['dot'], point: ['dot', 'imagined_point'],
    itself: ['self-reference'], self: ['self-reference'], recursion: ['recursion'], fractal: ['fractal'],
  };

  // Index: the encyclopedia folded once into the shapes the measures need.
  function buildIndex(problems, conceptInfo) {
    const byId = new Map(problems.map(p => [p.id, p]));
    const conceptCount = new Map(), keywordCount = new Map(), pair = new Map(), docFreq = new Map();
    const feats = new Map();
    for (const p of problems) {
      for (const c of p.concepts) conceptCount.set(c, (conceptCount.get(c) || 0) + 1);
      for (const k of p.keywords) keywordCount.set(k, (keywordCount.get(k) || 0) + 1);
      for (let i = 0; i < p.concepts.length; i++) for (let j = i + 1; j < p.concepts.length; j++) {
        const key = p.concepts[i] < p.concepts[j] ? p.concepts[i] + '\u0001' + p.concepts[j] : p.concepts[j] + '\u0001' + p.concepts[i];
        pair.set(key, (pair.get(key) || 0) + 1);
      }
      const f = featuresOf(p);
      feats.set(p.id, f);
      for (const t of new Set(f)) docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
    const N = problems.length;
    const idf = t => Math.log((N + 1) / ((docFreq.get(t) || 0) + 1)) + 1;
    const vectors = new Map();
    for (const p of problems) vectors.set(p.id, weigh(feats.get(p.id), idf));
    // Concept vocabulary, by stem, for the Tag well.
    const vocab = new Map();
    for (const c of conceptCount.keys()) for (const w of words(human(c))) {
      if (!vocab.has(w)) vocab.set(w, new Set());
      vocab.get(w).add(c);
    }
    // Aliases from the encyclopedia's concept list ("approximately: see imperfection_small"): the alias's
    // words lead to the concept it names.
    const alias = new Map();
    for (const [c, info] of Object.entries(conceptInfo || {})) {
      if (!info || !info.see) continue;
      const to = String(info.see).replace(/ /g, '_');
      alias.set(c, to);
      for (const w of words(human(c))) { if (!vocab.has(w)) vocab.set(w, new Set()); vocab.get(w).add(to); }
    }
    return { problems, byId, conceptCount, keywordCount, pair, idf, vectors, vocab, alias, N };
  }

  // What a problem is made of, for Kinship: its concepts weigh most, then its description, then its keywords
  // (only the telling ones; "traditional" and "finished" say how it was made, not what it is about).
  const QUIET_KEYS = /^(traditional|nice|finished|bongard|allsorted|perfect|precise|preciseworld|notso|easy|hard|help|invalid|experimental|solved|creativeexamples|finishedexamples|contributepairs|left-|right-|stretch|world|stableworld|deformstable|pixelperfect|unstable)/;
  function featuresOf(p) {
    const f = [];
    for (const c of p.concepts) f.push('c:' + c, 'c:' + c, 'f:' + familyOf(c).id);
    for (const w of words(p.left + ' ' + p.right)) f.push('w:' + w);
    for (const k of p.keywords) if (!QUIET_KEYS.test(k)) f.push('k:' + k);
    return f;
  }
  function weigh(feats, idf) {
    const v = new Map();
    for (const t of feats) v.set(t, (v.get(t) || 0) + 1);
    let n = 0;
    for (const [t, x] of v) { const w = x * idf(t); v.set(t, w); n += w * w; }
    n = Math.sqrt(n) || 1;
    for (const [t, x] of v) v.set(t, x / n);
    return v;
  }
  function cosine(a, b) {
    if (a.size > b.size) [a, b] = [b, a];
    let s = 0;
    for (const [t, x] of a) { const y = b.get(t); if (y) s += x * y; }
    return s;
  }

  // Kinship: the nearest problems to any problem or draft, by what they are made of.
  function neighbours(ix, vec, { exclude = [], limit = 8 } = {}) {
    const skip = new Set(exclude);
    const out = [];
    for (const p of ix.problems) {
      if (skip.has(p.id) || isPage(p)) continue;
      const s = cosine(vec, ix.vectors.get(p.id));
      if (s > 0) out.push({ p, s });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, limit);
  }

  // Concept graph: concepts as stars, joined when they keep company more often than chance would allow.
  function conceptGraph(ix, { min = 3, lift = 1.5, maxEdges = 4 } = {}) {
    const nodes = [...ix.conceptCount].filter(([, n]) => n >= min).map(([id, n]) => ({ id, n, family: familyOf(id).id }));
    const keep = new Set(nodes.map(n => n.id));
    const cand = [];
    for (const [key, k] of ix.pair) {
      const [a, b] = key.split('\u0001');
      if (!keep.has(a) || !keep.has(b) || k < 2) continue;
      const na = ix.conceptCount.get(a), nb = ix.conceptCount.get(b);
      const l = (k * ix.N) / (na * nb), j = k / (na + nb - k);
      if (l >= lift && j < 0.999) cand.push({ a, b, k, j, l });
    }
    // Keep each star's strongest few ties, so the sky stays legible.
    cand.sort((x, y) => y.j - x.j);
    const deg = new Map(), edges = [];
    for (const e of cand) {
      if ((deg.get(e.a) || 0) >= maxEdges && (deg.get(e.b) || 0) >= maxEdges) continue;
      deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1);
      edges.push(e);
    }
    return { nodes, edges };
  }

  // Clusters: average-link agglomeration over Kinship. With a few hundred problems this is quick enough to run
  // in the reader's browser each time the slider moves.
  function clusters(ix, k, ids) {
    const list = (ids || ix.problems.filter(p => !isPage(p)).map(p => p.id)).filter(id => ix.vectors.has(id));
    const n = list.length;
    if (!n) return [];
    const sim = new Float32Array(n * n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const s = cosine(ix.vectors.get(list[i]), ix.vectors.get(list[j]));
      sim[i * n + j] = s; sim[j * n + i] = s;
    }
    let groups = list.map((id, i) => ({ members: [i], alive: true }));
    let alive = n;
    // Average link with a lazily refreshed best pair per group.
    const link = (a, b) => {
      let s = 0;
      for (const i of a.members) for (const j of b.members) s += sim[i * n + j];
      return s / (a.members.length * b.members.length);
    };
    const best = groups.map((g, i) => {
      let bj = -1, bs = -1;
      for (let j = 0; j < n; j++) if (j !== i && sim[i * n + j] > bs) { bs = sim[i * n + j]; bj = j; }
      return { j: bj, s: bs };
    });
    while (alive > Math.max(1, k)) {
      let bi = -1, bs = -Infinity;
      for (let i = 0; i < groups.length; i++) if (groups[i].alive && best[i].s > bs) { bs = best[i].s; bi = i; }
      if (bi < 0) break;
      let bj = best[bi].j;
      if (bj < 0 || !groups[bj] || !groups[bj].alive) { refresh(bi); continue; }
      groups[bi].members = groups[bi].members.concat(groups[bj].members);
      groups[bj].alive = false; alive--;
      refresh(bi);
      for (let i = 0; i < groups.length; i++) if (groups[i].alive && (best[i].j === bi || best[i].j === bj)) refresh(i);
    }
    function refresh(i) {
      let bj = -1, bs = -Infinity;
      for (let j = 0; j < groups.length; j++) if (j !== i && groups[j].alive) {
        const s = link(groups[i], groups[j]);
        if (s > bs) { bs = s; bj = j; }
      }
      best[i] = { j: bj, s: bs };
    }
    return groups.filter(g => g.alive).map(g => {
      const members = g.members.map(i => ix.byId.get(list[i]));
      return { members, ...umbrella(ix, members) };
    }).sort((a, b) => b.members.length - a.members.length);
  }

  // Umbrella: what a handful of problems share, said as one higher problem that would hold them all.
  const FAMILY_SAYING = {
    meta: ['the problem looks at itself', 'the problem looks elsewhere'],
    number: ['a count decides', 'the count does not matter'],
    size: ['a measure decides', 'measure is beside the point'],
    shape: ['the kind of shape decides', 'shape is beside the point'],
    line: ['how lines run decides', 'lines are beside the point'],
    place: ['placement or direction decides', 'placement is beside the point'],
    topology: ['how things touch or enclose decides', 'touching is beside the point'],
    fill: ['surface (fill, colour, texture) decides', 'surface is beside the point'],
    same: ['sameness among the parts decides', 'sameness is beside the point'],
    symmetry: ['a symmetry or a turn decides', 'symmetry is beside the point'],
    imagined: ['something unseen but implied decides', 'only what is drawn matters'],
    motion: ['an imagined motion or force decides', 'nothing moves'],
    logic: ['a logical combination decides', 'one plain property decides'],
    other: ['a shared idea decides', 'something else decides'],
  };
  const DIGIT = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
  function umbrella(ix, members) {
    const n = members.length;
    const cc = new Map(), fc = new Map(), wc = new Map();
    for (const p of members) {
      for (const c of new Set(p.concepts)) cc.set(c, (cc.get(c) || 0) + 1);
      for (const f of new Set(p.concepts.map(c => familyOf(c).id))) fc.set(f, (fc.get(f) || 0) + 1);
      for (const w of new Set(words(p.left + ' ' + p.right))) wc.set(w, (wc.get(w) || 0) + 1);
    }
    // Telling concepts: common here, rarer in the whole encyclopedia.
    const telling = [...cc].map(([c, k]) => ({ c, k, score: (k / n) * Math.log(1 + ix.N / (ix.conceptCount.get(c) || 1)) }))
      .filter(x => x.k >= Math.max(2, Math.ceil(n * 0.25)) || n <= 2).filter(x => !(DIGIT[x.c] && cc.has(DIGIT[x.c]))).sort((a, b) => b.score - a.score).slice(0, 5);
    const fams = [...fc].sort((a, b) => b[1] - a[1]);
    const topWords = [...wc].filter(([, k]) => k >= Math.max(2, n * 0.3)).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => w);
    const lead = telling[0] ? familyOf(telling[0].c).id : (fams.length ? fams[0][0] : 'other');
    const shared = telling.filter(t => familyOf(t.c).id === lead).concat(telling.filter(t => familyOf(t.c).id !== lead)).map(t => human(t.c));
    const [yes, no] = FAMILY_SAYING[lead] || FAMILY_SAYING.other;
    const name = shared.length ? shared.slice(0, 2).join(' + ') : (topWords.join(' ') || 'a loose family');
    const statement = `Problems where ${yes}${shared.length ? ` (${shared.slice(0, 3).join(', ')})` : ''} vs. problems where ${no}.`;
    // Coverage: how many other problems of the encyclopedia would fall under the umbrella too.
    const core = telling.slice(0, 2).map(t => t.c);
    const inMembers = new Set(members.map(p => p.id));
    const alsoUnder = core.length ? ix.problems.filter(p => !inMembers.has(p.id) && core.every(c => p.concepts.includes(c))).map(p => p.id) : [];
    return { name, lead, family: (FAMILIES.find(f => f.id === lead) || OTHER).name, shared, words: topWords, statement, alsoUnder };
  }

  // Tag well: from a describer's own sentence to the encyclopedia's words, then to their usual company.
  function suggestTags(ix, text, chosen = [], limit = 12) {
    const score = new Map();
    const add = (c, s, why) => {
      if (!ix.conceptCount.has(c) && !why.startsWith('new')) return;
      const cur = score.get(c) || { c, s: 0, why };
      cur.s += s; score.set(c, cur);
    };
    for (const w of words(text)) {
      for (const c of ix.vocab.get(w) || []) add(c, 3, 'named');
      for (const [k, cs] of Object.entries(SYNONYMS)) if (w.startsWith(k.replace(/_$/, ''))) for (const c of cs) add(c, 2, 'meant');
    }
    // Company: concepts that keep company with what is already chosen or named.
    const seeds = new Set([...chosen, ...[...score.values()].filter(x => x.s >= 3).map(x => x.c)]);
    for (const a of seeds) {
      const na = ix.conceptCount.get(a) || 1;
      for (const [key, k] of ix.pair) {
        const [x, y] = key.split('\u0001');
        const b = x === a ? y : y === a ? x : null;
        if (!b || seeds.has(b)) continue;
        const l = (k * ix.N) / (na * (ix.conceptCount.get(b) || 1));
        if (k >= 2 && l > 2) add(b, Math.min(2, k / na * 3), 'company');
      }
    }
    for (const c of chosen) score.delete(c);
    return [...score.values()].sort((a, b) => b.s - a.s).slice(0, limit).map(x => ({ concept: x.c, why: x.why, family: familyOf(x.c).id }));
  }

  // Placement: where a new problem would stand among the old ones.
  function place(ix, draft) {
    const feats = [];
    for (const c of draft.concepts || []) feats.push('c:' + c, 'c:' + c, 'f:' + familyOf(c).id);
    for (const w of words((draft.left || '') + ' ' + (draft.right || ''))) feats.push('w:' + w);
    const vec = weigh(feats, ix.idf);
    const near = neighbours(ix, vec, { limit: 8 });
    const fams = new Map();
    for (const c of draft.concepts || []) { const f = familyOf(c); fams.set(f.id, f.name); }
    const unknown = (draft.concepts || []).filter(c => !ix.conceptCount.has(c));
    const best = near[0] ? near[0].s : 0;
    const verdict = best > 0.6 ? 'close kin: it may already exist, or be a variant'
      : best > 0.3 ? 'a new branch on a known limb'
      : 'open ground: little in the encyclopedia is near it';
    const frontier = draft.medium && FRONTIERS.find(f => f.id === draft.medium);
    return { near, families: [...fams].map(([id, name]) => ({ id, name })), unknown, verdict, best, frontier: frontier && frontier.count === 0 ? frontier : null };
  }

  // Leak check: does some plain measure, one the setter never meant, already sort the two sides? A good
  // problem has its rule as the only clean door; a leaky one has a side door anyone can walk through.
  function leakCheck(left, right) {
    const names = Object.keys((left[0] || right[0] || {}));
    const out = [];
    for (const name of names) {
      const a = left.map(f => f[name]).filter(Number.isFinite), b = right.map(f => f[name]).filter(Number.isFinite);
      if (a.length < 2 || b.length < 2) continue;
      const vals = [...new Set(a.concat(b))].sort((x, y) => x - y);
      let bestErr = Infinity, bestT = 0, dir = 1;
      for (let i = 0; i <= vals.length; i++) {
        const t = i === 0 ? vals[0] - 1 : i === vals.length ? vals[vals.length - 1] + 1 : (vals[i - 1] + vals[i]) / 2;
        const e1 = a.filter(x => x > t).length + b.filter(x => x <= t).length; // left low
        const e2 = a.filter(x => x <= t).length + b.filter(x => x > t).length; // left high
        if (e1 < bestErr) { bestErr = e1; bestT = t; dir = 1; }
        if (e2 < bestErr) { bestErr = e2; bestT = t; dir = -1; }
      }
      const total = a.length + b.length;
      out.push({ name, errors: bestErr, of: total, threshold: bestT, leftIs: dir === 1 ? 'lower' : 'higher', clean: bestErr === 0, near: bestErr === 1 });
    }
    return out.sort((x, y) => x.errors - y.errors);
  }

  // Pixel measures for the Leak check, from a panel's greyscale pixels (0 ink .. 255 paper).
  function pixelFeatures(px, w, h) {
    const ink = new Uint8Array(w * h);
    let n = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = -1, y1 = -1, edge = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[y * w + x] < 128) {
        ink[y * w + x] = 1; n++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) {
      if (x + 1 < w && !ink[y * w + x + 1]) edge++;
      if (y + 1 < h && !ink[(y + 1) * w + x]) edge++;
    }
    const comps = components(ink, w, h, 1);
    // Holes: paper regions that never reach the frame.
    const holes = components(ink, w, h, 0, true);
    const bw = x1 >= x0 ? x1 - x0 + 1 : 0, bh = y1 >= y0 ? y1 - y0 + 1 : 0;
    return {
      'ink': +(n / (w * h)).toFixed(4),
      'pieces': comps,
      'holes': holes,
      'extent': +((bw * bh) / (w * h)).toFixed(4),
      'width/height': bh ? +(bw / bh).toFixed(3) : 0,
      'across': n ? +(sx / n / w).toFixed(3) : 0.5,
      'down': n ? +(sy / n / h).toFixed(3) : 0.5,
      'edge per ink': n ? +(edge / n).toFixed(3) : 0,
    };
  }
  function components(ink, w, h, want, interiorOnly) {
    const seen = new Uint8Array(w * h);
    let count = 0;
    const stack = [];
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || ink[i] !== want) continue;
      let touches = false, size = 0;
      stack.push(i); seen[i] = 1;
      while (stack.length) {
        const j = stack.pop(); size++;
        const x = j % w, y = (j / w) | 0;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touches = true;
        const nb = [x > 0 && j - 1, x < w - 1 && j + 1, y > 0 && j - w, y < h - 1 && j + w];
        for (const k of nb) if (k !== false && !seen[k] && ink[k] === want) { seen[k] = 1; stack.push(k); }
      }
      if (size < 3) continue; // specks
      if (interiorOnly && touches) continue;
      count++;
    }
    return count;
  }

  // Frontiers: the kinds of media the encyclopedia has scarcely touched. Counts are filled in from the data
  // by frontierCounts(); the zeroes are SJK's observation, and the Atlas checks them each time it loads.
  const FRONTIERS = [
    { id: 'line', name: 'Simple line art', note: 'Shapes, strokes, dots, counting: nearly the whole encyclopedia lives here.', test: p => !p.colour && !/culture|assumesfamiliarity|dithering|noisy|math/.test(p.keywords.join(' ')) },
    { id: 'texture', name: 'Textures, noise and dithering', note: 'Grey made of black and white; fields rather than figures.', test: p => /dithering|noisy/.test(p.keywords.join(' ')) },
    { id: 'symbol', name: 'Symbols and mathematics', note: 'Numerals, diagrams and problems about numbers themselves.', test: p => /math|culture|assumesfamiliarity/.test(p.keywords.join(' ')) },
    { id: 'colour', name: 'Colour', note: 'A handful of problems use colour at all.', test: p => p.colour },
    { id: 'motion', name: 'Implied motion', note: 'Still drawings that ask the eye to imagine a fall, a roll, a flow.', test: p => /motion|gravity|collision|liquid|tumbles/.test(p.concepts.join(' ')) || /physics/.test(p.keywords.join(' ')) },
    { id: 'art', name: 'Detailed art and photographs', note: 'Shading, faces, scenes, brushwork: almost nothing yet.', test: p => /photo|painting|portrait/i.test(p.left + p.right) },
    { id: 'animation', name: 'Animation', note: 'Panels that move: no problem yet.', test: () => false },
    { id: 'notation', name: 'Music and other notation', note: 'Staves, scores, dance notation, chess diagrams, code: none yet.', test: p => /\b(staff|stave|musical|score|notation)\b/i.test(p.left + p.right) },
    { id: 'audio', name: 'Sound', note: 'Panels you hear rather than see: none yet.', test: () => false },
    { id: 'other', name: 'Text, touch, time, smell…', note: 'Every other medium a sorter could sort.', test: () => false },
  ];
  function frontierCounts(problems) {
    const real = problems.filter(p => !isPage(p));
    return FRONTIERS.map(f => ({ ...f, count: real.filter(f.test).length }));
  }

  return { FAMILIES, OTHER, isPage, familyOf, stem, words, human, buildIndex, featuresOf, cosine, neighbours, conceptGraph, clusters, umbrella, suggestTags, place, leakCheck, pixelFeatures, FRONTIERS, frontierCounts };
});
