import React from "react";
import { Composition } from "remotion";
import { loadFilm, type Film } from "./data";
import { FPS } from "./theme";
import { TOTAL_SECONDS } from "./timeline";
import { Plain } from "./plain/Plain";
import { Motion } from "./motion/Motion";

/**
 * Two cuts of the same 90 second film: the same shots, narration, score and live data.
 * Plain is the house style. Motion follows Remotion's remotion-best-practices skill.
 */
export function Root() {
  const shared = {
    width: 1920,
    height: 1080,
    fps: FPS,
    durationInFrames: TOTAL_SECONDS * FPS,
    defaultProps: { film: null as Film | null },
    calculateMetadata: async () => ({ props: { film: await loadFilm() } }),
  };
  return (
    <>
      <Composition id="Plain" component={Plain} {...shared} />
      <Composition id="Motion" component={Motion} {...shared} />
    </>
  );
}
