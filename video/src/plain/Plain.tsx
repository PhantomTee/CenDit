import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { Film } from "../data";
import { usd } from "../data";
import { Caption, Mark, Slab, Words } from "../parts";
import { C, FPS, SANS, clamp, easeOut, sec } from "../theme";
import { CLIP, SHOTS, type ShotName } from "../timeline";
import { Sound } from "../Sound";
import { WithOpening } from "../Opening";

/**
 * The cut made without the motion skill: the house style from the first film.
 * Footage on a slab, captions that rise word by word, a soft fade on every cut.
 */
const fade = (f: number, dur: number, n = 18) => interpolate(f, [0, 10, dur - n, dur], [0, 1, 1, 0], clamp);
const trim = (s: number) => Math.round(s * FPS);

function Shot({ dur, children }: { dur: number; children: React.ReactNode }) {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ background: C.ink, opacity: fade(f, dur) }}>{children}</AbsoluteFill>;
}

function Hook() {
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 160px", gap: 26 }}>
      <Words text="You follow traders on X and Telegram." at={10} size={84} />
      <Words text="Do you know what they actually did?" at={100} size={84} color={C.signal} />
    </AbsoluteFill>
  );
}

function Brand() {
  const f = useCurrentFrame();
  const g = interpolate(f, [8, 50], [0, 1], { ...clamp, easing: easeOut });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
        <Mark size={150} grow={g} />
        <Words text="Pegasus" at={24} size={150} weight={700} />
      </div>
      <Words text="Seven tools on Centaur's record of real trades." at={70} size={46} weight={500} color={C.quiet} />
    </AbsoluteFill>
  );
}

function Cards() {
  const f = useCurrentFrame();
  const cards = ["card-portfolio.png", "card-wrapped.png", "card-recap.png"];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", gap: 40, marginTop: -90 }}>
        {cards.map((c, i) => {
          const p = interpolate(f, [10 + i * 12, 50 + i * 12], [0, 1], { ...clamp, easing: easeOut });
          return (
            <Img
              key={c}
              src={staticFile(`stills/${c}`)}
              style={{ width: 540, borderRadius: 12, border: `1px solid ${C.ruleStrong}`, opacity: p, transform: `translateY(${(1 - p) * 60}px)` }}
            />
          );
        })}
      </div>
      <Caption lines={["Every answer is a card you can share.", "Download it as a PNG, or copy the text."]} at={30} gap={30} />
    </AbsoluteFill>
  );
}

function End({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const g = interpolate(f, [6, 44], [0, 1], { ...clamp, easing: easeOut });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
        <Mark size={110} grow={g} />
        <Words text="Pegasus" at={16} size={110} weight={700} />
      </div>
      <Words text="See what the traders you follow actually did." at={50} size={46} weight={500} />
      <Words text="pegasustrades.vercel.app" at={90} size={40} weight={600} color={C.signal} />
      <div style={{ position: "absolute", bottom: 70, fontFamily: SANS, fontSize: 24, color: C.quiet, opacity: interpolate(f, [110, 140], [0, 1], clamp) }}>
        Built on {film.live ? "live " : ""}Centaur data, captured {film.capturedAt.slice(0, 10)}. Not financial advice.
      </div>
    </AbsoluteFill>
  );
}

function render(name: ShotName, film: Film, dur: number) {
  const b = film.backtest;
  const btc = film.holdings[0];
  switch (name) {
    case "Hook":
      return <Hook />;
    case "Brand":
      return <Brand />;
    case "Home":
      return (
        <>
          <Slab src={CLIP.home.src} trimBefore={trim(CLIP.home.from)} />
          <Caption lines={["One place, seven tools.", "Built on Centaur's tracked trades from X and Telegram."]} at={20} gap={30} />
        </>
      );
    case "Portfolio":
      return (
        <>
          <Sequence durationInFrames={sec(2.6)}>
            <Slab src={CLIP.portfolioTyping.src} trimBefore={trim(CLIP.portfolioTyping.from)} rate={1.6} />
          </Sequence>
          <Sequence from={sec(2.6)}>
            <Slab src={CLIP.portfolio.src} trimBefore={trim(CLIP.portfolio.from)} at={-60} camera={[[20, 1, 0, 0], [80, 1.4, 200, 30], [400, 1.4, 200, 30]]} />
          </Sequence>
          <Caption lines={[`BTC: ${btc.long} tracked traders long, ${btc.short} short.`, film.portfolioLine]} at={60} gap={30} />
        </>
      );
    case "Backtest":
      return (
        <>
          <Slab src={CLIP.backtest.src} trimBefore={trim(CLIP.backtest.from)} camera={[[30, 1, 0, 0], [90, 1.4, 200, 110], [380, 1.4, 200, 110], [450, 1, 0, 0]]} />
          <Caption
            lines={[`Top ${b.top} by win rate: ${usd(b.picked.pnl)} over ${b.picked.calls} calls.`, `The 50 most active: ${usd(b.active.pnl)} over ${b.active.calls.toLocaleString("en-US")} calls.`]}
            at={30}
            gap={40}
          />
        </>
      );
    case "Check":
      return (
        <>
          <Slab src={CLIP.check.src} trimBefore={trim(CLIP.check.from)} camera={[[60, 1, 0, 0], [130, 1.3, 120, -40], [520, 1.3, 120, -40]]} />
          <Caption lines={[`One ${film.check.platform} post. ${film.check.trades.length} trades Centaur read from it.`, "Each one priced 1, 7 and 30 days after."]} at={40} gap={30} />
        </>
      );
    case "Wrapped":
      return (
        <>
          <Slab src={CLIP.wrapped.src} trimBefore={trim(CLIP.wrapped.from)} camera={[[30, 1, 0, 0], [100, 1.4, 195, 115], [520, 1.4, 195, 115]]} />
          <Caption lines={[`${film.wrapped.name}: ${film.wrapped.persona}.`, `${film.wrapped.calls} calls this year, ${Math.round(film.wrapped.win)}% won.`]} at={30} gap={30} />
        </>
      );
    case "Play":
      return (
        <>
          <Slab src={CLIP.play.src} trimBefore={trim(CLIP.play.from)} rate={1.5} />
          <Caption lines={["Ten real calls a day. The trader stays hidden.", "Follow or fade. The 7-day move decides."]} at={30} gap={30} />
        </>
      );
    case "Recap":
      return (
        <>
          <Slab src={CLIP.recap.src} trimBefore={trim(CLIP.recap.from)} />
          <Caption lines={[`${film.recap.events} trades from ${film.recap.traders} traders in a day.`, `${Math.round(film.recap.longShare)}% of the new positions long.`]} at={30} gap={30} />
        </>
      );
    case "Talk":
      return (
        <>
          <Slab src={CLIP.talk.src} trimBefore={trim(CLIP.talk.from)} camera={[[30, 1, 0, 0], [100, 1.3, 120, 90], [470, 1.3, 120, 90]]} />
          <Caption lines={[`${film.talk.followed} of ${film.talk.views.toLocaleString("en-US")} opinions became a trade.`, "Same trader, asset and side, within a week. Views from the last 21 days."]} at={30} gap={30} />
        </>
      );
    case "Cards":
      return <Cards />;
    case "End":
      return <End film={film} />;
  }
  return dur ? null : null;
}

export function Plain({ film }: { film: Film | null }) {
  if (!film) return <AbsoluteFill style={{ background: C.ink }} />;
  return (
    <WithOpening>
      {SHOTS.map((s) => {
        const dur = sec(s.to - s.from);
        return (
          <Sequence key={s.name} name={s.name} from={sec(s.from)} durationInFrames={dur}>
            <Shot dur={dur}>{render(s.name, film, dur)}</Shot>
          </Sequence>
        );
      })}
      <Sound />
    </WithOpening>
  );
}
