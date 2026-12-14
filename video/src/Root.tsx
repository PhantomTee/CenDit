import React from "react";
import { AbsoluteFill, Composition, Sequence } from "remotion";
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

function Promo({ film }: { film: Film | null }) {
  if (!film) return <AbsoluteFill style={{ background: C.ink }} />;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {SHOTS.map((s) => (
        <Sequence key={s.name} name={s.name} from={s.from} durationInFrames={s.dur}>
          {s.render(film)}
        </Sequence>
      ))}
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
