# Pegasus demo film: storyboard

The demo film is the **explainer** (`Explainer` composition), 2 minutes 54 seconds long. It is for someone who
has never traded. There are also two faster 92 second cuts, described further down. All of them use the live
site and Centaur's live data on the day it was captured.

## The explainer

It says what every word and number means the first time it comes up, and each sentence has its own picture.
The sentence being spoken is also written on screen, so it works with the sound off.

| Part | What it explains |
|---|---|
| Problem | People tell you what to buy. Who checks if they were right? |
| What Pegasus is | A free website that looks up the trades people posted and shows how each one turned out |
| Two words | Long is a bet the price goes up. Short is a bet it goes down |
| How it works | Someone posts, Centaur records it and watches the price, Pegasus answers |
| Portfolio Check | One dot per trader: 91 bet Bitcoin goes up, 22 bet it goes down |
| Copy Backtest | Pretend money. Find the ten most accurate traders, then put a pretend $100 into each trade they make next and take it out a week later |
| Check a Post | One real post, what it was betting on, and how it stood a week later |
| Trader Wrapped | One trader's year: 112 trades, about 6 in every 10 made money |
| Follow or Fade | A real trade with the trader hidden. Guess, then see the answer |
| Daily Recap | What traders did in one day |
| Talk vs Trade | Out of every 100 opinions, about 9 turned into a trade within a week |
| End | Name, line, address, capture date, "Not financial advice" |

The backtest gets the most time because it is the easiest to misread. It shows one $100 going into one trade
before it shows any total. Then all 26 results are added up ($7 ahead), and the same is done for the 1,975
trades of the 50 busiest traders ($3,610 down). Those totals cover very different numbers of trades, so it ends
on what a single $100 became on average: $100.29 against $98.17.

The script and its timings are in `src/explainer/script.json`. Pictures are cued to sentences by id, so after
a script change you voice it again and the film follows. The numbers on screen come from
`capture/out/data.json`; the spoken ones are written by hand, so check them after a new capture.

## The two faster cuts

They share the same shots, narration, music and numbers. Only the motion differs.

- **Plain** (`Plain` composition): the house style from the first film. Footage on a tilted slab,
  captions that rise word by word, a soft fade on every cut.
- **Motion** (`Motion` composition): the same film built by following Remotion's own agent skill,
  `remotion-best-practices` from [remotion-dev/skills](https://github.com/remotion-dev/skills).

All three films are 1920 x 1080 at 60 fps, H.264 with AAC audio.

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

All three films open on the site's loader for 2.4 seconds: the Pegasus gallops over a row of candles, flies off,
and three bars in the colours of the mark wipe across to uncover the first shot. It is drawn in
`src/Opening.tsx`, with its own sound from `scripts/opening.mjs`. The times below count from the end of the opening.

## Shot list for the faster cuts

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
4. For the explainer: `node capture/home-still.mjs https://pegasustrades.vercel.app`, `node scripts/voice-explainer.mjs`,
   `node scripts/score-explainer.mjs`, then `npx remotion render src/index.ts Explainer out/pegasus-explainer.mp4 --public-dir=capture/out`
5. `npx remotion render src/index.ts Plain out/pegasus-plain.mp4 --public-dir=capture/out`
6. `npx remotion render src/index.ts Motion out/pegasus-motion.mp4 --public-dir=capture/out`
