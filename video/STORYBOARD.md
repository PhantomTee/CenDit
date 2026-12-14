# CenDit promo: storyboard and motion plan

A 90 second launch film for Centaur Audit, cut like a product launch rather than a screen tour.
Real footage of the live site sits inside motion graphics that are drawn in code from the same live data,
so every number on screen is a real Centaur number on the day it was rendered.

- Format: 1920 x 1080 at 60 fps, H.264. A 9:16 cut of 30 to 40 seconds for X and Shorts follows from the same scenes.
- Tool: [Remotion](https://www.remotion.dev) (video written in React). Scenes are components, the data is `capture/out/data.json`,
  footage is `capture/out/clips/*.mp4` and `capture/out/stills/*.png` at 2x. Free for individuals; check their licence page before any commercial use.
- Sound: one music bed at about 100 to 110 BPM. Every cut and pop lands on a beat. Light sound design: ticks for numbers, soft whooshes for camera moves.
- Words: on-screen type only, no voiceover. Every line is short enough to read at a glance.

## Visual language

Taken from the product, so the film looks like CenDit and nothing else.

| Token | Value | Use |
|---|---|---|
| Ink | `#111214` | Every background. Matte, no gradients except the map's soft vignette |
| Slab | `#191a1d` | Cards and device frames |
| Text | `#ecedef` | Type |
| Quiet | `#92969e` | Secondary type, rules |
| Long | `#2bd48b` | Only for long, rising and Pass |
| Short | `#ff5a5f` | Only for short, falling and Fail |
| Signal | `#5b9bff` | The brand bar, the cursor, focus |

- Type: Geist for words, JetBrains Mono with tabular figures for every number. Numbers never jiggle while they count.
- One signature move: **the drop**. A row on a ranked list detaches and falls along a slope to its rank by trust. It opens the film,
  it is the transition into the dashboard, and it closes the film. Everything else stays calm around it.
- Camera: footage sits on a slab with a 1 px rule, tilted in 3D (about 14 degrees on X), and settles flat as it is read. Moves ease out
  (cubic 0.16, 1, 0.3, 1), never linear. Nothing bounces except the map's bubbles, which use real spring physics.
- Cursor: a drawn cursor, not the recorded one, so it glides on curves and clicks with a small ring.
- Colour rule: green and red appear only when the data says long or short. Nothing is coloured for decoration.

## Shot list

Times are at 60 fps. Copy in quotes is the on-screen text, built from live data where marked {like this}.

| # | Time | Picture | Motion | Type |
|---|---|---|---|---|
| 1 | 0:00 to 0:05 | Black. A leaderboard of the top 10 by return assembles row by row in mono type: rank, name, return | Rows type in on ticks, 80 ms apart. Returns count up | "The leaderboard says copy {headline #1}." |
| 2 | 0:05 to 0:10 | The biggest faller's row lifts out of the list | **The drop**: the row slides down a slope line to its rank by trust, the line drawing in red behind it. The rest of the list dims | "The audit says {#3 to #33}." |
| 3 | 0:10 to 0:14 | The slope line straightens into the brand's two bars | Line morphs into the mark, title wipes on | "CenDit. Centaur Audit." then "Do not copy the headline. Audit the trader." |
| 4 | 0:14 to 0:22 | Three reasons a record misleads, from real downgrade counts | Each reason is a word that snaps in with its count: "Too few scored calls x{n}", "One lucky win x{n}", "Only ever long x{n}". Bars grow under each | "Returns are loud. Records are quiet." |
| 5 | 0:22 to 0:34 | **Dashboard** footage (clip 01) on a tilted slab | Slab flies in and settles flat. Camera pushes onto the five tiles as their numbers count, then onto the slope chart as one line lights | "{N} traders re-scored out of 100." / "{x} of {N} pass." |
| 6 | 0:34 to 0:44 | **Audit receipt** of the biggest faller (clip 02) | Page scrolls under a fixed frame. Each downgrade reason is pulled out of the page into its own floating label | "Every downgrade has a receipt." |
| 7 | 0:44 to 0:49 | **Audit Card** (still `card-trader.png`) | The card lifts out of the receipt, flips 180 degrees, lands in a plain social post frame | "One click. A card for X and Telegram." |
| 8 | 0:49 to 1:04 | **Position Map**, drawn natively from live map data, not footage | Bubbles burst from the centre on springs and settle into the real layout. Cluster lines draw on. Camera dollies through the biggest cluster. Then the map filters to {split asset}: bubbles part into a long camp and a short camp | "Where the top traders hold right now." then "On {SOL}, traders who pass the audit are {short}. The rest are {long}." |
| 9 | 1:04 to 1:08 | **Split card** (still `card-split.png`) | Card slams in from the camps, with a short shake on the beat | "Share any asset's split." |
| 10 | 1:08 to 1:16 | **Everything else** as a wall: Find a trader (clip 05), Theses, Signals, Simulator, Compare, Watchlist, Methodology | Six screens fly into a 3 x 2 bento wall, each playing its own clip; the palette screen takes the centre as letters type | "Find any trader Centaur tracks. Ctrl K." |
| 11 | 1:16 to 1:21 | **Light and dark**, and **phone** | A diagonal wipe flips the whole wall from dark to light and back. A phone frame rises with the map (clip 14) | "Light. Dark. Pocket." |
| 12 | 1:21 to 1:30 | End card | The drop one last time: a row falls and lands as the URL | "Do not copy the headline. Audit the trader." / "cendit.vercel.app" / "Built on live Centaur data. Not financial advice." |

## What makes it land

- **Real numbers in the type.** Shots 1, 2, 4, 5 and 8 read `data.json`, so the film quotes the live leaderboard the day it is rendered.
  Re-render on submission day and every number is current.
- **The map is redrawn, not recorded.** The bubble scene is rendered as vectors from the same data and the same cluster rule, so it stays
  razor sharp at any zoom and the camera can fly through it.
- **One idea, repeated.** The drop opens, transitions and closes the film. Motion designers will read it as a system, not a set of effects.
- **Restraint.** One accent per shot, matte black, no glows, no lens flares, no stock transitions.

## Honesty rules for the film

- Only live data. The final render waits until the site shows `Live Centaur data`; the sample-data footage in `capture/out` is reference only.
- Audit Scores, verdicts and clusters are called Centaur Audit computations wherever the film explains them.
- No claim of returns, advice or a complete trading record. The end card says "Not financial advice."
- The social post frame is a plain neutral frame. No X or Telegram logos or interface copies.

## Production steps

1. Key live in Vercel, redeploy, then `npm run capture -- https://cendit.vercel.app` re-records every clip, still and `data.json` from live data.
2. Scaffold Remotion in `video/`, build shared parts first: slab frame, cursor, counters, the drop, type styles.
3. Build shots in order, rendering stills to check each one before moving on.
4. Music and sound design last, cut to the beat grid.
5. Render 16:9, then the 9:16 cut, and review both at full size.
