import React from "react";
import { AbsoluteFill, Audio, Composition, Sequence, interpolate, staticFile } from "remotion";
import narration from "./narration.json";
import { loadFilm, type Film } from "./data";
import { C, FPS } from "./theme";
import { Opening } from "./scenes/Opening";
import { Brand } from "./scenes/Brand";
import { Reasons } from "./scenes/Reasons";
import { Card, Dashboard, End, LightDark, Receipt, SplitCard, Wall } from "./scenes/Footage";
import { MapScene } from "./scenes/MapScene";

/** The shot list, in frames at 60 fps. Each scene gets its own local clock. */
export const SHOTS: { name: string; from: number; dur: number; render: (film: Film) => React.ReactNode }[] = [
  { name: "Opening", from: 0, dur: 600, render: (film) => <Opening film={film} /> },
  { name: "Brand", from: 600, dur: 240, render: (film) => <Brand film={film} /> },
  { name: "Reasons", from: 840, dur: 480, render: (film) => <Reasons film={film} /> },
  { name: "Dashboard", from: 1320, dur: 720, render: (film) => <Dashboard film={film} /> },
  { name: "Receipt", from: 2040, dur: 600, render: (film) => <Receipt film={film} /> },
  { name: "Card", from: 2640, dur: 300, render: (film) => <Card film={film} /> },
  { name: "Map", from: 2940, dur: 900, render: (film) => <MapScene film={film} /> },
  { name: "SplitCard", from: 3840, dur: 240, render: (film) => <SplitCard film={film} /> },
  { name: "Wall", from: 4080, dur: 480, render: () => <Wall /> },
  { name: "LightDark", from: 4560, dur: 300, render: () => <LightDark /> },
  { name: "End", from: 4860, dur: 540, render: (film) => <End film={film} /> },
];

const TOTAL = 5400;

/** Music level: 0.42 in the clear, ducked to 0.13 while a line is spoken, fading out at the end. */
const MUSIC = 0.42;
const DUCKED = 0.13;
const RAMP = 0.25 * FPS;
function musicVolume(f: number) {
  let v = MUSIC;
  for (const line of narration.lines) {
    const a = line.at * FPS, b = (line.at + (line.dur ?? 4)) * FPS;
    const d = interpolate(f, [a - RAMP, a, b, b + RAMP * 2], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    v = Math.min(v, MUSIC - (MUSIC - DUCKED) * d);
  }
  return v * interpolate(f, [TOTAL - 1.5 * FPS, TOTAL], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

function Sound() {
  return (
    <>
      <Audio src={staticFile("audio/score.wav")} volume={musicVolume} />
      {narration.lines.map((line) => (
        <Sequence key={line.id} name={`Voice ${line.id}`} from={Math.round(line.at * FPS)} layout="none">
          <Audio src={staticFile(`audio/voice-${line.id}.mp3`)} volume={1} />
        </Sequence>
      ))}
    </>
  );
}

function Promo({ film }: { film: Film | null }) {
  if (!film) return <AbsoluteFill style={{ background: C.ink }} />;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {SHOTS.map((s) => (
        <Sequence key={s.name} name={s.name} from={s.from} durationInFrames={s.dur}>
          {s.render(film)}
        </Sequence>
      ))}
      <Sound />
    </AbsoluteFill>
  );
}

export function Root() {
  return (
    <Composition
      id="Promo"
      component={Promo}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={TOTAL}
      defaultProps={{ film: null as Film | null }}
      calculateMetadata={async () => ({ props: { film: await loadFilm() } })}
    />
  );
}
