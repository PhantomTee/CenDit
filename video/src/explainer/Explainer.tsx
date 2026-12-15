import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Mark } from "../parts";
import { WithOpening } from "../Opening";
import { C, MONO, SANS, sec } from "../theme";
import { Backtest } from "./Backtest";
import type { Facts } from "./facts";
import { Captions, FILM, N, Panel, SceneProvider, Screen, Show, SlantReveal, Stage, T, ToolTag, WIPE, became, clamp, row, soft, spring, useCues, useIn } from "./kit";

/**
 * The explainer: the demo film for someone who has never traded. One question at a time, every word
 * and every number explained on screen when it is first used. Pictures are cued to sentences, not
 * seconds, so the script can change and the film follows (scripts/voice-explainer.mjs).
 */

/* ------------------------------- intro ------------------------------- */

function PostCard({ text, at, doubt, tilt }: { text: string; at: number; doubt: number; tilt: number }) {
  const p = useIn(at);
  const q = useIn(doubt, 22);
  return (
    <div style={{ width: 500, opacity: p, translate: `0 ${(1 - p) * 90}px`, rotate: `${tilt * (1 - q)}deg`, position: "relative" }}>
      <Panel style={{ height: 290, opacity: 1 - q * 0.65 }}>
        <div style={{ display: "flex", gap: 18, alignItems: "center", marginBottom: 28 }}>
          <div style={{ width: 60, height: 60, borderRadius: 30, background: C.ruleStrong }} />
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ width: 170, height: 15, borderRadius: 8, background: C.ruleStrong }} />
            <div style={{ width: 110, height: 12, borderRadius: 6, background: C.rule }} />
          </div>
        </div>
        <T size={42}>{text}</T>
      </Panel>
      <div style={{ position: "absolute", inset: 0, ...row, opacity: q, scale: String(0.6 + 0.4 * q) }}>
        <T size={230} weight={700} color={C.signal}>?</T>
      </div>
    </div>
  );
}

function Problem() {
  const { at } = useCues();
  return (
    <Stage>
      <div style={{ ...row, gap: 50 }}>
        <PostCard text="Buying Bitcoin here. Next stop, the moon." at={at("h1")} doubt={at("h2", 0.2)} tilt={-3} />
        <PostCard text="This stock is about to double. Get in." at={at("h1", 0.45)} doubt={at("h2", 0.4)} tilt={2} />
        <PostCard text="I'm selling everything. It has to crash." at={at("h1", 0.9)} doubt={at("h2", 0.6)} tilt={-2} />
      </div>
      <T size={28} weight={500} color={C.quiet}>Example posts</T>
    </Stage>
  );
}

function What() {
  const f = useCurrentFrame();
  const { at } = useCues();
  const up = interpolate(f, [at("w2"), at("w2") + 40], [0, 1], { ...clamp, easing: spring });
  const inn = useIn(4);
  const grow: [number, number, number] = [inn, useIn(10), useIn(16)];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 440 - up * 385, ...row, gap: 34, opacity: inn, scale: String(1 - up * 0.5) }}>
        <Mark size={170} grow={grow} />
        <T size={190} weight={700}>Pegasus</T>
      </div>
      <div style={{ position: "absolute", left: 390, top: 245, width: 1140, opacity: up, translate: `0 ${(1 - up) * 300}px`, height: 640, overflow: "hidden", borderRadius: 18, border: `1px solid ${C.ruleStrong}` }}>
        <Img src={staticFile("stills/home.png")} style={{ width: "100%", transformOrigin: "0% 0%", scale: String(interpolate(f, [at("w2") + 50, at("w2") + 260], [1, 1.1], { ...clamp, easing: soft })) }} />
      </div>
    </AbsoluteFill>
  );
}

/** A price line that rises or falls. An idea, not a chart: it has no numbers. */
function Slope({ up, at, w = 560, h = 210 }: { up: boolean; at: number; w?: number; h?: number }) {
  const f = useCurrentFrame();
  const d = interpolate(f, [at, at + 60], [0, 1], { ...clamp, easing: soft });
  const pts = [0, 0.14, 0.08, 0.34, 0.27, 0.56, 0.5, 0.78, 0.72, 1];
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * (w - 40) + 10, up ? h - 15 - v * (h - 30) : 15 + v * (h - 30)]);
  const color = up ? C.long : C.short;
  const [ex, ey] = xy[xy.length - 1];
  return (
    <svg width={w} height={h} style={{ overflow: "visible" }}>
      <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth={10} strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d} />
      <circle cx={ex} cy={ey} r={interpolate(d, [0.9, 1], [0, 17], clamp)} fill={color} />
    </svg>
  );
}

function WordCard({ word, means, cue, up }: { word: string; means: string; cue: number; up: boolean }) {
  return (
    <div style={{ width: 700, height: 560 }}>
      <Show from={cue}>
        <Panel style={{ height: 560, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", padding: "46px 50px" }}>
          <T size={110} weight={700} color={up ? C.long : C.short}>{word}</T>
          <Slope up={up} at={cue + 14} />
          <T size={42}>{means}</T>
        </Panel>
      </Show>
    </div>
  );
}

function Words() {
  const { at } = useCues();
  return (
    <>
      <Stage to={at("d2")}><T size={110} weight={700}>Two words to know</T></Stage>
      <Stage from={at("d2")} style={{ flexDirection: "row", gap: 60 }}>
        <WordCard word="Long" means="You win if the price goes up" cue={at("d2")} up />
        <WordCard word="Short" means="You win if the price goes down" cue={at("d3")} up={false} />
      </Stage>
    </>
  );
}

function How() {
  const { at } = useCues();
  const f = useCurrentFrame();
  const link = (cue: number) => (
    <div style={{ width: 90, height: 6, borderRadius: 3, background: C.rule, overflow: "hidden", marginTop: 76 }}>
      <div style={{ height: "100%", width: `${interpolate(f, [cue - 20, cue + 10], [0, 100], { ...clamp, easing: soft })}%`, background: C.signal }} />
    </div>
  );
  const step = (cue: number, title: string, body: React.ReactNode) => (
    <div style={{ width: 450, height: 470 }}>
      <Show from={cue}>
        <T size={46} style={{ textAlign: "center", marginBottom: 30 }}>{title}</T>
        <Panel style={{ height: 380, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24 }}>{body}</Panel>
      </Show>
    </div>
  );
  const fact = (k: string, v: string, cue: number, color: string = C.text) => (
    <Show from={cue} y={14} style={{ display: "flex", justifyContent: "space-between" }}>
      <T size={32} weight={500} color={C.quiet}>{k}</T>
      <T size={32} color={color}>{v}</T>
    </Show>
  );
  const c2 = at("c2");
  return (
    <Stage style={{ flexDirection: "row", gap: 45 }}>
      {step(at("c1", 1.1), "Someone posts", (
        <>
          <div style={{ width: 64, height: 64, borderRadius: 32, background: C.ruleStrong }} />
          <T size={42}>I just bought Bitcoin.</T>
        </>
      ))}
      {link(c2)}
      {step(c2, "Centaur records it", (
        <>
          {fact("What", "Bitcoin", c2 + 50)}
          {fact("Bet", "Goes up", c2 + 80, C.long)}
          {fact("When", "Today", c2 + 110)}
          {fact("Price after", "Watching", c2 + 190, C.signal)}
        </>
      ))}
      {link(at("c3"))}
      {step(at("c3"), "Pegasus answers", (
        <>
          <T size={36}>Did they really do it?</T>
          <T size={36}>Did it make money?</T>
          <T size={36}>Do they agree with me?</T>
        </>
      ))}
    </Stage>
  );
}

/* ------------------------------- 1. portfolio ------------------------------- */

function Dots({ n, color, at, cols }: { n: number; color: string; at: number; cols: number }) {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 34px)`, gap: 12 }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ width: 34, height: 34, borderRadius: 17, background: color, scale: String(interpolate(f, [at + i * 0.6, at + i * 0.6 + 14], [0, 1], { ...clamp, easing: spring })) }} />
      ))}
    </div>
  );
}

function Portfolio({ x }: { x: Facts }) {
  const { at } = useCues();
  const p4 = at("p4"), p5 = at("p5"), p6 = at("p6");
  return (
    <>
      <ToolTag name="Portfolio Check" n={1} />
      <Stage to={at("p3")}>
        <T size={50} weight={500} color={C.quiet}>You own Bitcoin</T>
        <Show from={at("p1", 1.4)}><T size={104} weight={700} style={{ textAlign: "center" }}>Do these traders agree with you?</T></Show>
      </Stage>
      <Stage from={at("p3")} to={p4}>
        <Screen src="clips/02-portfolio.mp4" from={2.7} rate={1.3} focus={[1.8, 760, 190]} pushAt={0} width={1240} />
      </Stage>
      <Stage from={p4} gap={40}>
        <div style={{ display: "flex", gap: 130, alignItems: "flex-start" }}>
          <div style={{ width: 640 }}>
            <T size={120} weight={700} color={C.long}><N to={x.btc.long} at={p4} dur={45} /></T>
            <T size={40} style={{ margin: "8px 0 30px" }}>bet Bitcoin goes up</T>
            <Dots n={x.btc.long} color={C.long} at={p4} cols={14} />
          </div>
          <div style={{ width: 430 }}>
            <Show from={p5}>
              <T size={120} weight={700} color={C.short}><N to={x.btc.short} at={p5} dur={30} /></T>
              <T size={40} style={{ margin: "8px 0 30px" }}>bet it goes down</T>
              <Dots n={x.btc.short} color={C.short} at={p5} cols={8} />
            </Show>
          </div>
        </div>
        <div style={{ height: 70, width: 1200 }}>
          <Show from={p6} style={{ display: "flex", gap: 30, alignItems: "baseline" }}>
            <T size={50} weight={700}>Most are on your side.</T>
            <Show from={at("p6", 1.7)}><T size={40} weight={500} color={C.quiet}>They can still be wrong.</T></Show>
          </Show>
        </div>
      </Stage>
      <Show from={p4} style={{ position: "absolute", right: 140, top: 132 }}><T size={28} weight={500} color={C.quiet}>1 dot = 1 trader</T></Show>
    </>
  );
}

/* ------------------------------- 3 to 7 ------------------------------- */

function Check({ x }: { x: Facts }) {
  const { at } = useCues();
  const k2 = at("k2"), k3 = at("k3");
  return (
    <>
      <ToolTag name="Check a Post" n={3} />
      <Stage to={k2}>
        <Screen src="clips/04-check.mp4" from={2.2} rate={1.15} focus={[1.6, 820, 260]} pushAt={0} width={1240} />
      </Stage>
      <Stage from={k2} style={{ flexDirection: "row", gap: 80, alignItems: "stretch", top: 240, height: 560 }}>
        <Panel style={{ width: 720, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <T size={32} weight={500} color={C.quiet}>{x.post.trader} posted on {x.post.platform}</T>
            <T size={62} style={{ marginTop: 26 }}>“{x.post.text}”</T>
          </div>
          <Show from={at("k2", 3.1)}><T size={42} color={C.short}>Short: betting {x.post.symbol} goes down</T></Show>
        </Panel>
        <div style={{ width: 720 }}>
          <Show from={k3} style={{ height: "100%" }}>
            <Panel style={{ height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-around" }}>
              <T size={44} weight={500} color={C.quiet}>One week later</T>
              <T size={150} weight={700} color={x.post.after7d < 0 ? C.short : C.long}><N to={x.post.after7d} at={k3 + 20} digits={1} suffix="%" /></T>
              <T size={38} style={{ textAlign: "center" }}>$100 on this bet would be {became(x.post.after7d)}</T>
            </Panel>
          </Show>
        </div>
      </Stage>
    </>
  );
}

function Wrapped({ x }: { x: Facts }) {
  const { at } = useCues();
  const r2 = at("r2"), six = at("r2", 2.5);
  const f = useCurrentFrame();
  const tens = Math.round(x.wrapped.winPct / 10);
  return (
    <>
      <ToolTag name="Trader Wrapped" n={4} />
      <Stage to={r2}><Screen src="clips/05-wrapped.mp4" from={2.8} focus={[1.25, 900, 400]} pushAt={40} width={1240} /></Stage>
      <Stage from={r2} gap={50}>
        <T size={44} weight={500} color={C.quiet}>{x.wrapped.name}, this year</T>
        <T size={84} weight={700}><N to={x.wrapped.trades} at={r2} /> trades posted</T>
        <div style={{ height: 300 }}>
          <Show from={six - 6} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}>
            <div style={{ display: "flex", gap: 22 }}>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} style={{ width: 96, height: 96, borderRadius: 48, background: i < tens ? C.long : C.ruleStrong, scale: String(interpolate(f, [six + i * 5, six + i * 5 + 18], [0, 1], { ...clamp, easing: spring })) }} />
              ))}
            </div>
            <T size={52}>About {tens} in every 10 made money</T>
            <T size={28} weight={500} color={C.quiet}>Counting the trades old enough to have a result</T>
          </Show>
        </div>
      </Stage>
    </>
  );
}

function Play({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const g2 = at("g2"), g3 = at("g3"), fadeAt = at("g2", 1.7);
  const flip = interpolate(f, [g3 - 6, g3 + 30], [0, 180], { ...clamp, easing: soft });
  const made = x.game.ret >= 0;
  const up = x.game.direction === "long";
  const face: React.CSSProperties = { position: "absolute", inset: 0, background: C.slab, border: `2px solid ${C.ruleStrong}`, borderRadius: 26, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26 };
  const btn = (label: string, means: string, color: string, cue: number, until: number) => {
    const on = interpolate(f, [cue, cue + 12, until, until + 12], [0, 1, 1, 0], clamp);
    return (
      <div style={{ width: 390, textAlign: "center", opacity: 0.45 + on * 0.55, scale: String(1 + on * 0.05) }}>
        <div style={{ border: `4px solid ${color}`, borderRadius: 18, padding: "26px 0" }}><T size={58} weight={700} color={color}>{label}</T></div>
        <T size={34} weight={500} style={{ marginTop: 16 }}>{means}</T>
      </div>
    );
  };
  return (
    <>
      <ToolTag name="Follow or Fade" n={5} />
      <Stage style={{ flexDirection: "row", gap: 70 }}>
        {btn("Follow", "I think it made money", C.long, g2, fadeAt)}
        {/* Only the side facing the camera is drawn, so the turn needs no backface tricks. */}
        <div style={{ width: 600, height: 560, position: "relative", transform: `perspective(2200px) rotateY(${flip > 90 ? flip - 180 : flip}deg)` }}>
          {flip <= 90 ? (
            <div style={face}>
              <T size={34} weight={500} color={C.quiet}>Trader: hidden</T>
              <T size={110} weight={700}>{x.game.name}</T>
              <T size={44} color={up ? C.long : C.short}>{up ? "They bet it goes up" : "They bet it goes down"}</T>
              <T size={36} weight={500}>Did it work in a week?</T>
            </div>
          ) : (
            <div style={{ ...face, borderColor: made ? C.long : C.short }}>
              <T size={36} weight={500} color={C.quiet}>One week later</T>
              <T size={120} weight={700} color={made ? C.long : C.short} style={{ fontFamily: MONO }}>{made ? "+" : ""}{x.game.ret.toFixed(1)}%</T>
              <T size={48}>{made ? "Follow was right" : "Fade was right"}</T>
              {x.game.trader && <T size={32} weight={500} color={C.quiet}>It was {x.game.trader}</T>}
            </div>
          )}
        </div>
        {btn("Fade", "I think it lost money", C.short, fadeAt, g3)}
      </Stage>
    </>
  );
}

function Recap({ x }: { x: Facts }) {
  const f = useCurrentFrame();
  const max = Math.max(...x.day.assets.map((a) => a.up + a.down));
  return (
    <>
      <ToolTag name="Daily Recap" n={6} />
      <Stage gap={40}>
        <T size={60} weight={700}><N to={x.day.trades} at={20} /> trades by <N to={x.day.traders} at={30} /> traders in one day</T>
        <div style={{ display: "grid", gap: 26, width: 1400 }}>
          {x.day.assets.map((a, i) => {
            const g = interpolate(f, [40 + i * 12, 80 + i * 12], [0, 1], { ...clamp, easing: spring });
            const bar = (n: number, color: string) =>
              n > 0 && (
                <div style={{ width: (n / max) * 880 * g, height: 66, background: color, borderRadius: 10, display: "flex", alignItems: "center", paddingLeft: 20, boxSizing: "border-box", overflow: "hidden" }}>
                  <T size={34} weight={700} color={C.ink}>{n}</T>
                </div>
              );
            return (
              <div key={a.symbol} style={{ display: "flex", alignItems: "center", gap: 8, opacity: Math.min(1, g * 2) }}>
                <T size={42} style={{ width: 380 }}>{a.name}</T>
                {bar(a.up, C.long)}
                {bar(a.down, C.short)}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 60 }}>
          <T size={32} weight={500} color={C.long}>Green: new bets it goes up</T>
          <T size={32} weight={500} color={C.short}>Red: new bets it goes down</T>
        </div>
      </Stage>
    </>
  );
}

function Talk({ x }: { x: Facts }) {
  const { at } = useCues();
  const f = useCurrentFrame();
  const share = Math.round((x.talk.followed / x.talk.views) * 100);
  const t2 = at("t2"), light = at("t2", 2.2);
  return (
    <>
      <ToolTag name="Talk vs Trade" n={7} />
      <Stage to={t2}><T size={110} weight={700}>Do they do what they say?</T></Stage>
      <Stage from={t2} style={{ flexDirection: "row", gap: 120 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 48px)", gap: 14 }}>
          {Array.from({ length: 100 }, (_, i) => {
            const on = i < share ? interpolate(f, [light + i * 5, light + i * 5 + 14], [0, 1], clamp) : 0;
            const pop = interpolate(f, [t2 + i * 0.7, t2 + i * 0.7 + 14], [0, 1], { ...clamp, easing: spring });
            return <div key={i} style={{ width: 48, height: 48, borderRadius: 24, background: on > 0.5 ? C.signal : C.ruleStrong, scale: String(pop * (1 + on * 0.12)) }} />;
          })}
        </div>
        <div style={{ width: 720, height: 520 }}>
          <T size={46} weight={500} color={C.quiet}>Out of every 100 opinions,</T>
          <Show from={light}>
            <T size={200} weight={700} color={C.signal} style={{ margin: "10px 0" }}><N to={share} at={light} /></T>
            <T size={50}>turned into a trade</T>
            <T size={30} weight={500} color={C.quiet} style={{ marginTop: 26 }}>{x.talk.followed} of {x.talk.views.toLocaleString("en-US")}, within a week.</T>
          </Show>
        </div>
      </Stage>
    </>
  );
}

function Cards() {
  const f = useCurrentFrame();
  return (
    <Stage style={{ flexDirection: "row", gap: 36, left: 90, right: 90 }}>
      {["card-portfolio.png", "card-wrapped.png", "card-recap.png"].map((c, i) => {
        const k = interpolate(f, [10 + i * 9, 46 + i * 9], [0, 1], { ...clamp, easing: spring });
        return <Img key={c} src={staticFile(`stills/${c}`)} style={{ width: 555, borderRadius: 14, border: `1px solid ${C.ruleStrong}`, opacity: k, translate: `0 ${(1 - k) * 120}px` }} />;
      })}
    </Stage>
  );
}

function End({ x }: { x: Facts }) {
  const { at } = useCues();
  const grow: [number, number, number] = [useIn(6), useIn(12), useIn(18)];
  return (
    <Stage gap={44}>
      <div style={{ ...row, gap: 36 }}>
        <Mark size={150} grow={grow} />
        <T size={170} weight={700}>Pegasus</T>
      </div>
      <div style={{ height: 75 }}><Show from={at("e1", 1.2)}><T size={60}>Before you copy a trader, check what they did.</T></Show></div>
      <div style={{ height: 75 }}><Show from={at("e2")}><T size={60} weight={700} color={C.signal}>pegasustrades.vercel.app</T></Show></div>
      <div style={{ height: 40 }}><Show from={at("e2", 0.8)}><T size={30} weight={500} color={C.quiet}>Real data from Centaur, captured {x.capturedAt.slice(0, 10)}. Not financial advice.</T></Show></div>
    </Stage>
  );
}

/* ------------------------------ assembly ------------------------------ */

const VIEWS: Record<string, React.FC<{ x: Facts }>> = { Problem, What, Words, How, Portfolio, Backtest, Check, Wrapped, Play, Recap, Talk, Cards, End };
/** Scenes that arrive behind the three bars: each tool, and the close. */
const SLANT = new Set(["Portfolio", "Backtest", "Check", "Wrapped", "Play", "Recap", "Talk", "End"]);

const LINES = FILM.scenes.flatMap((s) => s.lines);

/** The score, lowered while anyone is speaking, and the voice one sentence at a time. */
function Sound() {
  const volume = (f: number) => {
    const t = f / 60;
    let duck = 0;
    for (const l of LINES) duck = Math.max(duck, interpolate(t, [l.at - 0.2, l.at, l.at + l.dur, l.at + l.dur + 0.45], [0, 1, 1, 0], { ...clamp, easing: Easing.linear }));
    return (0.4 - 0.27 * duck) * interpolate(t, [FILM.total - 1.5, FILM.total], [1, 0], clamp);
  };
  return (
    <>
      <Audio src={staticFile("audio/score-explainer.wav")} volume={volume} />
      {LINES.map((l) => (
        <Sequence key={l.id} name={`Voice ${l.id}`} from={sec(l.at)} layout="none">
          <Audio src={staticFile(`audio/explainer/${l.id}.wav`)} />
        </Sequence>
      ))}
    </>
  );
}

export function Explainer({ facts }: { facts: Facts | null }) {
  if (!facts) return <AbsoluteFill style={{ background: C.ink }} />;
  return (
    <WithOpening>
      {FILM.scenes.map((s, i) => {
        const View = VIEWS[s.name];
        const next = FILM.scenes[i + 1];
        // A scene stays up under the one that wipes over it, and the last one holds to the end.
        const to = next ? next.from : FILM.total;
        const hold = next && SLANT.has(next.name) ? WIPE : 0;
        const body = (
          <AbsoluteFill style={{ background: C.ink, fontFamily: SANS, color: C.text }}>
            <View x={facts} />
          </AbsoluteFill>
        );
        return (
          <Sequence key={s.name} name={s.name} from={sec(s.from)} durationInFrames={sec(to) - sec(s.from) + hold}>
            <SceneProvider value={s}>{SLANT.has(s.name) ? <SlantReveal>{body}</SlantReveal> : body}</SceneProvider>
          </Sequence>
        );
      })}
      <Captions />
      <Sound />
    </WithOpening>
  );
}
