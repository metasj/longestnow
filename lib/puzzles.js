'use strict';
// Puzzles: a small picture with one right place to click.
//
// Every kind returns the same thing: a question, an SVG, and the point that answers it.
// The service never stores a puzzle. The answer travels with the picture, sealed so that
// only the service can read it; a correct click earns a short-lived pass that a comment
// must carry.
const crypto = require('crypto');

const WIDTH = 240;
const HEIGHT = 58; // a short strip: these are meant to feel like sparklines, not like tests

// ---- randomness: real for the service, seeded for reproducible samples and tests ----

const secure = () => crypto.randomInt(2 ** 30) / 2 ** 30;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (rnd, low, high) => low + rnd() * (high - low);
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
const n = value => value.toFixed(1);

function shuffled(rnd, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const frame = inner =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" ` +
  `fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

// ---- difficulty ----
//
// Every puzzle reports a level from 1 (a glance) to 6 (a hard look), shown after its question as "(3)".
// The rubric, so that levels mean the same thing across kinds:
//   1  the answer is named outright, or differs from everything else at a glance (a colour, a filled shape)
//   2  one comparison: a shape turned over, a peak that stands well clear of its noise
//   3  the picture must be read: a summit among contours, a mirrored half, a peak that barely clears the noise
//   4  a pattern must be inferred, not seen: a saddle in a flow field; or a small target
//   5  inference plus a small target or low contrast; or turning a shape in the mind
//   6  two of those at once: a turned-and-mirrored shape drawn small, a still point in a gusty flow
// For questions in words: 1 to pick by position, 2 to pick by first letter, 3 to sort alphabetically,
// plus 1 for four words instead of three, and plus 1 where alphabetising has to look past the first letter.
// Each kind varies its own knobs (target size, noise, contrast) so that dealing covers a range.
const TOP = 6;
const clampLevel = level => Math.max(1, Math.min(TOP, Math.round(level)));
const RUBRIC = {
  odd: 'filled vs open diamond 1, flipped triangle 2, mirrored half-disc 3; +1 when the shapes are drawn small',
  cube: 'named colour 1; +1 when a near colour (red/orange, orange/yellow, blue/purple) sits beside it',
  spark: 'peak far above the noise 1, moderately 2, barely 3',
  peak: '3 for reading contours; -1 for a large target, +1 for a small or strongly stretched one',
  saddle: '4 for inferring a flow; +1 for a small target; +1 when the flow is gusty (arrows jostled off true)',
  mirror: 'turned by right angles 4, by any angle 5; +1 when the shapes are drawn small',
  word: 'by position 1, by first letter 2, alphabetical 3; +1 for four words; +1 if alphabetising needs a second letter',
};

// ---- the kinds ----

// Five shapes in a row; one faces the other way.
function odd(rnd) {
  const k = rnd() < 0.3 ? 0.65 : 1; // now and then the shapes are drawn small, which makes a hard family harder
  const families = [
    { level: 2, shapes: [(x, y) => `<path d="M${n(x - 10 * k)} ${n(y + 8 * k)}h${n(20 * k)}l${n(-10 * k)} ${n(-17 * k)}z"/>`, (x, y) => `<path d="M${n(x - 10 * k)} ${n(y - 8 * k)}h${n(20 * k)}l${n(-10 * k)} ${n(17 * k)}z"/>`] },
    { level: 3, shapes: [(x, y) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(10 * k)}"/><path d="M${n(x)} ${n(y - 10 * k)}a${n(10 * k)} ${n(10 * k)} 0 0 0 0 ${n(20 * k)}z" fill="currentColor"/>`,
      (x, y) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(10 * k)}"/><path d="M${n(x)} ${n(y - 10 * k)}a${n(10 * k)} ${n(10 * k)} 0 0 1 0 ${n(20 * k)}z" fill="currentColor"/>`] },
    { level: 1, shapes: [(x, y) => `<path d="M${n(x)} ${n(y - 11 * k)}l${n(10 * k)} ${n(11 * k)}l${n(-10 * k)} ${n(11 * k)}l${n(-10 * k)} ${n(-11 * k)}z"/>`, (x, y) => `<path d="M${n(x)} ${n(y - 11 * k)}l${n(10 * k)} ${n(11 * k)}l${n(-10 * k)} ${n(11 * k)}l${n(-10 * k)} ${n(-11 * k)}z" fill="currentColor"/>`] },
  ];
  const family = pick(rnd, families);
  const [usual, unusual] = shuffled(rnd, family.shapes);
  const answer = Math.floor(rnd() * 5);
  const places = [0, 1, 2, 3, 4].map(i => ({ x: 24 + 48 * i, y: HEIGHT / 2 + between(rnd, -3, 3) }));
  return {
    ask: 'One of these is not like the others. Click it.',
    svg: frame(places.map((p, i) => (i === answer ? unusual : usual)(p.x, p.y)).join('')),
    x: places[answer].x, y: places[answer].y, r: 16,
    level: clampLevel(family.level + (k < 1 ? 1 : 0)),
  };
}

// A contour map with a single summit.
function peak(rnd) {
  const x = between(rnd, 30, WIDTH - 30), y = between(rnd, 14, HEIGHT - 14);
  const stretch = between(rnd, 1.3, 1.9), tilt = between(rnd, 0, Math.PI);
  const phase2 = between(rnd, 0, 6.28), phase3 = between(rnd, 0, 6.28);
  const ring = radius => {
    const points = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 2 * Math.PI;
      const r = radius * (1 + 0.14 * Math.sin(2 * a + phase2) + 0.08 * Math.sin(3 * a + phase3));
      const dx = r * Math.cos(a) * stretch, dy = r * Math.sin(a);
      points.push(`${n(x + dx * Math.cos(tilt) - dy * Math.sin(tilt))} ${n(y + dx * Math.sin(tilt) + dy * Math.cos(tilt))}`);
    }
    return `<path d="M${points.join('L')}Z"/>`;
  };
  const r = pick(rnd, [9, 11, 13]);
  return {
    ask: 'A small map. Click the summit.',
    svg: frame([3, 8, 14, 21, 29, 38, 49, 62, 78, 96, 116].map(ring).join('')),
    x, y, r,
    level: clampLevel(3 + (r === 13 ? -1 : r === 9 ? 1 : 0) + (stretch > 1.75 ? 1 : 0)),
  };
}

// A field of arrows around one saddle: they arrive along one axis and leave along the other.
function saddle(rnd) {
  const sx = between(rnd, 60, WIDTH - 60), sy = between(rnd, 20, HEIGHT - 20);
  const turn = between(rnd, 0, Math.PI), cos = Math.cos(turn), sin = Math.sin(turn);
  const small = rnd() < 0.4;
  const gusty = rnd() < 0.35;   // each arrow jostled up to 25 degrees off true: the pattern must be read through noise
  const arrows = [];
  for (let gx = 10; gx < WIDTH; gx += 20) {
    for (let gy = 7; gy < HEIGHT; gy += 15) {
      const dx = gx - sx, dy = gy - sy;
      if (Math.hypot(dx, dy) < 7) continue;
      const along = cos * dx + sin * dy, across = -sin * dx + cos * dy; // the saddle's own axes
      let fx = cos * along + sin * across, fy = sin * along - cos * across; // out along one, in along the other
      if (gusty) {
        const j = between(rnd, -0.44, 0.44), c = Math.cos(j), s = Math.sin(j);
        [fx, fy] = [fx * c - fy * s, fx * s + fy * c];
      }
      // Arrows shorten toward the still point, as a real flow slows there.
      const reach = Math.min(7, 2.5 + Math.hypot(dx, dy) * 0.11);
      const scale = reach / Math.hypot(fx, fy), ux = fx * scale, uy = fy * scale;
      const tipX = gx + ux, tipY = gy + uy;
      arrows.push(`<path d="M${n(gx - ux)} ${n(gy - uy)}L${n(tipX)} ${n(tipY)}` +
        `M${n(tipX - 0.5 * ux - 0.35 * uy)} ${n(tipY - 0.5 * uy + 0.35 * ux)}L${n(tipX)} ${n(tipY)}L${n(tipX - 0.5 * ux + 0.35 * uy)} ${n(tipY - 0.5 * uy - 0.35 * ux)}"/>`);
    }
  }
  return {
    ask: 'Click the still point, where the arrows meet head-on and part sideways.',
    svg: frame(arrows.join('')),
    x: sx, y: sy, r: small ? 10 : 13,
    level: clampLevel(4 + (small ? 1 : 0) + (gusty ? 1 : 0)),
  };
}

// Five copies of a lopsided glyph, each turned its own way; one has been turned over as well.
// No turn makes a mirror image match the rest, so the answer is never in doubt, but finding it
// means turning each shape in the mind: hard for people at a glance, and harder for a matcher of pictures.
const GLYPH = [[-4, -11], [7, -11], [7, -7], [0, -7], [0, -2], [5, -2], [5, 2], [0, 2], [0, 11], [-4, 11]];   // an F, about its middle
function mirror(rnd) {
  const small = rnd() < 0.5, k = small ? 0.72 : 1;
  const square = rnd() < 0.3;   // turns by right angles only are easier to undo
  const answer = Math.floor(rnd() * 5);
  const places = [0, 1, 2, 3, 4].map(i => ({ x: 24 + 48 * i, y: HEIGHT / 2 + between(rnd, -3, 3) }));
  const used = [];
  const shapes = places.map((p, i) => {
    let turn;
    do turn = square ? Math.floor(rnd() * 4) * Math.PI / 2 : between(rnd, 0, 2 * Math.PI);
    while (!square && used.some(u => Math.abs(Math.atan2(Math.sin(u - turn), Math.cos(u - turn))) < 0.5));   // no two alike enough to compare at a glance
    used.push(turn);
    const flip = i === answer ? -1 : 1, c = Math.cos(turn), s = Math.sin(turn);
    const pts = GLYPH.map(([gx, gy]) => { const x = gx * flip * k, y = gy * k; return `${n(p.x + x * c - y * s)} ${n(p.y + x * s + y * c)}`; });
    return `<path d="M${pts.join('L')}Z" fill="currentColor" fill-opacity="0.25"/>`;
  });
  return {
    ask: 'One of these has been turned over, not just turned around. Click it.',
    svg: frame(shapes.join('')),
    x: places[answer].x, y: places[answer].y, r: 16,
    level: clampLevel((square ? 4 : 5) + (small ? 1 : 0)),
  };
}

// Seven small cubes, each a different colour; one is asked for by name.
const COLOURS = { red: '#c9462f', orange: '#de8126', yellow: '#d8b41a', green: '#3f9150', blue: '#3b70b6', purple: '#7e5ca8', grey: '#8b8b86' };

// Colours easily confused with their neighbours in the row.
const NEAR = { red: ['orange'], orange: ['red', 'yellow'], yellow: ['orange'], blue: ['purple'], purple: ['blue'] };

function cube(rnd) {
  const names = shuffled(rnd, Object.keys(COLOURS));
  const target = pick(rnd, names);
  const w = 9, h = 10;
  let answer;
  const cubes = names.map((name, i) => {
    const x = 21 + 33 * i + between(rnd, -4, 4), y = HEIGHT / 2 - 2 + between(rnd, -10, 10);
    if (name === target) answer = { x, y };
    const top = `M${n(x)} ${n(y - h)}l${w} ${h / 2}l${-w} ${h / 2}l${-w} ${-h / 2}z`;
    const left = `M${n(x - w)} ${n(y - h / 2)}l${w} ${h / 2}v${h}l${-w} ${-h / 2}z`;
    const right = `M${n(x + w)} ${n(y - h / 2)}l${-w} ${h / 2}v${h}l${w} ${-h / 2}z`;
    return `<path d="${top}${left}${right}" fill="${COLOURS[name]}"/>` +
      `<path d="${left}" fill="#000" fill-opacity="0.18" stroke="none"/><path d="${right}" fill="#000" fill-opacity="0.36" stroke="none"/>`;
  });
  const at = names.indexOf(target), near = NEAR[target] || [];
  const crowded = [names[at - 1], names[at + 1]].some(other => near.includes(other));
  return { ask: `Click the ${target} cube.`, svg: frame(cubes.join('')), x: answer.x, y: answer.y + 2, r: 13, level: clampLevel(1 + (crowded ? 1 : 0)) };
}

// A wandering line with one summit, which is as near to a sparkline as a puzzle can come.
function spark(rnd) {
  const top = between(rnd, 30, WIDTH - 30);
  const p1 = between(rnd, 0, 6.28), p2 = between(rnd, 0, 6.28);
  // How far the peak stands above the wander decides how hard it is to see.
  const bump = pick(rnd, [30, 24, 19]), wander = 5;
  const heightAt = x => 42 - wander * (Math.sin(x / 13 + p1) + 0.6 * Math.sin(x / 5.5 + p2)) - bump * Math.exp(-(((x - top) / 9) ** 2));
  const points = [];
  for (let x = 0; x <= WIDTH; x += 4) points.push(`${x} ${n(heightAt(x))}`);
  return { ask: 'Click the highest point of the line.', svg: frame(`<path d="M${points.join('L')}" stroke-width="1.5"/>`), x: top, y: heightAt(top), r: 12, level: bump === 30 ? 1 : bump === 24 ? 2 : 3 };
}

const KINDS = { odd, peak, saddle, cube, spark, mirror };

// For readers who cannot see the pictures: a question answered by typing one word.
const WORDS = ['stone', 'river', 'lamp', 'garden', 'paper', 'window', 'bridge', 'candle', 'orchard', 'harbour', 'ladder', 'meadow', 'needle', 'pebble', 'thimble', 'willow',
  'acorn', 'basket', 'compass', 'feather', 'kettle', 'lantern', 'mitten', 'quill', 'saddle', 'teapot', 'violin', 'walnut'];
const ORDINALS = ['first', 'second', 'third', 'fourth'], NTH = ['1st', '2nd', '3rd', '4th'];

// Three ways of asking, dealt in turn: by position, by first letter, and in alphabetical order.
// `ask` is the whole sentence (read aloud, and shown on hover); `short` is what the puzzle shows, one line
// in the narrow talk column: the word puzzle stays two lines tall, the question and then the answer box.
const PATTERNS = [
  function byPosition(rnd, list) {
    const which = Math.floor(rnd() * list.length);
    return { ask: `Of the words ${list.join(', ')}: type the ${ORDINALS[which]}.`, short: `The ${NTH[which]}: ${list.join(', ')}`, text: list[which], level: 1 };
  },
  function byLetter(rnd, list) {
    // Only letters that begin exactly one of the words, so the answer is never in doubt.
    const firsts = list.map(w => w[0]);
    const unique = list.filter(w => firsts.filter(f => f === w[0]).length === 1);
    if (!unique.length) return null;
    const target = pick(rnd, unique);
    return { ask: `Of the words ${list.join(', ')}: type the one starting “${target[0]}”.`, short: `Starts “${target[0]}”: ${list.join(', ')}`, text: target, level: 2 };
  },
  function alphabetical(rnd, list) {
    const sorted = list.slice().sort();
    const last = rnd() < 0.5;
    const answer = last ? sorted[sorted.length - 1] : sorted[0];
    const runnerUp = last ? sorted[sorted.length - 2] : sorted[1];
    return { ask: `Of the words ${list.join(', ')}: type the ${last ? 'last' : 'first'} alphabetically.`, short: `${last ? 'Last' : 'First'} A–Z: ${list.join(', ')}`, text: answer,
      level: 3 + (answer[0] === runnerUp[0] ? 1 : 0) };
  },
];

let turn = 0;
function word(rnd, pattern) {
  const four = rnd() < 0.3;
  const list = shuffled(rnd, four ? WORDS.filter(w => w.length <= 6) : WORDS).slice(0, four ? 4 : 3);   // four short words fit one line
  const start = pattern ?? (turn++ % PATTERNS.length);
  for (let i = 0; i < PATTERNS.length; i++) {
    const made = PATTERNS[(start + i) % PATTERNS.length](rnd, list);
    if (made) return { ...made, level: clampLevel(made.level + (four ? 1 : 0)) };
  }
}

// ---- sealing the answer, judging a click, issuing a pass ----

const keyOf = secret => crypto.createHash('sha256').update(secret).digest();
const mac = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex').slice(0, 32);

function seal(secret, data) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

function unseal(secret, token) {
  try {
    const raw = Buffer.from(String(token), 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyOf(secret), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString());
  } catch {
    return null;
  }
}

// A fresh puzzle for a visitor. `sample` is the same picture with its answer in the open, for the static demo.
// Pictures are dealt at random; the word puzzle only when asked for by name.
function sample(rnd = secure, kind) {
  if (kind === 'word') return { kind, ...word(rnd, rnd === secure ? undefined : Math.floor(rnd() * PATTERNS.length)) };
  const name = KINDS[kind] ? kind : pick(rnd, Object.keys(KINDS));
  return { kind: name, ...KINDS[name](rnd) };
}

function deal(secret, { rnd = secure, now = Date.now(), kind } = {}) {
  const { x, y, r, text, ...shown } = sample(rnd, kind);
  return { ...shown, token: seal(secret, { x, y, r, text, iat: now, nonce: crypto.randomBytes(6).toString('hex') }) };
}

const HOUR = 60 * 60 * 1000;

// Was the click on the answer? If so, hand back a pass naming when the puzzle was dealt.
function judge(secret, { token, x, y, text } = {}, now = Date.now()) {
  const answer = unseal(secret, token);
  if (!answer) return { verdict: 'invalid' };
  const typed = typeof answer.text === 'string';
  if (typed ? typeof text !== 'string' : !Number.isFinite(x) || !Number.isFinite(y)) return { verdict: 'invalid' };
  if (now - answer.iat > 2 * HOUR) return { verdict: 'expired' };
  const right = typed ? text.trim().toLowerCase() === answer.text : Math.hypot(x - answer.x, y - answer.y) <= answer.r;
  if (!right) return { verdict: 'miss' };
  const stamp = `${answer.iat}.${answer.nonce}`;
  return { verdict: 'ok', pass: `${stamp}.${mac(secret, stamp)}` };
}

// A pass is good once, for two hours, and not in the first moments after the puzzle was dealt:
// a person reads before commenting, so that gap is itself a cheap check.
function checkPass(secret, pass, now = Date.now(), { minMs = 3000 } = {}) {
  const [iat, nonce, signature] = String(pass || '').split('.');
  if (!signature || signature !== mac(secret, `${iat}.${nonce}`)) return 'invalid';
  if (now - Number(iat) > 2 * HOUR) return 'expired';
  if (now - Number(iat) < minMs) return 'too fast';
  return 'ok';
}

module.exports = { KINDS, WIDTH, HEIGHT, TOP, RUBRIC, PATTERNS, seeded, sample, deal, judge, checkPass };
