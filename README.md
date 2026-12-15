# Pegasus

See what the traders you follow actually did.

Pegasus reads Centaur's record of public trade calls on X and Telegram and answers the questions a follower has. Am I on the same side as the traders I follow? Would copying the best of them have paid? Did they really take the trade they posted? It is one site with seven tools, all on live Centaur data.

Live: https://pegasustrades.vercel.app

Repository: https://github.com/PhantomTee/CenDit

## The seven tools

| Tool | The question it answers | What you do |
|---|---|---|
| [Portfolio Check](https://pegasustrades.vercel.app/portfolio) | Are the traders I follow with me or against me? | Type your tickers. For each one you see how many tracked traders hold it long and short right now, who they are, the latest trades on it, and how long and short calls on it did over the last 180 days. |
| [Copy Backtest](https://pegasustrades.vercel.app/backtest) | Would copying the top traders have paid? | Choose how to pick traders (win rate, average, median or Sharpe), how many, how long to hold and which side. Pegasus picks on one period and replays their calls in the next period, $100 a call, against the 50 most active traders. |
| [Check a Post](https://pegasustrades.vercel.app/check) | Did they actually take this trade? | Paste a link to a post on X or Telegram. You get the trade Centaur read from it, its 1D, 7D and 30D returns, whether it is still open, and the trader's record on that asset. |
| [Trader Wrapped](https://pegasustrades.vercel.app/wrapped) | What did this trader's year look like? | Pick or search a trader. You get their calls this year, win rate, best and worst call, favourite asset, longest winning streak, longest hold, busiest month and a persona from fixed rules. |
| [Follow or Fade](https://pegasustrades.vercel.app/play) | Can you tell a good call from a bad one? | Ten real calls a day, at least a week old, with the trader hidden. You choose follow or fade, then see the 7D result and who made the call. Everyone gets the same round on the same day. |
| [Daily Recap](https://pegasustrades.vercel.app/recap) | What did traders do in the last 24 hours? | Trades read, traders active, what they opened and closed per asset, and the latest calls with links to the posts. |
| [Talk vs Trade](https://pegasustrades.vercel.app/talk) | Do they trade what they post? | How often a trade view (an opinion with no position) became a real position on the same asset and side within 7 days, per trader and per asset. |

Wrapped, Portfolio Check and Daily Recap each have a share card: a 1200 x 630 PNG that shows as the link preview on X and Telegram, with a Download PNG button. Ctrl K (Cmd K on a Mac) finds any trader in Centaur's directory and opens their Wrapped.

### Why these seven

Centaur already covers discovery, trader profiles, the feed, following, alerts and its own signals. We looked for what followers ask that Centaur does not answer yet. Centaur's docs say its signals are not a backtest, and there is no view of your own holdings. Copy Backtest and Portfolio Check fill those two gaps. The other five turn the same record into things people share: a link check, a yearly recap, a daily game and a daily summary.

## How Centaur data drives it

Every number comes from the Centaur API v2. The browser never calls Centaur; it calls this app's own routes, which call Centaur from the server with the key.

| Tool | Centaur reads |
|---|---|
| Portfolio Check | `GET /assets` (ticker to asset), `GET /assets/positioning` (one asset per call), `GET /positions/open` (who holds it now), `GET /traders/rankings` with `assetIds` (best record on the asset), `GET /positions` (calls in the last 180 days), `GET /feed` (latest trades), `GET /traders` (names and avatars) |
| Copy Backtest | `GET /traders/rankings` twice: by the chosen metric with `minPositions=5`, and by `position_count` for the comparison pool, both on the pick period. Then `GET /positions` for those traders in the test period, using each position's `timeBasedPerformances` |
| Check a Post | `GET /traders?search=` (the handle), `GET /messages` (the post, matched by URL), `GET /events` (trades from that message), `GET /positions?positionIds=` (returns), `GET /positions/open`, `GET /positions` (12 months, for the record) |
| Trader Wrapped | `GET /traders`, `GET /positions` and `GET /events?types=close` since 1 January, `GET /activity-summaries` (posts this year), `GET /traders/rankings` by `position_count` for the picker |
| Follow or Fade | `GET /traders/rankings` by `position_count`, `GET /positions` opened 8 to 120 days ago with a ready 7D return, `GET /events` and `GET /messages` for the post link |
| Daily Recap | `GET /feed` for the last 24 hours, `kinds=trade` |
| Talk vs Trade | `GET /views` (trade views, a Centaur beta that needs the `views.read` scope) and `GET /positions` for the same traders |

### What is Centaur's and what is ours

Centaur's: traders, posts, trade events, positions, prices, the 1D, 7D and 30D return snapshots, rankings, positioning and trade views.

Ours, and labelled as ours on screen: the stance on each holding, the backtest profit and curve, the matching of a link to a post, the Wrapped facts and persona, the game round and score, the recap tallies and the follow-through rate. Each is a fixed rule in [src/lib/pegasus/calc.ts](src/lib/pegasus/calc.ts), with a test.

The main rules:

- A holding leans your way when at least twice as many tracked traders hold it long as short. You are assumed to be long what you hold.
- Copy Backtest never lets the pick period and the test period overlap. The test period ends one holding period before today, so every call in it has a known return. Profit is $100 per call at Centaur's snapshot, with no fees, slippage or sizing.
- A trade view counts as followed through when the same trader opened the same side on the same asset within 7 days after posting it.
- The Wrapped persona is the first rule that matches, in this order: 60 or more calls (The Machine), 65% or more won over at least 8 scored calls (The Sniper), half of all calls on one asset (The Specialist), more than 60% shorts (The Contrarian), a 60 day hold (Diamond Hands), 90% or more longs (The Permabull), otherwise The Allrounder. The rule is printed under the name.

## Quick start

You need Node.js 20 or newer and npm.

```powershell
git clone https://github.com/PhantomTee/CenDit.git pegasus
```

```powershell
cd pegasus
```

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and set `CENTAUR_API_KEY=` to your key. Then:

```powershell
npm run dev
```

Open http://localhost:3000. With no key the app runs on a fictional sample dataset. Every screen and card then says "Sample data, not live". Once a key is set and the server restarts, the sample data is gone.

On macOS or Linux use `cp .env.example .env.local` instead of `Copy-Item`.

## Getting a Centaur API key

1. Create a Centaur account and verify your email.
2. Create a key at https://app.centaur.io/settings/api-keys.
3. Register for the challenge at https://www.centaur.io/campaigns/builder-challenge.
4. Put the key in `.env.local`, or in your host's environment variables, as `CENTAUR_API_KEY`.

The key stays on the server. Do not commit it, paste it into chat, prefix it with `NEXT_PUBLIC_` or put it in a screenshot. `.env.local` is in `.gitignore`.

Talk vs Trade needs the `views.read` scope. Without it the screen says so and the other six tools work as normal.

## Configuration

| Variable | Required | Default | Effect |
|---|---|---|---|
| `CENTAUR_API_KEY` | For live data | empty | Turns on live mode. Empty means sample mode. |
| `CENTAUR_API_BASE` | No | `https://api.centaur.io/v2` | API base URL. |
| `PORT` | No | `3000` | Port for `npm start`. Most hosts set it. |
| `SITE_URL` | No | the Vercel production domain, else `http://localhost:3000` | Address used in share links and preview images. |

## Architecture

One Next.js 15 App Router project in TypeScript strict mode. There is no database.

- [src/lib/centaur/client.ts](src/lib/centaur/client.ts) is the only code that talks to Centaur. It sets `x-api-key`, times out after 20 seconds, maps 401, 403, 422, 429, 503 and 504 to typed errors, and logs method, path, code and request ID only. It imports `server-only`, so a client import fails the build.
- [src/lib/pegasus/service.ts](src/lib/pegasus/service.ts) holds the reads for each tool. It pages through lists up to a fixed number of pages and says on screen when Centaur had more than it read.
- [src/lib/pegasus/calc.ts](src/lib/pegasus/calc.ts) holds the rules as pure functions.
- [src/lib/pegasus/cards.tsx](src/lib/pegasus/cards.tsx) draws the share cards with `next/og`; [src/app/api/card/[kind]/route.tsx](src/app/api/card/[kind]/route.tsx) serves them.
- [src/lib/cache.ts](src/lib/cache.ts) is an in-memory cache. Rankings 60 minutes, positions and events 15 minutes, the feed 5 minutes, assets 6 hours. Requests that arrive together share one upstream call. If Centaur fails, the last good copy is served under a stale banner.
- On a 429 the client stops calling Centaur until `Retry-After` passes (15 minutes if absent). There is no retry loop.
- [src/lib/centaur/sample.ts](src/lib/centaur/sample.ts) answers the same paths with sample data shaped like the API, so every tool runs without a key.
- API routes: `/api/portfolio`, `/api/backtest`, `/api/check`, `/api/wrapped`, `/api/wrapped/[id]`, `/api/play`, `/api/recap`, `/api/talk`, `/api/card/[kind]`, `/api/traders/search`, `/api/health`.

This project started as Centaur Audit, a leaderboard ranked by our own trust score. We replaced it: a hand-weighted score was hard to explain and harder to defend. Its old addresses now redirect to the Pegasus tool that replaced them, and its scoring code and tests are still in `src/lib/audit`.

## Limits

- Returns are percentage moves at fixed 1D, 7D and 30D snapshots after a position opened. They are not realised profit, not net of fees and not portfolio return.
- Centaur has no position size, margin or account balance. The backtest assumes $100 a call and says so.
- Centaur sees only the trades a trader chose to post. Nothing here is a full trading record.
- Holder counts on Portfolio Check cover up to 400 open positions per asset. The screen says when an asset has more.
- Check a Post searches 2 hours either side of an X post's time (read from the post ID) and the trader's last 1,000 posts within 90 days for Telegram. Older posts show as "not read".
- Trader Wrapped reads up to 1,000 positions per trader this year. Centaur's ranking count for a trader can differ from the positions it lists, so the picker shows the ranking order without its count.
- Talk vs Trade reads up to 2,000 views from the last 21 days.
- None of this is financial advice.

## Testing

```powershell
npm test
```

82 unit tests in `tests/`. [tests/pegasus.test.ts](tests/pegasus.test.ts) covers the seven tools: ticker cleaning, the stance rule, backtest profit and drawdown, that pick and test periods never overlap, X and Telegram link parsing, the Wrapped streak and persona order, the daily game seed, follow-through and the recap tallies. The other files cover the Centaur client (the key is sent and never logged, 429 backs off), HTML sanitising and caching.

```powershell
npm run typecheck
```

To check the key never reaches the browser, build with the key set, then scan the bundles:

```powershell
npm run build
```

```powershell
npm run check:key
```

## Deployment

The live site runs on Vercel. The project is connected to this repository, so every push to `main` deploys.

1. Add the key once: `vercel env add CENTAUR_API_KEY --environment production --sensitive` (`vercel.cmd` in Windows PowerShell). Type the key at the prompt.
2. Push a commit or run `vercel deploy --prod`.
3. Open `https://pegasustrades.vercel.app/api/health`. It should show `"mode": "live"` and `"keyConfigured": true`.

A Render blueprint, [render.yaml](render.yaml), is kept as an alternative host.

## Demo

**[Watch the demo film](video/pegasus-explainer.mp4)**. It is a 2 minute 54 second explainer that uses real data and assumes you have never traded. The script is in [video/src/explainer/script.json](video/src/explainer/script.json) and the storyboard in [video/STORYBOARD.md](video/STORYBOARD.md).

There are also two faster 92 second cuts of the same site: `Plain`, in our own house style, and `Motion`, which follows Remotion's agent skill, [remotion-best-practices](https://github.com/remotion-dev/skills).

To rebuild it:

1. `cd video`, then `npm install`.
2. `npm run capture -- https://pegasustrades.vercel.app` records clips, stills and `data.json` from the live site.
3. `node capture/home-still.mjs https://pegasustrades.vercel.app` takes the picture of the home page.
4. `pip install edge-tts`, then `node scripts/voice-explainer.mjs` records the voice. `node scripts/score-explainer.mjs` writes the music in code, and `node scripts/opening.mjs` writes the sound of the opening.
5. `npx remotion render src/index.ts Explainer out/pegasus-explainer.mp4 --public-dir=capture/out`. The storyboard has the steps for the other two cuts.

## How the copy was written

All text a person reads (this README, the screens, the cards and the narration) was checked against Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) with a small skill in [.claude/skills/plain-writing](.claude/skills/plain-writing). Its checker flags puffery, vague attribution, stock phrases, em dashes and other tells:

```powershell
node .claude/skills/plain-writing/check.mjs README.md
```

## Credits

Data from [Centaur](https://docs.centaur.io) ([API reference](https://api.centaur.io/v2/docs)). Built for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge). Fonts: Geist and JetBrains Mono, both under the SIL Open Font License.

## Submission checklist

- [ ] Live link shows "Live Centaur data"
- [ ] Repository is public with no `.env.local`
- [ ] Demo film posted on X tagging @centaur_io
- [ ] API key ID ready for the form (the ID, never the key)
- [ ] Submitted before 16 December 2026, 23:59 UTC
