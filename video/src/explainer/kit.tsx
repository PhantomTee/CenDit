import React, { createContext, useContext } from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Video } from "@remotion/media";
import { C, MONO, SANS, sec } from "../theme";
import { Mark } from "../parts";
import script from "./script.json";

export type Line = { id: string; text: string; say?: string; at: number; dur: number };
export type SceneDef = { name: string; from: number; to: number; lines: Line[] };
export const FILM = script as unknown as { total: number; scenes: SceneDef[] };

export const spring = Easing.spring({ damping: 200 });
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const soft = Easing.bezier(0.65, 0, 0.35, 1);

/** What $100 became after a move in percent. */
export const became = (pct: number) => `$${(100 + pct).toFixed(2)}`;
export const row: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" };

const SceneCtx = createContext<SceneDef>(FILM.scenes[0]);
export const SceneProvider = SceneCtx.Provider;

/** Cue points: the frame, counted from the start of the scene, where a sentence starts or ends. */
export function useCues() {
  const s = useContext(SceneCtx);
  const find = (id: string) => {
    const l = s.lines.find((x) => x.id === id);
    if (!l) throw new Error(`No line ${id} in ${s.name}`);
    return l;
  };
  return {
    at: (id: string, plus = 0) => sec(find(id).at - s.from + plus),
    end: (id: string, plus = 0) => sec(find(id).at + find(id).dur - s.from + plus),
  };
}

/** 0 to 1 on a damped spring from a frame. */
export function useIn(at: number, dur = 30) {
  return interpolate(useCurrentFrame(), [at, at + dur], [0, 1], { ...clamp, easing: spring });
}

/** Shows its children between two frames: rises in, and lifts away when the next idea takes over. */
export function Show({ from, to, children, y = 40, style }: { from: number; to?: number; children: React.ReactNode; y?: number; style?: React.CSSProperties }) {
  const f = useCurrentFrame();
  const a = interpolate(f, [from, from + 26], [0, 1], { ...clamp, easing: spring });
  const b = to === undefined ? 0 : interpolate(f, [to - 12, to], [0, 1], { ...clamp, easing: soft });
  if (f < from || (to !== undefined && f > to)) return null;
  return <div style={{ opacity: a * (1 - b), translate: `0 ${(1 - a) * y - b * 24}px`, ...style }}>{children}</div>;
}

/** Full-frame stage above the captions, centred. */
export function Stage({ from = 0, to, children, gap = 40, style }: { from?: number; to?: number; children: React.ReactNode; gap?: number; style?: React.CSSProperties }) {
  return (
    <Show from={from} to={to} style={{ position: "absolute", left: 140, right: 140, top: 150, height: 730, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap, ...style }}>
      {children}
    </Show>
  );
}

export function T({ children, size = 60, weight = 600, color = C.text, style }: { children: React.ReactNode; size?: number; weight?: number; color?: string; style?: React.CSSProperties }) {
  return <div style={{ fontFamily: SANS, fontSize: size, fontWeight: weight, color, letterSpacing: size > 50 ? "-0.03em" : "-0.01em", lineHeight: 1.12, textWrap: "balance", ...style }}>{children}</div>;
}

export function N({ to, from = 0, at, dur = 50, digits = 0, prefix = "", suffix = "", style }: { to: number; from?: number; at: number; dur?: number; digits?: number; prefix?: string; suffix?: string; style?: React.CSSProperties }) {
  const v = interpolate(useCurrentFrame(), [at, at + dur], [from, to], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return <span style={{ fontFamily: MONO, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em", ...style }}>{prefix + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + suffix}</span>;
}

/** Which tool this is, in the corner, so the viewer always knows where they are. */
export function ToolTag({ name, n }: { name: string; n: number }) {
  const p = useIn(14, 24);
  return (
    <div style={{ position: "absolute", left: 140, right: 140, top: 72, display: "flex", alignItems: "center", gap: 18, opacity: p }}>
      <Mark size={44} />
      <T size={40} color={C.signal}>{name}</T>
      <T size={30} weight={500} color={C.quiet} style={{ marginLeft: "auto" }}>Tool {n} of 7</T>
    </div>
  );
}

/** A pretend $100 note. The same object every time money is mentioned, so it needs explaining once. */
export function Note({ value = "$100", tone = "plain", w = 340, label }: { value?: React.ReactNode; tone?: "plain" | "up" | "down"; w?: number; label?: string }) {
  const color = tone === "up" ? C.long : tone === "down" ? C.short : C.text;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <div style={{ width: w, height: w * 0.5, borderRadius: 16, background: C.slab, border: `3px solid ${tone === "plain" ? C.quiet : color}`, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", inset: 10, borderRadius: 9, border: `1px solid ${C.ruleStrong}` }} />
        <span style={{ fontFamily: MONO, fontSize: w * 0.22, fontWeight: 700, color, letterSpacing: "-0.04em" }}>{value}</span>
      </div>
      {label && <T size={30} weight={500} color={C.quiet}>{label}</T>}
    </div>
  );
}

export function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: C.slab, border: `1px solid ${C.ruleStrong}`, borderRadius: 20, padding: "32px 38px", ...style }}>{children}</div>;
}

/** The real site, pushed in on the part being talked about. focus is [scale, x, y] in capture pixels. */
export function Screen({ src, from, rate = 1, focus = [1, 960, 540], pushAt = 20, width = 1300 }: { src: string; from: number; rate?: number; focus?: [number, number, number]; pushAt?: number; width?: number }) {
  const f = useCurrentFrame();
  const h = (width * 9) / 16;
  const [s, fx, fy] = focus;
  const k = width / 1920;
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const tx = lim((960 - fx) * k * s, (width / 2) * (s - 1));
  const ty = lim((540 - fy) * k * s, (h / 2) * (s - 1));
  const p = interpolate(f, [pushAt, pushAt + 55], [0, 1], { ...clamp, easing: spring });
  return (
    <div style={{ width, height: h, borderRadius: 18, overflow: "hidden", border: `1px solid ${C.ruleStrong}`, background: C.slab }}>
      <div style={{ width: "100%", height: "100%", transform: `translate(${tx * p}px, ${ty * p}px) scale(${1 + (s - 1) * p})` }}>
        <Video src={staticFile(src)} trimBefore={Math.round(from * 60)} playbackRate={rate} muted style={{ width: "100%", height: "100%" }} />
      </div>
    </div>
  );
}

/** The sentence being spoken, so the film also works with the sound off. */
export function Captions() {
  const t = useCurrentFrame() / 60;
  const all = FILM.scenes.flatMap((s) => s.lines);
  const i = all.filter((l) => t >= l.at - 0.08).length - 1;
  if (i < 0) return null;
  const l = all[i];
  const gone = Math.min(l.at + l.dur + 0.5, all[i + 1]?.at ?? Infinity);
  if (t > gone) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 56 }}>
      <div style={{ height: 112, display: "flex", alignItems: "center", opacity: interpolate(t, [l.at - 0.08, l.at + 0.08], [0, 1], clamp) }}>
        <T size={42} weight={500} style={{ textAlign: "center", maxWidth: 1480, lineHeight: 1.25 }}>{l.text}</T>
      </div>
    </AbsoluteFill>
  );
}

/** A scene change in the slant of the mark: the next scene is uncovered behind the three bars. */
export const WIPE = 38;
export function SlantReveal({ children }: { children: React.ReactNode }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, WIPE], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.3, 1) });
  const lean = 360; // 1080 * tan(18.43deg)
  const x = -500 + p * (1920 + lean + 500 + 60);
  const bar = (dx: number, color: string) => <polygon points={`${x + dx},0 ${x + dx + 84},0 ${x + dx + 84 - lean},1080 ${x + dx - lean},1080`} fill={color} />;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={f >= WIPE ? undefined : { clipPath: `polygon(0px 0px, ${Math.max(0, x)}px 0px, ${Math.max(0, x - lean)}px 1080px, 0px 1080px)` }}>{children}</AbsoluteFill>
      {f < WIPE && (
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          {bar(0, C.long)}
          {bar(112, "#4979c4")}
          {bar(224, C.signal)}
        </svg>
      )}
    </AbsoluteFill>
  );
}
