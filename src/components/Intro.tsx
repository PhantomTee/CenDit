"use client";

import { useEffect, useRef, useState } from "react";
import { INTRO_KEY } from "@/lib/intro";

/**
 * The Pegasus loader: a winged horse whose wing is the three bars of the site mark. With the wing
 * raised the bars sit exactly as they do in the mark; on the downstroke they fan open.
 *
 * It is in the server HTML, so it is the first thing painted, with the page itself loading underneath.
 * It leaves once the page has loaded, after at least MIN ms on screen and at most MAX ms after it
 * mounts. Any key or tap skips it. It shows once per browser session, and CSS hides it on its own if
 * this script never runs.
 */
const MIN = 1500;
const MAX = 2600;
const EXIT = 900;

export function Intro() {
  const [phase, setPhase] = useState<"fly" | "leave" | "gone">("fly");
  const left = useRef(false);

  useEffect(() => {
    if (document.documentElement.dataset.intro === "seen") {
      setPhase("gone");
      return;
    }
    const timers: number[] = [];
    const leave = () => {
      if (left.current) return;
      left.current = true;
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {
        // Storage is blocked: the loader simply shows again next time.
      }
      setPhase("leave");
      timers.push(window.setTimeout(() => setPhase("gone"), EXIT));
    };

    const painted = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? performance.now();
    const onLoad = () => timers.push(window.setTimeout(leave, Math.max(0, painted + MIN - performance.now())));
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    timers.push(window.setTimeout(leave, MAX));
    window.addEventListener("keydown", leave);
    window.addEventListener("pointerdown", leave);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      left.current = false;
      window.removeEventListener("load", onLoad);
      window.removeEventListener("keydown", leave);
      window.removeEventListener("pointerdown", leave);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div className={`intro${phase === "leave" ? " intro-leave" : ""}`} aria-hidden="true">
      <div className="intro-sheet">
        <i />
        <i />
        <i />
      </div>
      <div className="intro-track" />
      <div className="intro-fly">
        <svg viewBox="0 0 400 300" focusable="false">
          <g className="in-fig">
            <g className="in-far">
              <Leg kind="hind" />
              <Leg kind="fore" />
            </g>
            <g className="in-near">
              <path className="in-tail" d="M134 142C112 134 92 142 74 166 62 182 50 188 34 188 54 204 82 198 98 180 108 168 118 164 130 164Z" />
              <path d="M214 138C190 148 168 134 146 136 126 138 116 154 121 172 126 188 144 196 162 190 184 194 212 202 240 197 256 193 264 182 264 168L250 140Z" />
              <g className="in-neck">
                <path d="M206 142C230 130 246 96 270 74L275 55 285 71C297 78 311 93 325 108 331 115 328 123 320 123L309 121C301 115 293 113 287 117 280 124 276 142 266 168 258 186 226 180 206 142Z" />
                <path d="M262 74L246 66 250 82 230 78 238 96 216 98 228 112 204 120 222 130 240 112 256 88Z" />
              </g>
              <Leg kind="hind" />
              <Leg kind="fore" />
            </g>
            <g transform="translate(104 20) scale(7.5)">
              <path className="in-bar in-bar1" d="M2 18L6 6h3.4L5.4 18z" />
              <path className="in-bar in-bar2" d="M7.4 18L11.4 2h3.4l-4 16z" />
              <path className="in-bar in-bar3" d="M12.8 18l2.6-9H19l-2.6 9z" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

/** One leg in two parts, so the joint bends through the gallop. */
function Leg({ kind }: { kind: "hind" | "fore" }) {
  return kind === "hind" ? (
    <g className="in-hip">
      <path d="M122 158L168 160 150 226 136 224Z" />
      <path className="in-hock" d="M135 217L150 217 145 264 152 275 135 275 136 264Z" />
    </g>
  ) : (
    <g className="in-shoulder">
      <path d="M224 170L258 168 248 224 235 224Z" />
      <path className="in-knee" d="M235 217L248 217 244 262 251 273 235 273 237 262Z" />
    </g>
  );
}
