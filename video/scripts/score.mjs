// The promo's music, synthesised from code and cut to the film's shot list:
// an A minor pulse under the opening question, a hit on the Pegasus reveal and
// on each cut, a groove from the first tool on, a break into the daily recap and
// a resolve on the end card. Writes capture/out/audio/score.wav (48 kHz stereo, 90 s).
//   node scripts/score.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SR = 48000;
const DUR = 90;
const N = SR * DUR;
const BEAT = 0.5; // 120 bpm

const bus = () => new Float32Array(N);
const pad = bus(), arp = bus(), bass = bus(), drums = bus(), fx = bus(), sc = new Float32Array(N).fill(1);
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const at = (t) => Math.round(t * SR);

// Deterministic noise, so every render is the same.
let seed = 12345;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;

// Zero-delay state-variable filter.
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, fc, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(fc, SR * 0.45)) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return { lp: v2, bp: v1, hp: x - k * v1 - v2 };
  };
}
const blep = (p, dt) => (p < dt ? ((p /= dt), p + p - p * p - 1) : p > 1 - dt ? ((p = (p - 1) / dt), p * p + p + p + 1) : 0);

// ---------- arrangement ----------
const AM = [57, 60, 64], F = [53, 57, 60], CM = [55, 60, 64], G = [55, 59, 62];
const PROG = [AM, F, CM, G];
const chordAt = (t) => (t < 10.5 ? AM : PROG[Math.floor((t - 10.5) / 4) % 4]);
const drumsOn = (t) => (t >= 10.5 && t < 64.2) || (t >= 66 && t < 84);
const fullGroove = (t) => (t >= 15.8 && t < 64.2) || (t >= 66 && t < 84);
const padCut = (t) =>
  t < 5.2 ? 380 + 60 * t : t < 10.5 ? 1400 : t < 15.8 ? 1100 : t < 45.2 ? 1700 : t < 84 ? 2300 : Math.max(300, 2300 - (t - 84) * 330);
const padGain = (t) => (t < 1 ? t : t > 86 ? Math.max(0, (90 - t) / 4) : 1);

// ---------- pads: two detuned saws per note, chord by chord ----------
const segs = [{ s: 0, e: 10.5, c: AM }];
for (let s = 10.5; s < 84; s += 4) segs.push({ s, e: Math.min(s + 4, 84), c: chordAt(s) });
segs.push({ s: 84, e: 90, c: AM });
for (const { s, e, c } of segs) {
  for (const m of [...c, c[0] - 12]) {
    for (const det of [-0.07, 0.07]) {
      const f = mtof(m + det), dt = f / SR, flt = svf();
      let p = (noise() + 1) / 2;
      const end = Math.min(N, at(e + 0.9));
      for (let i = at(s); i < end; i++) {
        const t = i / SR;
        const env = Math.min(1, (t - s) / 0.45) * (t > e ? Math.max(0, 1 - (t - e) / 0.9) : 1);
        p += dt; if (p >= 1) p -= 1;
        const x = 2 * p - 1 - blep(p, dt);
        pad[i] += flt(x, padCut(t), 0.8).lp * env * padGain(t) * 0.05;
      }
    }
  }
}

// ---------- kick, snare, hats ----------
const kicks = [];
function kick(t0, amp = 1) {
  kicks.push(t0);
  let ph = 0;
  for (let i = at(t0), k = 0; k < at(0.45) && i < N; i++, k++) {
    const d = k / SR;
    ph += (46 + 120 * Math.exp(-d / 0.028)) / SR;
    drums[i] += Math.sin(2 * Math.PI * ph) * Math.exp(-d / 0.2) * 0.55 * amp + (d < 0.004 ? noise() * 0.12 * amp : 0);
  }
}
function snare(t0, amp = 1) {
  const flt = svf();
  for (let i = at(t0), k = 0; k < at(0.25) && i < N; i++, k++) {
    const d = k / SR;
    const n = flt(noise(), 1900, 0.9).bp * Math.exp(-d / 0.09);
    const tone = Math.sin(2 * Math.PI * 185 * d) * Math.exp(-d / 0.05);
    drums[i] += (n * 0.35 + tone * 0.12) * amp;
    fx[i] += n * 0.08 * amp;
  }
}
function hat(t0, amp = 1, len = 0.028) {
  const flt = svf();
  for (let i = at(t0), k = 0; k < at(len * 4) && i < N; i++, k++) {
    drums[i] += flt(noise(), 8000, 0.7).hp * Math.exp(-k / SR / len) * 0.09 * amp;
  }
}
for (let t = 0; t < 84; t += BEAT / 2) {
  const beat = Math.round(t / BEAT * 2) / 2;
  const onBeat = Number.isInteger(beat);
  if (t >= 1.5 && t < 5 && !onBeat) hat(t, 0.45); // the intro clock
  if (!drumsOn(t)) continue;
  const inBar = beat % 2;
  if (fullGroove(t)) {
    if (onBeat) kick(t);
    if (onBeat && inBar === 1 && t >= 34) snare(t);
    if (!onBeat) hat(t, 1, 0.04);
    if (t >= 49) hat(t + BEAT / 4, 0.45);
  } else {
    if (onBeat && inBar === 0) kick(t, 0.85);
    if (!onBeat) hat(t, 0.6);
  }
}
// Sidechain: pads and bass duck under each kick.
for (const t0 of kicks) {
  for (let i = at(t0), k = 0; k < at(0.35) && i < N; i++, k++) sc[i] = Math.min(sc[i], 1 - 0.55 * Math.exp(-k / SR / 0.11));
}

// ---------- bass: eighths on the root ----------
for (let t = 1; t < 84; t += BEAT / 2) {
  if (t < 10.5 && Math.round(t * 4) % 2 !== 0) continue; // quarters in the intro
  if (t >= 4.6 && t < 5.2) continue;
  if (t >= 64.2 && t < 66) continue;
  const root = chordAt(t)[0] - 24, f = mtof(root), dt = f / SR, flt = svf();
  const amp = t < 5.2 ? 0.5 : t < 15.8 ? 0.8 : 1;
  let p = 0, s = 0;
  for (let i = at(t), k = 0; k < at(0.24) && i < N; i++, k++) {
    const d = k / SR;
    p += dt; if (p >= 1) p -= 1;
    s += f / SR;
    const x = 0.6 * (2 * p - 1 - blep(p, dt)) + Math.sin(2 * Math.PI * s);
    bass[i] += flt(x, 220 + 900 * Math.exp(-d / 0.05), 1.1).lp * Math.min(1, d / 0.004) * Math.exp(-d / 0.16) * 0.22 * amp;
  }
}

// ---------- arp: sixteenth plucks through the chord ----------
const ORDER = [0, 1, 2, 3, 2, 1, 3, 2];
let step = 0;
for (let t = 5.2; t < 88; t += BEAT / 4, step++) {
  if (t >= 64.2 && t < 64.7) continue;
  const c = chordAt(t), tones = [c[0] + 12, c[1] + 12, c[2] + 12, c[0] + 24];
  const f = mtof(tones[ORDER[step % 8]]), dt = f / SR, flt = svf();
  const amp = (t < 10.5 ? 0.35 : t < 15.8 ? 0.55 : t < 45.2 ? 0.75 : t < 84 ? 0.9 : 0.9 * (88 - t) / 4) * (step % 4 === 0 ? 1 : 0.75);
  let p = 0;
  for (let i = at(t), k = 0; k < at(0.3) && i < N; i++, k++) {
    const d = k / SR;
    p += dt; if (p >= 1) p -= 1;
    let q = p + 0.5; if (q >= 1) q -= 1;
    const x = (2 * p - 1 - blep(p, dt)) - (2 * q - 1 - blep(q, dt));
    arp[i] += flt(x, 400 + 3400 * Math.exp(-d / 0.07), 1.2).lp * Math.exp(-d / 0.16) * 0.07 * amp;
  }
}

// ---------- effects: drop, booms, risers, whooshes ----------
function boom(t0, amp = 1) {
  let ph = 0;
  const flt = svf();
  for (let i = at(t0), k = 0; k < at(1.6) && i < N; i++, k++) {
    const d = k / SR;
    ph += (38 + 70 * Math.exp(-d / 0.08)) / SR;
    fx[i] += (Math.sin(2 * Math.PI * ph) * Math.exp(-d / 0.55) * 0.6 + flt(noise(), 900, 0.6).lp * Math.exp(-d / 0.18) * 0.35) * amp;
  }
}
function riser(t0, t1, amp = 1) {
  const flt = svf();
  for (let i = at(t0); i < at(t1) && i < N; i++) {
    const u = (i / SR - t0) / (t1 - t0);
    fx[i] += flt(noise(), 300 * 20 ** u, 2.5).bp * u * u * 0.3 * amp;
  }
}
function whoosh(tc, amp = 1) {
  const flt = svf(), t0 = tc - 0.35, t1 = tc + 0.25;
  for (let i = at(t0); i < at(t1) && i < N; i++) {
    const t = i / SR, u = t < tc ? (t - t0) / 0.35 : 1 - (t - tc) / 0.25;
    fx[i] += flt(noise(), 700 + 4000 * u, 1.4).bp * u * u * 0.22 * amp;
  }
}
// A falling tone under the end of the opening question.
{
  let ph = 0;
  for (let i = at(3.4), k = 0; k < at(1.5); i++, k++) {
    const d = k / SR;
    ph += (880 * Math.pow(110 / 880, Math.min(1, d / 1.4))) / SR;
    fx[i] += Math.sin(2 * Math.PI * ph) * Math.min(1, d / 0.02) * (1 - d / 1.5) * 0.12;
  }
}
riser(4.0, 5.2); boom(5.2, 1.1);
riser(9.6, 10.5, 0.6); boom(10.5, 0.7);
for (const t of [25.2, 35.6, 54.7, 70.5, 79]) whoosh(t);
whoosh(15.8); boom(15.8, 0.8);
whoosh(45.2); boom(45.2, 0.6);
boom(64.2, 1.1);
riser(65.0, 66, 0.7);
riser(82.2, 84); boom(84, 1.2);

// ---------- reverb (Freeverb) and ping-pong delay ----------
function freeverb(input, spread) {
  const s = SR / 44100, out = new Float32Array(N);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((l) => ({ b: new Float32Array(Math.round((l + spread) * s)), i: 0, st: 0 }));
  const aps = [556, 441, 341, 225].map((l) => ({ b: new Float32Array(Math.round((l + spread) * s)), i: 0 }));
  for (let n = 0; n < N; n++) {
    const x = input[n] * 0.015;
    let y = 0;
    for (const c of combs) {
      const o = c.b[c.i];
      c.st = o * 0.72 + c.st * 0.28;
      c.b[c.i] = x + c.st * 0.86;
      if (++c.i >= c.b.length) c.i = 0;
      y += o;
    }
    for (const a of aps) {
      const o = a.b[a.i];
      a.b[a.i] = y + o * 0.5;
      if (++a.i >= a.b.length) a.i = 0;
      y = o - y;
    }
    out[n] = y;
  }
  return out;
}
const send = bus();
for (let i = 0; i < N; i++) send[i] = pad[i] * 0.9 + arp[i] * 0.5 + fx[i] * 0.8 + drums[i] * 0.06;
const revL = freeverb(send, 0), revR = freeverb(send, 23);
const D = at(0.375), dl = new Float32Array(N), dr = new Float32Array(N);
for (let i = 0; i < N; i++) {
  dl[i] = arp[i] + (i >= D ? dr[i - D] * 0.38 : 0);
  dr[i] = i >= D ? dl[i - D] : 0;
}

// ---------- mix and write ----------
const L = new Float32Array(N), R = new Float32Array(N);
let peak = 0;
for (let i = 0; i < N; i++) {
  const dry = pad[i] * sc[i] + bass[i] * sc[i] + drums[i] + fx[i];
  L[i] = Math.tanh((dry + arp[i] * 0.8 + dl[i] * 0.25 + revL[i] * 1.4) * 1.3);
  R[i] = Math.tanh((dry + arp[i] * 0.8 + dr[i] * 0.35 + revR[i] * 1.4) * 1.3);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const g = 0.89 / peak, out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVEfmt ", 8);
out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  out.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4);
  out.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4);
}
const dir = join(root, "capture", "out", "audio");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "score.wav"), out);
console.log(`score.wav written, ${DUR}s, peak gain ${g.toFixed(2)}`);
