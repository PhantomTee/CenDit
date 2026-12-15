// Records each Pegasus tool on the running site as its own clip, plus the share cards, for the promo film.
// Usage: node capture/record.mjs [baseUrl]   (default http://localhost:3000)   --only=02,04 records chosen clips.
// Drives the installed Chrome through playwright-core; no browser is downloaded. Frames come from
// Chrome's own screencast and are encoded to 30 fps H.264 with the system ffmpeg.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",") ?? null;
const BASE = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "http://localhost:3000";
const OUT = new URL("./out/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const CLIPS = join(OUT, "clips");
const STILLS = join(OUT, "stills");
mkdirSync(CLIPS, { recursive: true });
mkdirSync(STILLS, { recursive: true });

/* What to film, read from the site's own API so the same script works on sample and live data. */
async function api(path) {
  const r = await fetch(`${BASE}${path}`);
  const j = await r.json();
  if (!j.ok) throw new Error(`${path}: ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
  return j;
}
const HOLDINGS = "BTC SOL NVDA HYPE";
const recap = await api("/api/recap");
const portfolio = await api(`/api/portfolio?h=${HOLDINGS.split(" ").join(",")}`);
const backtest = await api("/api/backtest");
const play = await api("/api/play");
const talk = await api("/api/talk");
const picks = await api("/api/wrapped");

// Wrapped: among the most active traders, the one with the best win rate over at least 20 scored calls.
let wrapped = null;
for (const t of picks.data.slice(0, 10)) {
  const w = await api(`/api/wrapped/${t.id}`).catch(() => null);
  if (!w || w.data.facts.calls < 20 || w.data.facts.winRatePct === null) continue;
  if (!wrapped || w.data.facts.winRatePct > wrapped.data.facts.winRatePct) wrapped = w;
}
// Check a Post: a post from today's game round (old enough for its returns to be known), else the newest in the recap.
let check = null;
for (const url of [...play.data.calls.map((c) => c.url), ...recap.data.latest.map((e) => e.url)]) {
  if (!url) continue;
  const c = await api(`/api/check?url=${encodeURIComponent(url)}`).catch(() => null);
  if (c?.data.status === "trade" && c.data.trades.some((t) => t.returns["7D"] !== null)) {
    check = c;
    break;
  }
}
writeFileSync(join(OUT, "data.json"), JSON.stringify({ capturedAt: new Date().toISOString(), base: BASE, holdings: HOLDINGS, recap, portfolio, backtest, play, talk, wrapped, check }, null, 1));
console.log(`source ${recap.freshness.source}: wrapped ${wrapped?.data.trader.name}, post ${check?.data.url ?? "none"}`);

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DESKTOP = { width: 1920, height: 1080 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function scroll(page, dy, steps = 40, pause = 18) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy / steps);
    await wait(pause);
  }
}
async function glideClick(page, locator, steps = 24) {
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
  await wait(250);
  await locator.click();
}
async function typeInto(page, selector, text) {
  const input = page.locator(selector);
  await glideClick(page, input);
  await page.keyboard.type(text, { delay: 85 });
  await wait(400);
}

const scenes = [
  {
    name: "01-home",
    async run(page) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await wait(2500);
      await page.mouse.move(1300, 330, { steps: 30 });
      await wait(1200);
      await scroll(page, 560, 50, 22);
      await wait(1800);
    },
  },
  {
    name: "02-portfolio",
    async run(page) {
      await page.goto(`${BASE}/portfolio`, { waitUntil: "networkidle" });
      await wait(900);
      await typeInto(page, "#holdings", HOLDINGS);
      await glideClick(page, page.getByRole("button", { name: "Check my portfolio" }));
      await page.locator(".holding").first().waitFor({ timeout: 90000 });
      await wait(2600);
      await scroll(page, 420, 45, 22);
      await wait(2600);
    },
  },
  {
    name: "03-backtest",
    async run(page) {
      await page.goto(`${BASE}/backtest`, { waitUntil: "networkidle" });
      await page.locator(".verdict").first().waitFor({ timeout: 120000 });
      await wait(2600);
      await scroll(page, 380, 45, 22);
      await wait(3200);
    },
  },
  {
    name: "04-check",
    async run(page) {
      if (!check) throw new Error("no post with a trade in the last 24 hours");
      await page.goto(`${BASE}/check`, { waitUntil: "networkidle" });
      await wait(800);
      const input = page.locator("#post");
      await glideClick(page, input);
      await input.fill(check.data.url);
      await wait(600);
      await glideClick(page, page.getByRole("button", { name: "Check this post" }));
      await page.locator(".verdict").first().waitFor({ timeout: 90000 });
      await wait(3200);
      await scroll(page, 300, 40, 22);
      await wait(2200);
    },
  },
  {
    name: "05-wrapped",
    async run(page) {
      await page.goto(`${BASE}/wrapped/${wrapped.data.trader.id}`, { waitUntil: "networkidle" });
      await page.locator(".persona").waitFor({ timeout: 90000 });
      await wait(2400);
      await scroll(page, 520, 60, 24);
      await wait(2400);
    },
  },
  {
    name: "06-play",
    async run(page) {
      await page.goto(`${BASE}/play`, { waitUntil: "networkidle" });
      await page.locator(".game .choices").waitFor({ timeout: 90000 });
      for (const choice of ["Follow", "Fade", "Follow"]) {
        await wait(1500);
        await glideClick(page, page.getByRole("button", { name: choice, exact: true }));
        await wait(2400);
        await glideClick(page, page.getByRole("button", { name: "Next call" }));
      }
      await wait(1200);
    },
  },
  {
    name: "07-recap",
    async run(page) {
      await page.goto(`${BASE}/recap`, { waitUntil: "networkidle" });
      await page.locator(".tiles").waitFor({ timeout: 90000 });
      await wait(2600);
      await scroll(page, 360, 45, 22);
      await wait(2200);
    },
  },
  {
    name: "08-talk",
    async run(page) {
      await page.goto(`${BASE}/talk`, { waitUntil: "networkidle" });
      await page.locator(".verdict, .state").first().waitFor({ timeout: 120000 });
      await wait(2600);
      await scroll(page, 300, 40, 22);
      await wait(2000);
    },
  },
];

const FPS = 30;

/** Starts Chrome's screencast on a page and returns a stop() that encodes what was seen to an MP4. */
async function startCapture(page, size) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const t0 = Date.now();
  cdp.on("Page.screencastFrame", async ({ data, sessionId }) => {
    frames.push({ t: Date.now() - t0, buf: Buffer.from(data, "base64") });
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: size.width, maxHeight: size.height, everyNthFrame: 1 });
  return async (file) => {
    const end = Date.now() - t0;
    await cdp.send("Page.stopScreencast").catch(() => {});
    if (!frames.length) return 0;
    // Chrome sends a frame only when the screen changes: hold each one until the next, at a constant 30 fps.
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-pix_fmt", "yuv420p", file], { stdio: ["pipe", "inherit", "inherit"] });
    const done = new Promise((r) => ff.on("close", r));
    let i = 0;
    let n = 0;
    for (let t = frames[0].t; t <= end; t += 1000 / FPS) {
      while (i + 1 < frames.length && frames[i + 1].t <= t) i++;
      if (!ff.stdin.write(frames[i].buf)) await new Promise((r) => ff.stdin.once("drain", r));
      n++;
    }
    ff.stdin.end();
    await done;
    return n / FPS;
  };
}

async function record(browser, list) {
  for (const s of list) {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    // The film shows the tools, so recordings skip the site loader.
    await ctx.addInitScript(() => sessionStorage.setItem("pegasus-intro", "1"));
    await ctx.addInitScript(() => {
      localStorage.setItem("ca-theme", "dark");
      for (const k of Object.keys(localStorage)) if (k.startsWith("pegasus-play")) localStorage.removeItem(k);
    });
    const page = await ctx.newPage();
    const stop = await startCapture(page, DESKTOP);
    try {
      await s.run(page);
    } catch (e) {
      console.log(`partial ${s.name}: ${String(e).split("\n")[0]}`);
    }
    const secs = await stop(join(CLIPS, `${s.name}.mp4`));
    console.log(`recorded ${s.name}: ${secs.toFixed(1)} s`);
    await ctx.close();
  }
}

/** The share cards, saved as the PNGs the site serves. */
async function cards() {
  const list = [
    ["card-wrapped", `/api/card/wrapped?id=${wrapped.data.trader.id}`],
    ["card-portfolio", `/api/card/portfolio?h=${HOLDINGS.split(" ").join(",")}`],
    ["card-recap", "/api/card/recap"],
  ];
  for (const [name, path] of list) {
    const r = await fetch(`${BASE}${path}`);
    writeFileSync(join(STILLS, `${name}.png`), Buffer.from(await r.arrayBuffer()));
  }
  console.log("cards done");
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
await record(browser, ONLY ? scenes.filter((s) => ONLY.some((p) => s.name.startsWith(p))) : scenes);
await browser.close();
await cards();
