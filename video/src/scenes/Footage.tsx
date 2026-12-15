import React from "react";
import { AbsoluteFill, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import type { Film } from "../data";
import { Caption, Mark, Slab } from "../parts";
import { C, SANS, clamp, easeInOut, easeOut, num } from "../theme";

const fade = (f: number, dur: number, n = 24) => interpolate(f, [0, 10, dur - n, dur], [0, 1, 1, 0], clamp);

/** Shot 5: the dashboard. Push onto the overview tiles, then onto the slope chart, then let the page scroll to the leaderboard. */
export function Dashboard({ film }: { film: Film }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: fade(f, 720) }}>
      <Slab
        src="clips/01-dashboard.mp4"
        trimBefore={72}
        rate={1.4}
        width={1440}
        camera={[
          [50, 1, 0, 0],
          [110, 1.35, 0, 105],
          [200, 1.35, 0, 105],
          [250, 1.22, 0, -66],
          [300, 1.22, 0, -66],
          [350, 1, 0, 0],
        ]}
        dim={interpolate(f, [80, 110, 560, 600], [0, 0.0, 0, 0.35], clamp)}
      />
      <Caption lines={[`${film.n} traders re-scored out of 100.`, `${film.pass} of ${film.n} pass the audit.`]} at={70} gap={36} out={330} />
      <Caption lines={["Rank by return, or rank by trust.", "One toggle re-sorts the leaderboard."]} at={420} gap={36} out={690} />
    </AbsoluteFill>
  );
}

/** Shot 6: the faller's receipt. Each downgrade reason is pulled out of the page into its own label. */
export function Receipt({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const reasons = film.fall.reasons.slice(0, 4);
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: fade(f, 600) }}>
      <Slab src="clips/02-receipt.mp4" trimBefore={750} rate={1.25} width={1280} style={{ transform: "translateX(-230px)" }} camera={[[0, 1, 0, 0], [200, 1.18, 0, 60], [560, 1.1, 0, -40]]} />
      <div style={{ position: "absolute", left: 1450, top: 220, display: "flex", flexDirection: "column", gap: 22 }}>
        {reasons.map((r, i) => {
          const at = 110 + i * 34;
          const p = interpolate(f, [at, at + 30], [0, 1], { ...clamp, easing: easeOut });
          return (
            <div
              key={r}
              style={{
                transform: `translateX(${(1 - p) * -260}px) scale(${0.9 + 0.1 * p})`,
                opacity: p,
                padding: "16px 22px",
                background: C.slab,
                border: `1px solid ${C.ruleStrong}`,
                borderLeft: `4px solid ${C.short}`,
                borderRadius: 10,
                fontFamily: SANS,
                fontSize: 28,
                fontWeight: 600,
                color: C.text,
                whiteSpace: "nowrap",
              }}
            >
              {r}
            </div>
          );
        })}
      </div>
      <Caption lines={["Every downgrade has a receipt.", `${film.fall.name}: ${film.fall.score.toFixed(1)} of 100, ${film.fall.band}. Linked to the original posts.`]} at={40} gap={40} out={560} />
    </AbsoluteFill>
  );
}

/** Shot 7: the Audit Card flips out of the receipt and lands in a plain, unbranded post frame. */
export function Card({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const flip = interpolate(f, [6, 62], [180, 0], { ...clamp, easing: easeInOut });
  const land = interpolate(f, [6, 62], [0, 1], { ...clamp, easing: easeOut });
  const frameIn = interpolate(f, [40, 76], [0, 1], { ...clamp, easing: easeOut });
  const W = 960;
  const H = (W * 630) / 1200;
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: interpolate(f, [276, 300], [1, 0], clamp) }}>
      {/* The neutral post frame: an avatar, two quiet lines, the post text, then the card. */}
      <div
        style={{
          position: "absolute",
          left: (1920 - (W + 64)) / 2,
          top: 90,
          width: W + 64,
          height: H + 220,
          borderRadius: 22,
          background: C.slab,
          border: `1px solid ${C.ruleStrong}`,
          opacity: frameIn,
          transform: `translateY(${(1 - frameIn) * 30}px)`,
        }}
      >
        <div style={{ display: "flex", gap: 16, alignItems: "center", padding: "26px 32px 0" }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, background: C.ruleStrong }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ width: 180, height: 12, borderRadius: 6, background: C.ruleStrong }} />
            <div style={{ width: 120, height: 10, borderRadius: 5, background: C.rule }} />
          </div>
        </div>
        <div style={{ fontFamily: SANS, fontSize: 26, color: C.text, padding: "20px 32px 0" }}>Audit receipt for {film.fall.name} on Centaur Audit. Do not copy the headline, audit the trader.</div>
      </div>
      <AbsoluteFill style={{ perspective: 2400 }}>
        <div
          style={{
            position: "absolute",
            left: (1920 - W) / 2,
            top: 90 + 168,
            width: W,
            height: H,
            transform: `translateY(${(1 - land) * 160}px) scale(${1.25 - 0.25 * land}) rotateY(${flip}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", borderRadius: 14, overflow: "hidden", border: `1px solid ${C.ruleStrong}` }}>
            <Img src={staticFile("stills/card-trader.png")} style={{ width: "100%", height: "100%" }} />
          </div>
          <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)", borderRadius: 14, background: C.slab, border: `1px solid ${C.ruleStrong}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Mark size={160} />
          </div>
        </div>
      </AbsoluteFill>
      <Caption lines={["One click. A card for X and Telegram."]} at={90} size={50} />
    </AbsoluteFill>
  );
}

/** Shot 9: the asset's split card slams in on the beat. */
export function SplitCard({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const slam = interpolate(f, [0, 12], [0, 1], { ...clamp, easing: Easing2 });
  const shake = f >= 12 && f < 22 ? Math.sin((f - 12) * 2.6) * (22 - f) * 0.9 : 0;
  const W = 1180;
  const H = (W * 630) / 1200;
  const sym = film.split?.asset.symbol ?? "";
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: interpolate(f, [216, 240], [1, 0], clamp) }}>
      <div
        style={{
          position: "absolute",
          left: (1920 - W) / 2,
          top: 70,
          width: W,
          height: H,
          borderRadius: 16,
          overflow: "hidden",
          border: `1px solid ${C.ruleStrong}`,
          transform: `translate(${shake}px, ${shake * 0.4}px) scale(${1.35 - 0.35 * slam})`,
          opacity: slam,
        }}
      >
        <Img src={staticFile("stills/card-split.png")} style={{ width: "100%", height: "100%" }} />
      </div>
      <Caption lines={["Share any asset's split.", `pegasustrades.vercel.app/map/${sym} draws its own preview card.`]} at={30} gap={30} size={50} />
    </AbsoluteFill>
  );
}

// A hard-in curve for the slam: fast arrival, no overshoot.
const Easing2 = (t: number) => 1 - Math.pow(1 - t, 4);

/** Shot 10: the other screens fly into a wall, each playing its own clip. Find a trader takes the centre. */
export function Wall() {
  const f = useCurrentFrame();
  const tiles: { src: string; label: string }[] = [
    { src: "stills/theses.png", label: "Thesis audit" },
    { src: "clips/05-find-a-trader.mp4", label: "Find any trader, Ctrl K" },
    { src: "stills/signals.png", label: "Signal context" },
    { src: "stills/simulator.png", label: "Paper copy simulator" },
    { src: "stills/compare.png", label: "Compare three traders" },
    { src: "stills/methodology.png", label: "Open methodology" },
  ];
  const w = 552;
  const h = (w * 9) / 16;
  const gx = 36;
  const gy = 64;
  const left = (1920 - (3 * w + 2 * gx)) / 2;
  const top = 110;
  return (
    <AbsoluteFill style={{ background: C.ink, perspective: 2400, opacity: interpolate(f, [456, 480], [1, 0], clamp) }}>
      {tiles.map((t, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const order = [1, 0, 2, 3, 5, 4][i];
        const p = interpolate(f, [order * 6, order * 6 + 40], [0, 1], { ...clamp, easing: easeOut });
        const dx = (col - 1) * 420 * (1 - p);
        const dy = (row - 0.5) * 380 * (1 - p);
        return (
          <div key={t.src} style={{ position: "absolute", left: left + col * (w + gx), top: top + row * (h + gy), width: w, opacity: p, transform: `translate(${dx}px, ${dy}px) translateZ(${(1 - p) * -600}px) rotateX(${(1 - p) * 10}deg)` }}>
            <div style={{ width: w, height: h, borderRadius: 12, overflow: "hidden", border: `1px solid ${i === 1 ? C.signal : C.ruleStrong}`, background: C.slab }}>
              {t.src.endsWith(".mp4") ? (
                <OffthreadVideoTile src={t.src} />
              ) : (
                <Img src={staticFile(t.src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "0% 0%", transform: `scale(${1.5 + f / 2400})`, transformOrigin: "18% 8%" }} />
              )}
            </div>
            <div style={{ fontFamily: SANS, fontSize: 24, fontWeight: 500, color: i === 1 ? C.text : C.quiet, marginTop: 14 }}>{t.label}</div>
          </div>
        );
      })}
      <Caption lines={["Find any trader Centaur tracks.", "Then audit their theses, check the signals, paper-copy them, compare them."]} at={60} gap={36} size={48} />
    </AbsoluteFill>
  );
}

function OffthreadVideoTile({ src }: { src: string }) {
  // Starts as the palette opens; zoomed onto it so the typed query and live results read at tile size.
  return <OffthreadVideo src={staticFile(src)} muted trimBefore={270} playbackRate={0.75} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", transform: "scale(1.9)", transformOrigin: "50% 22%" }} />;
}

/** Shot 11: a diagonal wipe flips the dashboard from dark to light and back; then the phone rises. */
export function LightDark() {
  const f = useCurrentFrame();
  const wipe = interpolate(f, [24, 70, 120, 160], [0, 1, 1, 0], { ...clamp, easing: easeInOut });
  const phone = interpolate(f, [130, 190], [0, 1], { ...clamp, easing: easeOut });
  const shrink = interpolate(f, [130, 190], [0, 1], { ...clamp, easing: easeInOut });
  // A diagonal edge sweeping from top-left to bottom-right.
  const k = wipe * 2.4 - 0.7;
  const poly = `polygon(0% 0%, ${k * 100 + 40}% 0%, ${k * 100}% 100%, 0% 100%)`;
  const W = 1500;
  const H = (W * 9) / 16;
  const PH = 800;
  const PW = (PH * 390) / 844;
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: interpolate(f, [276, 300], [1, 0], clamp) }}>
      <div style={{ position: "absolute", left: (1920 - W) / 2 - shrink * 230, top: 90, width: W, height: H, transform: `scale(${1 - shrink * 0.14})`, transformOrigin: "0% 0%", borderRadius: 14, overflow: "hidden", border: `1px solid ${C.ruleStrong}` }}>
        <Img src={staticFile("stills/home-dark.png")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
        <div style={{ position: "absolute", inset: 0, clipPath: poly }}>
          <Img src={staticFile("stills/home-light.png")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 1920 - PW - 150, top: 140 + (1 - phone) * 1100, width: PW, height: PH, borderRadius: 52, padding: 12, background: "#050506", border: `1px solid ${C.ruleStrong}` }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 42, overflow: "hidden", background: C.slab }}>
          {f > 120 && <OffthreadVideo src={staticFile("clips/14-phone-map.mp4")} muted trimBefore={60} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
        </div>
      </div>
      <Caption lines={["Light. Dark. Pocket."]} at={30} size={56} />
    </AbsoluteFill>
  );
}

/** Shot 12: the drop one last time. A row falls along the red line and lands as the address. */
export function End({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [30, 110], [0, 1], { ...clamp, easing: easeInOut });
  const from = { x: 560, y: 250 };
  const to = { x: 760, y: 470 };
  const x = from.x + (to.x - from.x) * p;
  const y = from.y + (to.y - from.y) * p;
  const swap = interpolate(f, [110, 140], [0, 1], { ...clamp, easing: easeOut });
  const lineOut = interpolate(f, [130, 170], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: lineOut }}>
        <line x1={from.x} y1={from.y} x2={x} y2={y} stroke={C.short} strokeWidth={4} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", left: x + 20, top: y - 32, opacity: (1 - swap) * interpolate(f, [0, 20], [0, 1], clamp), display: "flex", gap: 16, alignItems: "center", padding: "0 22px", height: 64, background: C.slab, border: `1px solid ${C.ruleStrong}`, borderRadius: 10 }}>
        <span style={{ ...num, fontSize: 30, fontWeight: 700, color: p > 0 ? C.short : C.text }}>#{Math.round(film.fall.rank + (film.fall.trust - film.fall.rank) * p)}</span>
        <span style={{ fontFamily: SANS, fontSize: 32, fontWeight: 600, color: C.text }}>{film.fall.name}</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 430, display: "flex", justifyContent: "center", alignItems: "center", gap: 36, opacity: swap, transform: `translateY(${(1 - swap) * 20}px)` }}>
        <Mark size={110} />
        <span style={{ ...num, fontSize: 96, fontWeight: 700, color: C.text, letterSpacing: "-0.03em" }}>pegasustrades.vercel.app</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 610, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <div style={{ fontFamily: SANS, fontSize: 48, fontWeight: 600, color: C.text, opacity: interpolate(f, [170, 200], [0, 1], clamp) }}>Do not copy the headline. Audit the trader.</div>
        <div style={{ fontFamily: SANS, fontSize: 26, color: C.quiet, opacity: interpolate(f, [230, 260], [0, 1], clamp) }}>Built on live Centaur data. Audit Scores are Centaur Audit computations. Not financial advice.</div>
      </div>
    </AbsoluteFill>
  );
}
