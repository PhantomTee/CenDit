// Quiet music for the explainer, synthesised from code: soft pads, a slow pluck and a light pulse, so
// the voice stays in front. It reads the scene times in src/explainer/script.json and marks each tool
// with a whoosh under the slanted wipe. Writes capture/out/audio/score-explainer.wav (48 kHz stereo).
//   node scripts/score-explainer.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const film = JSON.parse(readFileSync(join(root, "src", "explainer", "script.json"), "utf8"));
const start = (name) => film.scenes.find((s) => s.name === name).from;
const SR = 48000, DUR = film.total, N = Math.ceil(SR * DUR), BEAT = 60 / 92;
const L = new Float32Array(N), R = new Float32Array(N);
const at = (t) => Math.round(t * SR);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 777;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;
const add = (i, v, pan = 0) => {
  if (i < 0 || i >= N) return;
  L[i] += v * (1 - Math.max(0, pan));
  R[i] += v * (1 + Math.min(0, pan));
};

const CHORDS = [[48, 64, 67, 71], [45, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67]];
const BAR = BEAT * 4, pulse = start("How"), end = start("End");

for (let b = 0, t = 0; t < DUR; b++, t += BAR) {
  const c = CHORDS[b % 4];
  // Pads: a few sines per note, slightly apart on each side.
  for (const m of c) {
    for (const [k, amp] of [[1, 1], [2, 0.22], [3, 0.08]]) {
      const f = hz(m) * k, len = BAR + 1.2;
      for (let i = at(t), j = 0; j < len * SR && i < N; i++, j++) {
        const d = j / SR, env = Math.min(1, d / 0.9) * Math.min(1, (len - d) / 1.2) * 0.04 * amp;
        L[i] += Math.sin(2 * Math.PI * f * 0.9985 * d) * env;
        R[i] += Math.sin(2 * Math.PI * f * 1.0015 * d) * env;
      }
    }
  }
  // Pluck in eighths, up through the chord and back, with one echo.
  for (let s = 0; s < 8; s++) {
    const f = hz(c[[1, 2, 3, 2, 1, 3, 2, 3][s]] + 12), t0 = t + (s * BEAT) / 2, pan = s % 2 ? 0.45 : -0.45;
    const amp = (t0 < pulse ? 0.05 : 0.085) * (s % 4 ? 0.75 : 1);
    for (const [late, g] of [[0, 1], [BEAT * 0.75, 0.35]]) {
      for (let i = at(t0 + late), j = 0; j < SR * 0.7; i++, j++) {
        const d = j / SR;
        const tone = Math.sin(2 * Math.PI * f * d) + 0.3 * Math.sin(4 * Math.PI * f * d) * Math.exp(-d / 0.08);
        add(i, tone * Math.min(1, d / 0.003) * Math.exp(-d / 0.2) * amp * g, late ? -pan : pan);
      }
    }
  }
  if (t < pulse || t >= end) continue;
  for (let s = 0; s < 4; s++) {
    const t0 = t + s * BEAT;
    if (s % 2 === 0) {
      // A soft kick and a bass note.
      let ph = 0;
      const low = hz(c[0] - 12);
      for (let i = at(t0), j = 0; j < SR * 0.6; i++, j++) {
        const d = j / SR;
        ph += (44 + 70 * Math.exp(-d / 0.03)) / SR;
        const kick = Math.sin(2 * Math.PI * ph) * Math.exp(-d / 0.16) * 0.24;
        add(i, kick + Math.sin(2 * Math.PI * low * d) * Math.min(1, d / 0.01) * Math.exp(-d / 0.35) * 0.12);
      }
    }
    let last = 0;
    for (let i = at(t0 + BEAT / 2), j = 0; j < SR * 0.08; i++, j++) {
      const n = noise();
      add(i, (n - last) * Math.exp(-j / SR / 0.018) * 0.018, 0.2);
      last = n;
    }
  }
}

// A whoosh as each tool wipes in, centred on the middle of the wipe.
for (const name of ["Portfolio", "Backtest", "Check", "Wrapped", "Play", "Recap", "Talk", "End"]) {
  let lo = 0, slow = 0;
  const len = SR * 0.8;
  for (let i = at(start(name) - 0.1), j = 0; j < len; i++, j++) {
    const u = j / len;
    lo += (0.04 + 0.22 * Math.sin(Math.PI * u)) * (noise() - lo);
    slow += 0.02 * (lo - slow);
    add(i, (lo - slow) * Math.sin(Math.PI * u) ** 2 * 0.3, u * 1.2 - 0.6);
  }
}

let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.8 / peak, out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28);
out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const fade = Math.min(1, i / SR / 1.5, (N - i) / SR / 2.5);
  out.writeInt16LE(Math.round(L[i] * g * fade * 32767), 44 + i * 4);
  out.writeInt16LE(Math.round(R[i] * g * fade * 32767), 46 + i * 4);
}
writeFileSync(join(root, "capture", "out", "audio", "score-explainer.wav"), out);
console.log(`score-explainer.wav written, ${DUR}s`);
