import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { C } from "../theme";
import type { Facts } from "./facts";
import { N, Note, Panel, Show, Stage, T, ToolTag, became, clamp, row, soft, spring, useCues } from "./kit";

/**
 * The longest scene, because it is the one people get wrong. It never shows a total before it has
 * shown where the $100 came from: one pretend note, one trade, one week, then all of them added up.
 */

/** The two periods, side by side: pick first, then copy. */
function Periods({ x, two }: { x: Facts; two: number }) {
  const f = useCurrentFrame();
  const second = interpolate(f, [two, two + 24], [0, 1], { ...clamp, easing: spring });
  const block = (title: string, dates: string, on: number) => (
    <div style={{ flex: 1, padding: "20px 30px", borderRadius: 14, border: `2px solid ${on > 0.5 ? C.signal : C.ruleStrong}`, background: on > 0.5 ? "rgba(91,155,255,0.12)" : "transparent", opacity: 0.5 + 0.5 * on }}>
      <T size={40}>{title}</T>
      <T size={30} weight={500} color={C.quiet} style={{ marginTop: 6 }}>{dates}</T>
    </div>
  );
  return (
    <div style={{ display: "flex", gap: 24, width: 1400 }}>
      {block("1. Find the best ten", `${x.test.pickFrom} to ${x.test.pickTo}`, 1 - second)}
      {block("2. Copy what they do next", `${x.test.testFrom} to ${x.test.testTo}`, second)}
    </div>
  );
}

function Picks({ x, at }: { x: Facts; at: number }) {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 688px)", gap: "14px 24px" }}>
      {x.test.picks.map((p, i) => {
        const k = interpolate(f, [at + i * 6, at + i * 6 + 24], [0, 1], { ...clamp, easing: spring });
        return (
          <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 20, padding: "15px 26px", background: C.slab, borderRadius: 12, border: `1px solid ${C.rule}`, opacity: k, translate: `0 ${(1 - k) * 24}px` }}>
            <T size={34}>{p.name}</T>
            <T size={32} color={C.long} style={{ marginLeft: "auto" }}>right {p.right} out of {p.of}</T>
          </div>
        );
      })}
    </div>
  );
}

/** $100 goes into a trade, waits a week, and comes back as something else. */
function OneTrade({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const b5 = at("b5"), b6 = at("b6");
  const move = interpolate(f, [at("b5", 1.5), at("b5", 2.5)], [0, 1], { ...clamp, easing: soft });
  const week = interpolate(f, [at("b5", 2.6), at("b5", 4.6)], [0, 7], { ...clamp, easing: Easing.linear });
  // Two real trades from the test: the first one over a dollar up, and the first one over a dollar down.
  const up = x.test.each.find((v) => v > 1)!;
  const down = x.test.each.find((v) => v < -1)!;
  return (
    <>
      <Stage from={b5} to={b6}>
        <div style={{ width: 1300, height: 560, position: "relative" }}>
          <Panel style={{ position: "absolute", right: 0, top: 0, width: 680, height: 560, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
            <T size={46}>One trade they made</T>
            <div style={{ width: 400, height: 200, borderRadius: 16, border: `3px dashed ${C.ruleStrong}` }} />
            <div style={{ width: "100%" }}>
              <div style={{ display: "flex", gap: 10 }}>
                {Array.from({ length: 7 }, (_, i) => (
                  <div key={i} style={{ flex: 1, height: 26, borderRadius: 6, background: C.ruleStrong, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${Math.max(0, Math.min(1, week - i)) * 100}%`, background: C.signal }} />
                  </div>
                ))}
              </div>
              <T size={36} weight={500} color={C.quiet} style={{ marginTop: 18, textAlign: "center" }}>{week < 0.02 ? "Leave it in for one week" : `Day ${Math.max(1, Math.ceil(week))} of 7`}</T>
            </div>
          </Panel>
          {/* The note lands exactly in the dashed slot: slot centre is 340 from the right. */}
          <div style={{ position: "absolute", left: move * (1300 - 340 - 190), top: 150 + move * 18 + Math.sin(move * Math.PI) * -70, width: 380 }}>
            <Note w={380} />
          </div>
          <div style={{ position: "absolute", left: 0, top: 360, width: 380, textAlign: "center", opacity: 1 - move }}>
            <T size={40} weight={500} color={C.quiet}>Pretend $100</T>
          </div>
        </div>
      </Stage>
      <Stage from={b6} to={at("b7")} gap={60}>
        <T size={56}>After one week, the $100 became</T>
        <div style={{ ...row, gap: 120, height: 320 }}>
          <Note value={became(up)} tone="up" w={480} label="one trade that went well" />
          <div style={{ width: 480 }}>
            <Show from={at("b6", 1.9)}><Note value={became(down)} tone="down" w={480} label="one trade that went badly" /></Show>
          </div>
        </div>
      </Stage>
    </>
  );
}

function Key({ won, lost, red }: { won: number; lost: number; red: string }) {
  return (
    <div style={{ display: "flex", gap: 60 }}>
      <T size={32} weight={500} color={C.long}>{won.toLocaleString("en-US")} made money</T>
      <T size={32} weight={500} color={C.short}>{lost.toLocaleString("en-US")} {red}</T>
    </div>
  );
}

/** The total, said as money in and money out, so nobody has to know what +$7 is measured against. */
function Total({ at, total, color }: { at: number; total: number; color: string }) {
  const size = Math.abs(total);
  const rounded = size > 1000 ? Math.round(size / 10) * 10 : Math.round(size);
  return (
    <div style={{ height: 140 }}>
      <Show from={at} style={{ ...row, gap: 34 }}>
        <T size={56}>Add them all up:</T>
        <T size={120} weight={700} color={color}><N to={rounded} at={at} prefix="$" /></T>
        <T size={56} color={color}>{total >= 0 ? "ahead" : "down"}</T>
      </Show>
    </div>
  );
}

/** All 26 results as bars, then added up. */
function AddUp({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const b7 = at("b7");
  const max = Math.max(...x.test.each.map(Math.abs));
  const W = 1500, H = 330, w = W / x.test.each.length;
  return (
    <Stage from={b7} to={at("b8")} gap={26}>
      <T size={50}>{x.test.top.trades} trades, with a pretend $100 in each</T>
      <svg width={W} height={H} style={{ overflow: "visible" }}>
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke={C.ruleStrong} strokeWidth={2} />
        {x.test.each.map((v, i) => {
          const g = interpolate(f, [b7 + 14 + i * 4, b7 + 34 + i * 4], [0, 1], { ...clamp, easing: spring });
          const h = Math.max(3, (Math.abs(v) / max) * (H / 2 - 4)) * g;
          return <rect key={i} x={i * w + 8} width={w - 16} y={v >= 0 ? H / 2 - h : H / 2} height={h} rx={4} fill={v >= 0 ? C.long : C.short} />;
        })}
      </svg>
      <Key won={x.test.top.won} lost={x.test.top.trades - x.test.top.won} red="lost money" />
      <Total at={at("b7", 3.9)} total={x.test.top.total} color={C.long} />
    </Stage>
  );
}

/** One mark per trade the busiest fifty made, coloured by how many made money. */
function Busy({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const b8 = at("b8"), b9 = at("b9");
  const { trades, won, total } = x.test.busy;
  const cols = 79;
  const shown = interpolate(f, [b9, b9 + 130], [0, trades], { ...clamp, easing: soft });
  return (
    <>
      <Stage from={b8} to={b9} gap={44}>
        <T size={66} weight={700}>The 50 traders who post the most</T>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(25, 42px)", gap: 14 }}>
          {Array.from({ length: 50 }, (_, i) => (
            <div key={i} style={{ width: 42, height: 42, borderRadius: 21, background: C.signal, scale: String(interpolate(f, [b8 + 10 + i, b8 + 26 + i], [0, 1], { ...clamp, easing: spring })) }} />
          ))}
        </div>
        <T size={40} weight={500} color={C.quiet}>Same two months. Same pretend $100 in every trade.</T>
      </Stage>
      <Stage from={b9} to={at("b10")} gap={26}>
        <T size={50}><span style={{ fontVariantNumeric: "tabular-nums" }}>{Math.floor(shown).toLocaleString("en-US")}</span> trades, with a pretend $100 in each</T>
        <svg width={cols * 19} height={Math.ceil(trades / cols) * 13}>
          {Array.from({ length: Math.floor(shown) }, (_, i) => (
            // Winners first: the grid shows how many there were, not the order they came in.
            <rect key={i} x={(i % cols) * 19} y={Math.floor(i / cols) * 13} width={15} height={9} rx={2} fill={i < won ? C.long : C.short} />
          ))}
        </svg>
        <Key won={won} lost={trades - won} red="lost money or made nothing" />
        <Total at={at("b9", 3.9)} total={total} color={C.short} />
      </Stage>
    </>
  );
}

function Fair({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const b10 = at("b10"), b13 = at("b13");
  const side = (title: string, to: number, cue: number, tone: "up" | "down", verdict: string, vAt: number) => {
    const turned = f >= cue + 60;
    const v = interpolate(f, [cue + 60, cue + 110], [100, to], { ...clamp, easing: soft });
    return (
      <div style={{ width: 640, display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
        <T size={46}>{title}</T>
        <Note value={turned ? `$${v.toFixed(2)}` : "$100"} tone={turned ? tone : "plain"} w={500} />
        <div style={{ height: 70 }}><Show from={vAt}><T size={50} weight={700} color={tone === "up" ? C.long : C.short}>{verdict}</T></Show></div>
      </div>
    );
  };
  return (
    <Stage from={b10} gap={44}>
      <T size={48} weight={500} color={C.quiet}>What one $100 became, on average, after a week</T>
      <div style={{ display: "flex", gap: 120 }}>
        {side("Copy the 10 most accurate", x.test.top.per100, at("b11"), "up", "About broke even", at("b13", 3.4))}
        {side("Copy the 50 busiest", x.test.busy.per100, at("b12"), "down", "Lost money", at("b13", 0.8))}
      </div>
      <div style={{ height: 40 }}>
        <Show from={b13}><T size={30} weight={500} color={C.quiet}>One test on past trades, with no fees counted. It can't tell you what happens next.</T></Show>
      </div>
    </Stage>
  );
}

export function Backtest({ x }: { x: Facts }) {
  const { at } = useCues();
  const b2 = at("b2"), b3 = at("b3");
  return (
    <>
      <ToolTag name="Copy Backtest" n={2} />
      <Stage to={b2} gap={30}>
        <T size={60} weight={500} color={C.quiet}>If you had copied them,</T>
        <div style={{ height: 140 }}><Show from={at("b1", 2.3)}><T size={116} weight={700}>would you have made money?</T></Show></div>
      </Stage>
      <Stage from={b2} to={b3} gap={44}>
        <Note w={560} />
        <T size={60}>Pretend money. Real trades.</T>
      </Stage>
      <Stage from={b3} to={at("b5")} gap={44}>
        <Periods x={x} two={at("b4")} />
        <Picks x={x} at={b3 + 50} />
      </Stage>
      <OneTrade x={x} />
      <AddUp x={x} />
      <Busy x={x} />
      <Fair x={x} />
    </>
  );
}
