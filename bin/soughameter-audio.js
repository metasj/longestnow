// The rolling soughameter, heard: 3-4-5-4-3, nineteen beats a cycle, twice round, at 120 beats a minute.
const fs = require('fs');
const SR = 44100, BEAT = 0.5, BARS = [3, 4, 5, 4, 3], CYCLES = 2, TAIL = 2.5;
const total = CYCLES * 19 * BEAT + TAIL, N = Math.ceil(total * SR);
const out = new Float32Array(N);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const add = (t0, fn, len) => { const a = Math.floor(t0 * SR), n = Math.floor(len * SR); for (let i = 0; i < n && a + i < N; i++) out[a + i] += fn(i / SR); };
// wind: noise low-passed, swelling with the length of each bar (fullest at the five)
let lp = 0, lp2 = 0;
const swell = new Float32Array(N);
let t = 0; for (let c = 0; c < CYCLES; c++) for (const b of BARS) { const a = Math.floor(t * SR), n = Math.floor(b * BEAT * SR); for (let i = 0; i < n; i++) swell[a + i] = 0.25 + 0.75 * ((b - 3) / 2) * Math.sin(Math.PI * i / n) + 0.15 * Math.sin(Math.PI * i / n); t += b * BEAT; }
for (let i = 0; i < N; i++) { lp += 0.02 * (rnd() - lp); lp2 += 0.05 * (lp - lp2); out[i] += lp2 * 1.4 * (swell[i] || Math.max(0, 0.25 * (1 - (i / SR - CYCLES * 9.5) / TAIL))); }
// bowl: one struck tone per bar, A3 C#4 E4 C#4 A3, ringing for the bar
const PITCH = { 3: 220, 4: 277.18, 5: 329.63 };
t = 0;
for (let c = 0; c < CYCLES; c++) for (const [k, b] of BARS.entries()) {
  const f = PITCH[b], last = c === CYCLES - 1 && k === BARS.length - 1, len = b * BEAT + (last ? TAIL : 0.6);
  add(t, s => { const e = Math.exp(-s / (last ? 1.4 : 0.9)) * Math.min(1, s / 0.004); return e * (0.16 * Math.sin(2 * Math.PI * f * s) + 0.06 * Math.sin(2 * Math.PI * f * 2.76 * s + 0.3) * Math.exp(-s / 0.4) + 0.03 * Math.sin(2 * Math.PI * (f + 0.7) * s)); }, len);
  // pulse: a low knock on the bar's first beat, a light tick on the others
  for (let i = 0; i < b; i++) {
    const at = t + i * BEAT;
    if (i === 0) add(at, s => 0.5 * Math.exp(-s / 0.07) * Math.sin(2 * Math.PI * (70 + 60 * Math.exp(-s / 0.03)) * s), 0.35);
    else { let h = 0; add(at, s => { h = 0.6 * h + 0.4 * rnd(); return 0.24 * Math.exp(-s / 0.012) * (rnd() - h); }, 0.08); }
  }
  t += b * BEAT;
}
let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] / peak * 0.85)) * 32767), 44 + i * 2);
fs.writeFileSync(process.argv[2], buf); console.log('seconds', total.toFixed(1));
