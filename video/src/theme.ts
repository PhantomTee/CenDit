import { Easing } from "remotion";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

export const SANS = loadGeist("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
export const MONO = loadMono("normal", { weights: ["400", "500", "700"], subsets: ["latin"] }).fontFamily;

/** The product's dark tokens. Green and red only ever mean long/rising/Pass and short/falling/Fail. */
export const C = {
  ink: "#111214",
  slab: "#191a1d",
  rule: "#2a2c31",
  ruleStrong: "#3a3d44",
  text: "#ecedef",
  quiet: "#92969e",
  long: "#2bd48b",
  short: "#ff5a5f",
  signal: "#5b9bff",
  pass: "#8fd9b6",
  caution: "#f2c46d",
  fail: "#f59aa6",
};

export const FPS = 60;
export const sec = (s: number) => Math.round(s * FPS);

/** Every camera and type move eases out on this curve. Nothing is linear. */
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const num = { fontFamily: MONO, fontVariantNumeric: "tabular-nums" } as const;
