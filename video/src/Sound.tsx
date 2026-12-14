import React from "react";
import { Audio, Sequence, interpolate, staticFile } from "remotion";
import narration from "./narration.json";
import { FPS } from "./theme";
import { TOTAL_SECONDS } from "./timeline";

/** Music level: 0.42 in the clear, ducked to 0.13 while a line is spoken, fading out at the end. */
const MUSIC = 0.42;
const DUCKED = 0.13;
const RAMP = 0.25 * FPS;
const TOTAL = TOTAL_SECONDS * FPS;

function musicVolume(f: number) {
  let v = MUSIC;
  for (const line of narration.lines) {
    const a = line.at * FPS;
    const b = (line.at + (line.dur ?? 4)) * FPS;
    const d = interpolate(f, [a - RAMP, a, b, b + RAMP * 2], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    v = Math.min(v, MUSIC - (MUSIC - DUCKED) * d);
  }
  return v * interpolate(f, [TOTAL - 1.5 * FPS, TOTAL], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

/** The same score and voice under both cuts, so the only difference between them is the picture. */
export function Sound() {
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
