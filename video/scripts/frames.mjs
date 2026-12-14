// Renders chosen frames of the film as PNGs to check shots without a full render.
// Usage: node scripts/frames.mjs 120 340 ...   (frames at 60 fps; output in out/frames)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const frames = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));
const outDir = join(root, "out", "frames");
mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts"), publicDir: join(root, "capture", "out") });
const composition = await selectComposition({ serveUrl, id: "Promo" });
for (const frame of frames) {
  const output = join(outDir, `f${String(frame).padStart(5, "0")}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale: 0.5 });
  console.log("frame", frame, "->", output);
}
