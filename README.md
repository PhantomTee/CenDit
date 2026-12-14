# Centaur Audit

**Do not copy the headline. Audit the trader.**

Centaur Audit re-ranks public social traders by a transparent Audit Score instead of headline return, shows a receipt explaining every downgrade, links every claim back to the original post, audits the theses those traders back, lets you paper-copy a trader with every assumption stated on screen, and turns any trader's audit into a shareable Audit Card that unfolds as an image when the link is posted on X or Telegram. A trader can post a 400 percent winner and still be a bad person to follow: the sample may be tiny, one asset may carry the record, the trader may only ever be long, the windows may contradict each other, and many positions may never have been scored. Headline leaderboards hide this. Centaur Audit scores it and explains it in plain language, using only Centaur data.

Live link: https://cendit.vercel.app (Vercel, deployed from `main`. It shows labelled sample data until `CENTAUR_API_KEY` is set in Vercel.)

**Screens.** A dense trading-terminal layout in light and dark themes (Dark, Light or follow the system), with an icon rail, a figures bar and framed panels, and a phone layout with a bottom tab bar. Ctrl K (Cmd K on a Mac) finds any trader or screen. The home screen is an audit dashboard: overview figures, a slope chart from rank by return (Centaur's order by mean return) to rank by trust (our order by Audit Score), the most common downgrade reasons, and the leaderboard with a Rank by return / Rank by trust toggle. Rows that move flash, and each row shows how far it moved, for example `-30`. Each trader opens a receipt with a rule-based verdict, a six-part score breakdown with the raw Centaur values, a 1D/7D/30D consistency table, concentration and direction bias, evidence quality, open positions and a position history linked to the source posts.

## 1. What it does

| # | Feature | Status |
|---|---|---|
| 1 | Audited leaderboard with Headline / Audited toggle, rank change, highlight on move, filters for window, platform, direction bias, asset focus, minimum scored positions and Pass only, freshness label | Built |
| 2 | Trader receipt: verdict, score breakdown with raw values, consistency view with contradiction flag, concentration and bias, evidence quality, open positions, position history with source links | Built |
| 3 | Thesis audit: list and detail, mustBeTrue, wrongIf, backers with Audit Scores and bands, Thesis Strength with its rule shown, trader to thesis to backer to receipt navigation, agree or disagree feedback in live mode | Built |
| 4 | Paper copy simulator: allocation, delay, fee, slippage, optional typed starting balance, equity curve, assumptions on the same screen at the same size | Built |
| 5 | Compare up to three traders, browser-only watchlist with score at add versus score now | Built |
| 6 | Signal context: Crowd Fade, Smart Money vs Crowd, Trending, compared with what audited passing traders hold; graceful 503 and 504 states; asset lookup with ambiguous-reference handling | Built |
| 7 | Methodology page with every formula, weight, threshold, band and the worked example | Built |
| 8 | Audit Card: every receipt link shows a 1200 x 630 preview image on X and Telegram with the score on its 0 to 100 band scale, the band, a plain-English verdict, the main reasons, coverage, and the drop from rank by return to rank by trust drawn as a slope. Share on X, Share on Telegram, Copy link and Download PNG on the receipt; nothing is posted automatically | Built |
| 9 | Trader search: audit any trader in the Centaur trader directory by name or handle, not only the top 50 | Built |
| 10 | Position map: an interactive bubble map of the top 50 traders, each bubble sized by the positions they hold open now. Traders holding the same assets on the same side join into coloured clusters. Pick one asset to split its holders into a long camp and a short camp, with a flag when traders who pass the audit sit on the other side from the rest. Ranked trader list with search and show or hide per trader, colour by cluster, audit band or side, drag, zoom and a table view. Every asset has its own link (`/map/SOL`) that opens the map on it and shows a split card when posted on X or Telegram: the asset's long and short camps, one dot per trader, solid when they pass the audit. Download PNG saves the card | Built |
| - | Webhooks | Not built, see Architecture |

Nothing from the priority list was cut.

## 2. How Centaur data drives it

The browser never calls Centaur. It calls this app's `/api/*` routes, which call Centaur through `src/lib/centaur/client.ts`.

| Screen | Centaur endpoint | What it supplies |
|---|---|---|
| Leaderboard | `POST /v2/traders/rankings/query` | Rank by return: `mean_return_pct` at the selected horizon, `minScoredPositions: 3`, `limit: 50`, `include: ["traders"]`, optional `cohort.sourcePlatforms` |
| Leaderboard, receipt, theses | `GET /v2/traders/stats` | Per window `averageReturnPercentage`, `medianReturnPercentage`, `winRatePercentage`, `sharpeRatio`, `positionsCount`, `coverage`; plus `assetFocus`, `directionBias`, identity, audience, tags |
| Leaderboard, receipt, theses | `GET /v2/events` | `assumed`, `retrospective`, `autoGenerated`, `messageId` for evidence quality; open events link positions to source messages |
| Every screen with assets | `GET /v2/assets` | Asset symbol and name by ID |
| Receipt, simulator, compare | `GET /v2/positions` | Position history with `openPrice`, `openPriceStatus`, `timeBasedPerformances` per window and their status |
| Receipt, signals | `GET /v2/positions/open` | Open positions with `currentReturnPercentage` from stored prices |
| Receipt | `GET /v2/messages?ids=` | Source post URL and preview text, sanitised to plain text on the server |
| Theses | `GET /v2/theses`, `GET /v2/theses/{thesisId}` | Theses, status, importance, mustBeTrue, wrongIf, backers |
| Thesis detail | `POST /v2/thesis-feedback` | Agree (`up`) or disagree (`down`), live mode only |
| Signals | `GET /v2/signals/crowd-fade`, `/smart-money`, `/trending` | Position Intelligence views with `currentQuoteAt` |
| Signals | `GET /v2/assets?assetRefs=` | Asset lookup; 422 `AMBIGUOUS_IDENTIFIER` shows the candidates |
| Position map | `GET /v2/positions/open?traderIds=` (batched, up to 3 pages of 200) plus the cached leaderboard and `GET /v2/assets` | Which assets each top-50 trader holds open now, the direction, and `currentReturnPercentage` from stored prices |
| Search | `GET /v2/traders?search=` | Trader directory (`directory.read`): name, display name, handle, platform. Matches name, slug, display name, handle or profile URL |
| Audit Card | Same reads as the receipt (`/v2/traders/stats`, `/v2/events`, `/v2/assets`) plus the cached leaderboard for ranks | Score, band, ranks and coverage drawn into the preview image |
| Health | `GET https://api.centaur.io/healthz` | Upstream health |

Without Centaur data there is nothing to rank, score, link or simulate.

## 3. Audit Score summary

Six components, 100 points, computed by pure functions in `src/lib/audit/score.ts`:

| Component | Points | Built from |
|---|---|---|
| Sample size and coverage | 20 | scored positions, coverage ratio |
| Return quality | 25 | median return first, then average versus median (outlier dependence) |
| Win rate and consistency | 20 | win rate (capped), sign of median across 1D, 7D, 30D |
| Risk shape | 15 | Centaur `sharpeRatio` (half points when unavailable) |
| Concentration and direction | 10 | top asset share, distinct assets, minus 3 for a one-direction record |
| Evidence quality | 10 | share of explicit events with a source message |

Pass is 70 or more, Caution 45 to 69, Fail below 45. Hard fails: fewer than 3 scored positions, coverage below 0.3, median negative in all three judged windows. Hard cautions cap a Pass at Caution: top asset above 80%, one direction above 95%, average above five times a non-positive median. Every missing value scores half and is flagged, never zero. The full formula with every interpolation is on the in-product page **/methodology**.

## 4. Quick start (about 10 minutes)

Prerequisites: Node.js 20 or newer and npm.

```powershell
git clone <your-repo-url> centaur-audit
```

```powershell
cd centaur-audit
```

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and set `CENTAUR_API_KEY=` to your key (see section 5). Then:

```powershell
npm run dev
```

Open http://localhost:3000. With no key the app runs in **sample mode**: a fictional dataset, labelled "Sample data, not live" in the top bar, in the source line on every screen and on every share card. The moment a key is set and the server restarts, the sample data disappears completely.

On macOS or Linux use `cp .env.example .env.local` instead of `Copy-Item`.

## 5. Getting a Centaur API key

1. Create a Centaur account and verify your email.
2. Create a key at https://app.centaur.io/settings/api-keys. New keys get every read scope.
3. Register for the challenge at https://www.centaur.io/campaigns/builder-challenge with your X handle and email so partner access is active.
4. Put the key in `.env.local` or your host's environment variables as `CENTAUR_API_KEY`.

The key is server-side only. Never commit it, never paste it into chat, never prefix it with `NEXT_PUBLIC_`, never put it in browser code or screenshots. `.env.local` is in `.gitignore`.

## 6. Configuration

| Variable | Required | Default | Effect |
|---|---|---|---|
| `CENTAUR_API_KEY` | For live data | empty | Enables live mode. Empty means labelled sample mode. |
| `CENTAUR_API_BASE` | No | `https://api.centaur.io/v2` | API base URL. |
| `CENTAUR_SAMPLE_START` | No | January 1 UTC of the current year | Start of the position opening sample for rankings, stats, positions and events. |
| `THESIS_FEEDBACK_ENABLED` | No | on in live mode | Set to anything other than `1` or `true` to hide the agree or disagree control. Always hidden in sample mode. |
| `PORT` | No | `3000` | Port for `npm start`. Most hosts set it. |
| `SITE_URL` | No | Vercel production domain, else `http://localhost:3000` | Absolute address used in share links and preview-image tags. Set it if you deploy somewhere other than Vercel. |
| `SAMPLE_SIGNAL_FAILURE` | No, testing only | empty | Sample mode only. `503`, `504`, `trending-503` or `crowd-504` forces signal failures to demonstrate graceful states. |

## 7. Architecture

One Next.js 15 App Router repository in TypeScript strict mode. No database, no microservices.

- `src/lib/centaur/client.ts`: the only code that talks to Centaur. Reads `CENTAUR_API_KEY`, sets `x-api-key`, 20 second timeout, typed errors for 401, 403, 422 `AMBIGUOUS_IDENTIFIER`, 429 `RATE_LIMITED`, 503 and 504. Logs method, path, code and `requestId` only, never the key. Imports `server-only`, so a client import fails the build.
- `src/lib/centaur/types.ts`: types transcribed from `https://api.centaur.io/v2/openapi.json`.
- `src/lib/centaur/sample.ts`, `sampleData.ts`: the sample transport, answering the same paths with responses shaped like the API.
- `src/lib/audit/score.ts`, `verdict.ts`, `simulate.ts`, `thesis.ts`: pure functions, no network, no framework imports.
- `src/lib/cache.ts`: process-wide in-memory cache. Rankings and stats 60 minutes, positions and events 15 minutes, signal views 15 minutes, theses and assets 6 hours. Concurrent requests share one upstream call. On upstream failure the last good copy is served with a visible stale banner.
- Rate limits: on 429 the client stops calling Centaur until `Retry-After` passes (15 minutes when absent) and the cache serves stale data. There is no retry loop. A cold leaderboard load costs about 4 to 8 requests; a receipt about 5; the theses screen 1 list plus 1 per thesis (up to 30), cached for 6 hours. Normal use stays far below 1,000 requests per hour.
- `src/app/api/*`: `leaderboard`, `traders/[id]`, `traders/search`, `map`, `theses`, `theses/[id]`, `thesis-feedback`, `signals`, `assets/resolve`, `health`.
- Audit Card: `src/lib/card.tsx` draws the image with Next.js `ImageResponse` (`next/og`); `src/app/trader/[id]/opengraph-image.tsx` and `twitter-image.tsx` serve it, and `generateMetadata` in `src/app/trader/[id]/page.tsx` writes the link-preview title and description. The card reuses the leaderboard row when the trader is on it, so table, receipt and card show one score. Images are cached at the edge for an hour; a failed read draws a plain "open the link" card instead of a broken preview. The plain verdict line comes from fixed rules in `plainVerdict` (`src/lib/audit/verdict.ts`); no language model writes it.
- Position map: `src/lib/positionMap.ts` holds two pure functions. `buildPositionMap` turns open positions into per-trader and per-asset holdings (a trader's side on an asset is their net direction across their open positions there). `clusterTraders` links two traders when they hold at least two of the same assets on the same side (or, on one asset, the same side of it) and groups linked traders into clusters. `src/components/PositionMap.tsx` lays it out with `d3-force` before the first paint, so nothing moves until you drag. A cold map costs 1 to 3 open-position requests on top of the cached leaderboard, cached 15 minutes.
- Themes: CSS variables for light and dark in `src/app/globals.css`; a small script in `<head>` applies the saved choice before paint. Green and red mean direction only; audit bands use their own tones plus a shape.
- Search is debounced, needs 2 characters, and is cached for 6 hours per query, so typing does not spend the hourly allowance.
- Evidence counts are stored per trader for 60 minutes so the leaderboard, receipt, compare and thesis screens always show the same score for the same trader.
- Storage: none required. Upserts by ID are not needed because nothing is persisted; every read is fresh within its cache time, so deleted or re-created Centaur IDs simply disappear on the next read.
- **Webhooks: not built.** The core is polling with cache, which fits a read-only audit product. A half-built signature check would be worse than none.

Why Next.js: one TypeScript codebase serves the server routes that hold the key and the React screens, so the key boundary is a module boundary that the build enforces.

## 8. Data limits and honest claims

- Percentage returns only, at fixed 1D, 7D and 30D snapshots after the open. Not realised profit, not fee-net, not portfolio return. No close-based returns.
- No position size, leverage, margin, notional, dollar profit, wallets, balances or execution. The simulator invents sizing and labels it.
- Prices are stored, never fetched fresh. They can be null or provisional. A missing price is never shown as zero.
- Centaur measures public calls only. Selection and survivorship bias apply. Visibility is partial and silent.
- The feed covers 7 days; other history depends on the caller and is not promised here.
- Summaries are narrative only. This app never computes a number from them and does not use them.
- Audit Score, band, verdict, Thesis Strength and signal agreement are Centaur Audit computations, not Centaur fields, and they are labelled so.

## 9. Testing

```powershell
npm test
```

39 unit tests in `tests/`:

- `score.test.ts`: the Section 6 worked example (8 scored, coverage 0.41, median -2, average +18, win rate 37, no Sharpe, 75% top asset, 92% long, mixed evidence) scores 30.3 and Fails, and the verdict names small sample, low coverage, outlier dependence and one-direction record; a strong consistent trader Passes; a 96% long share caps at Caution; missing Sharpe, coverage and evidence score half; missing values stay null; every hard fail.
- `simulate.test.ts`: compounding, costs on entry and exit, the delay model, currency only from a typed balance, Thesis Strength parts.
- `hardening.test.ts`: a `<script>` and `onerror` payload is stripped to plain text, `javascript:` links are refused, stale-on-error caching, shared in-flight loads, error classification, ambiguous candidates.
- `client.test.ts`: `x-api-key` is sent and never logged, 429 backs off without retrying, 422, 503 and 504 map to typed errors, sample mode makes no network call.

```powershell
npm run typecheck
```

Key exposure check, after a build:

```powershell
npm run build
```

```powershell
npm run check:key
```

It scans every client bundle for the key value, `CENTAUR_API_KEY`, `x-api-key` and `api.centaur.io`, and the repository for the key value. It printed PASS on a build made with a test key.

## 10. Deployment

The live site runs on Vercel at https://cendit.vercel.app. Render is documented as an alternative.

### Vercel (live)

The Vercel project `cendit` is connected to this GitHub repository, so every push to `main` deploys to production. `vercel.json` sets the build command to `npm run build`; Vercel installs dependencies itself, including dev dependencies, which the build needs for TypeScript.

1. Add the key once, from the project folder: `vercel env add CENTAUR_API_KEY --environment production --sensitive` (on Windows PowerShell, `vercel.cmd`). Type the key at the prompt. It is stored only in Vercel.
2. Redeploy so the key takes effect: `vercel deploy --prod`, or push a commit.
3. Run the checks under Verify live data below against https://cendit.vercel.app.

Vercel runs the app as serverless functions. Instances do not share memory, so each has its own cache and 429 back-off and the app spends somewhat more of the hourly allowance than on one long-lived server. At demo and judging traffic this stays well inside 1,000 requests an hour. The free plan does not sleep.

### Render (alternative)

Render runs a long-lived Node process, so the in-memory cache and the 429 back-off are shared by every request. The repository includes a Render Blueprint, `render.yaml`, so deployment is one form.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/PhantomTee/CenDit)

1. Sign in to https://dashboard.render.com with GitHub and allow Render to read the repository.
2. Click the Deploy to Render button above, or choose New, Blueprint, and pick the repository.
3. Render reads `render.yaml`: a free Node web service named `cendit`, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/api/health`, Node 22.
4. Render asks for `CENTAUR_API_KEY`. Paste your key there and nowhere else. Optionally add `CENTAUR_SAMPLE_START` later under Environment.
5. Click Apply. The first build takes a few minutes. Render sets `PORT`, which `next start` reads, and redeploys on every push to `main`.

Without the blueprint: New, Web Service, connect the repository, Runtime Node, build `npm ci --include=dev && npm run build`, start `npm start`, then add `CENTAUR_API_KEY` under Environment.

The free plan sleeps after about 15 minutes without traffic and the first request after that takes up to a minute, which also empties the in-memory cache. Open the site a minute before recording the demo or judging, or use a paid instance.

Verify live data after deploy:

1. Open `https://cendit.vercel.app/api/health` (or your Render address). Expect `"mode": "live"`, `"keyConfigured": true` and `"upstream": {"ok": true}`.
2. Open the home page. The top bar must read `Live Centaur data` and the freshness line must read `Source: Centaur API, live`.
3. Open a receipt and click an Original post link. It must open the real X or Telegram post.

Check the key is not exposed:

1. In the browser, open developer tools, Network, reload. Every request goes to your own domain; none goes to `api.centaur.io`, and no request carries `x-api-key`.
2. In Sources, search all files for the first characters of your key. Nothing should match.
3. Locally, run `npm run build` then `npm run check:key` with the key in `.env.local`.

## 11. Demo script, 90 seconds

The numbers below are from **live Centaur data on 14 December 2026**. The leaderboard moves, so check them again on recording day. If live data is unavailable, say "sample data" on camera and in the post.

| Time | Say | Click |
|---|---|---|
| 0 to 8 s | "realizedpnl is number 3 on Centaur's 30-day leaderboard by return. Would you copy them?" | Home page, 30D, Rank by return selected. Point at the trader |
| 8 to 25 s | "Switch to rank by trust. They fall to number 47. Open the receipt: a few big wins carry the record, and the typical 30-day call lost 6.1 percent. Caution, 48.5 of 100, with every reason and the original posts linked." | Click Rank by trust, point at the "Biggest fall" line, open the receipt, point at the verdict and an Original post link. In sample mode the faller is Headline Hunter, the Section 6 worked example |
| 25 to 45 s | "Every receipt is one click from your timeline. This is the Audit Card that appears when the link is posted on X." | Click Preview card, then Share on X and show the prefilled post (do not post in the recording unless you mean to) |
| 45 to 65 s | "Where is the audited money right now? Each bubble is a top trader, sized by what they hold open. Same colour means the same bets. On NVDA, the traders who pass are short while the rest are long." | Open Position map, hover the biggest cluster, then click NVDA under Pass traders on the other side. Click Share on X to show the NVDA split card. Then Ctrl K, type a handle, open any trader outside the top 50 |
| 65 to 80 s | "Now a trader who passes, and a paper copy with fee, slippage and delay on screen, because Centaur gives percentage returns, not size or execution." | Open audited number 1, click Paper copy, show the assumptions box and equity curve |
| 80 to 90 s | "Live Centaur data: rankings, stats, events, positions, theses and the trader directory. Do not copy the headline. Audit the trader." | Back to the leaderboard. End on the live link |

### Promo film

A 90 second launch film lives in `video/`. It is built with [Remotion](https://www.remotion.dev) from live footage and live data, so every number on screen comes from Centaur on the day it is rendered. The shot list is in [video/STORYBOARD.md](video/STORYBOARD.md).

1. `cd video && npm install`
2. `npm run capture -- https://cendit.vercel.app` records the clips, stills and `data.json` from the live site into `video/capture/out` (git ignored). `--only=01,03` re-records chosen clips.
3. `node scripts/frames.mjs 300 2000` renders single frames to check shots; `npx remotion studio src/index.ts` previews the whole film.
4. Sound. The narration is in [video/src/narration.json](video/src/narration.json), one line per shot with its start time. `pip install edge-tts`, then `node scripts/voice.mjs` voices each line with a Microsoft neural voice (no key needed), levels it and records its length. `node scripts/score.mjs` writes the music, an original track synthesised in code and cut to the shot list, so there is no licence to clear. The film ducks the music under each spoken line.
5. `npx remotion render src/index.ts Promo out/cendit-promo.mp4` renders 1920 x 1080 at 60 fps with sound.

## 12. Attribution

- Concept adapted from [copy-trading-intel by Alorse](https://github.com/Alorse/copy-trading-intel), which audits exchange copy-trading leaderboards by de-leveraged alpha and copier-outcome screens instead of headline ROI. It is reported as MIT licensed; that was not independently verified for this build. **No code was copied.** Preserved: the idea that headline return is not skill, and screening for concentration and fragile records. Replaced: six exchange scrapers become one Centaur client; exchange position data becomes Centaur public social calls, fixed-window returns, source evidence and theses.
- Data: [Centaur](https://docs.centaur.io), [API reference](https://api.centaur.io/v2/docs), [Builder Challenge](https://www.centaur.io/campaigns/builder-challenge).

## 13. Submission checklist

- [ ] Live link deployed and showing `Source: Centaur API, live`
- [ ] Repository link (public, no `.env.local`)
- [ ] Demo recorded with live numbers, posted on X tagging @centaur_io
- [ ] API key **ID** ready for the submission form (the ID, never the key itself)
- [ ] Challenge registration done with X handle and email
- [ ] Submitted before 16 December 2026, 23:59 UTC (17 December 2026, 00:59 WAT)

## 14. Known limitations and next steps

- Built and tested against sample data and the live API's error path only. No valid key was available during the build, so live field values have not been seen yet. Check every screen once with a real key.
- Differences from the build brief, following the live OpenAPI spec: health is served at `https://api.centaur.io/healthz`, not `/v2/healthz`; an invalid key returned `401 INVALID_API_KEY`, a code not in the documented error table (it is handled as unauthorised).
- The leaderboard covers the top 50 by mean return, the maximum the rankings query returns. Traders outside that top 50 are reachable through Search, theses and direct receipt links. Their Audit Card shows the scored-call count instead of ranks.
- The Audit Card always shows the 30D audit, the leaderboard default. X and Telegram cache link previews on their side, so a card posted earlier can show an older score than the live receipt.
- Evidence counts on the leaderboard come from one batched events read (up to 1,000 newest events), so very active traders may be counted on a recent subset. The receipt says what was counted.
- Concentration and direction come from `assetFocus` and `directionBias`, which cover all sampled positions, not only the selected window.
- Thesis Strength reads at most 30 theses and 50 backers each.
- Proposed formula note: the brief leaves the "proportional" end points unstated; the exact interpolations chosen are on the methodology page. No weight was changed.
- Next: a Telegram bot that answers `/audit <trader>` with the card, webhooks for theses and trade events to refresh caches, a stored snapshot history so score changes over time are visible beyond the watchlist.
