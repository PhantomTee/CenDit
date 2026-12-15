/** The shot list both cuts share, in seconds. The narration in narration.json is timed to it. */
export const SHOTS = [
  { name: "Hook", from: 0, to: 5.2 },
  { name: "Brand", from: 5.2, to: 10.5 },
  { name: "Home", from: 10.5, to: 15.8 },
  { name: "Portfolio", from: 15.8, to: 25.2 },
  { name: "Backtest", from: 25.2, to: 35.6 },
  { name: "Check", from: 35.6, to: 45.2 },
  { name: "Wrapped", from: 45.2, to: 54.7 },
  { name: "Play", from: 54.7, to: 64.2 },
  { name: "Recap", from: 64.2, to: 70.5 },
  { name: "Talk", from: 70.5, to: 79.0 },
  { name: "Cards", from: 79.0, to: 84.0 },
  { name: "End", from: 84.0, to: 90.0 },
] as const;

export type ShotName = (typeof SHOTS)[number]["name"];
export const TOTAL_SECONDS = 90;

/** The loader plays for this long before the shot list starts. Shots, narration and score keep their own clock. */
export const OPENING_SECONDS = 2.4;

/** Where each tool's capture starts showing results, in clip seconds (the first two seconds are a blank page). */
export const CLIP = {
  home: { src: "clips/01-home.mp4", from: 2.3 },
  portfolioTyping: { src: "clips/02-portfolio.mp4", from: 2.6 },
  portfolio: { src: "clips/02-portfolio.mp4", from: 14.6 },
  backtest: { src: "clips/03-backtest.mp4", from: 4.6 },
  check: { src: "clips/04-check.mp4", from: 4.2 },
  wrapped: { src: "clips/05-wrapped.mp4", from: 2.8 },
  play: { src: "clips/06-play.mp4", from: 2.4 },
  recap: { src: "clips/07-recap.mp4", from: 2.4 },
  talk: { src: "clips/08-talk.mp4", from: 3.8 },
} as const;
