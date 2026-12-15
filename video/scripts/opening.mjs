// The sound under the opening loader, synthesised from code: three hoofbeats to a stride, a soft
// wingbeat on each downstroke, and a whoosh as the Pegasus flies off and the wipe crosses the frame.
// Timed to src/Opening.tsx. Writes capture/out/audio/opening.wav (48 kHz stereo).
//   node scripts/opening.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SR = 48000, DUR = 3.6, N = Math.round(SR * DUR), BEAT = 0.6, LEAVE = 2.1;
const L = new Float32Array(N), R = new Float32Array(N);
let seed = 777;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;
const lp = () => { let a = 0, b = 0; return (x, fc) => { const k = 1 - Math.exp((-2 * Math.PI * fc) / SR); a += k * (x - a); b += k * (a - b); return b; }; };

function hoof(t0, amp, pan) {
  const f = lp();
  let ph = 0;
  for (let i = Math.round(t0 * SR), k = 0; k < 0.2 * SR && i < N; i++, k++) {
    const d = k / SR;
    ph += (62 + 130 * Math.exp(-d / 0.012)) / SR;
    const x = (Math.sin(2 * Math.PI * ph) * Math.exp(-d / 0.05) * 0.7 + f(noise(), 2200) * Math.exp(-d / 0.018) * 1.1) * amp;
    L[i] += x * (1 - pan); R[i] += x * pan;
  }
}
function air(t0, t1, peak, amp, from, to, panFrom = 0.5, panTo = 0.5) {
  const a = lp(), b = lp();
  for (let i = Math.round(t0 * SR); i < t1 * SR && i < N; i++) {
    const t = i / SR, u = (t - t0) / (t1 - t0);
    const e = t < peak ? (t - t0) / (peak - t0) : 1 - (t - peak) / (t1 - peak);
    const n = noise(), fc = from + (to - from) * u;
    const x = (a(n, fc) - b(n, fc * 0.35)) * e * e * amp, pan = panFrom + (panTo - panFrom) * u;
    L[i] += x * (1 - pan); R[i] += x * pan;
  }
}
// The feet gather at mid stride, so the beats fall just after it. They fade as the horse takes off.
for (let s = 0; s * BEAT < LEAVE + 0.3; s++) {
  const t = s * BEAT, far = t > LEAVE - 0.35 ? 0.5 : 1;
  hoof(t + 0.2, 0.55 * far, 0.42); hoof(t + 0.3, 0.7 * far, 0.5); hoof(t + 0.41, 0.9 * far, 0.58);
  air(t + 0.02, t + 0.34, t + 0.16, 0.7, 500, 1300);
}
air(LEAVE - 0.15, LEAVE + 0.95, LEAVE + 0.45, 3.2, 500, 5200, 0.3, 0.8);

let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.8 / peak, out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVEfmt ", 8);
out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  out.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4);
  out.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4);
}
const dir = join(root, "capture", "out", "audio");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "opening.wav"), out);
console.log(`opening.wav written, ${DUR}s`);
