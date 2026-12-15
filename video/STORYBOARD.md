# Pegasus demo film: storyboard

A 92 second film of Pegasus, made from the live site and Centaur's live data on the day it was captured.
It comes in two cuts with the same shots, narration, music and numbers. Only the motion differs.

- **Plain** (`Plain` composition): the house style from the first film. Footage on a tilted slab,
  captions that rise word by word, a soft fade on every cut.
- **Motion** (`Motion` composition): the same film built by following Remotion's own agent skill,
  `remotion-best-practices` from [remotion-dev/skills](https://github.com/remotion-dev/skills).

Both are 1920 x 1080 at 60 fps, H.264 with AAC audio.

## What the skill changed

| Skill rule | What it did to the Motion cut |
|---|---|
| Multi-scene videos use `TransitionSeries` | Each cut is a slide, wipe or fade, and each transition's overlap is added back to the scene before it, so every scene still starts on its narration line |
| Light leaks as overlays on a cut | Two cuts (into the Pegasus reveal and into the end card) get a `lightLeak()` from `@remotion/effects`, screen-blended at low strength |
| `interpolate()` with `Easing.spring({damping: 200})` | Every entrance and camera push runs on a damped spring |
| `scale` and `translate` properties, `output: "perceptual-scale"` | Footage pushes in on the part that matters without the zoom feeling slow at the end |
| `<Video>` from `@remotion/media` | The live captures play through it, trimmed to where each result appears |
| Text highlights from `@remotion/rough-notation` | Hand-drawn underline, highlight and circle marks on the key numbers |
| Video layout: one thing to notice per scene, large type, a safe area | Headlines of 120 px and up, support text of 44 px and up, 140 px side margins |

The Motion cut also draws some data as graphics: the two backtest curves, the long and short bars for each
holding, three Follow or Fade cards that flip to their 7-day result, and a grid of 2,000 dots with the
views that became trades lit up.

## Opening

Both cuts open on the site's loader for 2.4 seconds: the Pegasus gallops over a row of candles, flies off,
and three bars in the colours of the mark wipe across to uncover the first shot. It is drawn in
`src/Opening.tsx`, with its own sound from `scripts/opening.mjs`. The times below count from the end of the opening.

## Shot list

| Time (s) | Shot | Narration | On screen |
|---|---|---|---|
| 0 to 5.2 | Hook | You follow traders on X and Telegram. Do you know what they actually did? | The question in large type |
| 5.2 to 10.5 | Brand | This is Pegasus. Seven tools on Centaur's record of real trades. | Mark and name |
| 10.5 to 15.8 | Home | Centaur turns public calls into tracked trades. Pegasus puts that record to work. | Home page and the seven tools |
| 15.8 to 25.2 | Portfolio Check | Start with what you hold. On Bitcoin, 91 tracked traders are long, and 22 are short. | BTC SOL NVDA HYPE typed in, then the result |
| 25.2 to 35.6 | Copy Backtest | Backtest copying the top ten by win rate: plus seven dollars over 26 calls. The fifty most active: minus 3,600. | Headline, then the two curves |
| 35.6 to 45.2 | Check a Post | Paste a post. Pegasus shows the trades Centaur read from it, and how each one moved. | A Telegram post and its six trades |
| 45.2 to 54.7 | Trader Wrapped | Trader Wrapped sums up a year. 112 calls, 62 percent won. | Persona, calls, win rate |
| 54.7 to 64.2 | Follow or Fade | A daily game. Ten real calls, the trader hidden. Did it make money in a week? | Calls and their 7-day moves |
| 64.2 to 70.5 | Daily Recap | 93 trades from 39 traders in the past day. | Counts for the last 24 hours |
| 70.5 to 79 | Talk vs Trade | Of the last 2,000 opinions traders posted, 177 became a trade within a week. | The share that followed through |
| 79 to 84 | Cards | Every answer is a card you can share. | The Wrapped, Portfolio and Recap cards |
| 84 to 90 | End | Pegasus. See what the traders you follow actually did. Not financial advice. | Name, line, pegasustrades.vercel.app |

The numbers above are from the capture of 14 Dec 2026. A new capture changes them on screen. The narration
text in `src/narration.json` is written by hand, so check it against `capture/out/data.json` after recapturing.

## Honesty rules for the film

- Live data only. If the capture comes back as sample data, do not publish the film.
- Backtest figures are said as a backtest, never as returns someone made.
- No X or Telegram logos; posts appear in a neutral frame.
- The end card says "Not financial advice".

## Make it

From `video/`, with the site running or deployed:

1. `node capture/record.mjs https://pegasustrades.vercel.app` records the clips, cards and `data.json` into `capture/out/`.
2. `node scripts/voice.mjs` voices the narration with edge-tts (set `EDGE_TTS` to its path if it is not on PATH).
3. `node scripts/score.mjs` writes the music, and `node scripts/opening.mjs` the sound of the opening.
4. `npx remotion render src/index.ts Plain out/pegasus-plain.mp4 --public-dir=capture/out`
5. `npx remotion render src/index.ts Motion out/pegasus-motion.mp4 --public-dir=capture/out`
