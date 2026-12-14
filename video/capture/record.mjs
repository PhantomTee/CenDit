// Records every feature of the running site as its own clip, plus sharp 2x stills, for the promo video.
// Usage: node capture/record.mjs [baseUrl]   (default http://localhost:3000)
// Drives the installed Chrome through playwright-core; no browser is downloaded. Frames come from
// Chrome's own screencast and are encoded to 30 fps H.264 with the system ffmpeg.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

// --stills-only skips the clips; stills that already exist are kept.
const STILLS_ONLY = process.argv.includes("--stills-only");
// --only=01,03 records just the clips whose names start with those prefixes.
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",") ?? null;
const pick = (list) => (ONLY ? list.filter((s) => ONLY.some((p) => s.name.startsWith(p))) : list);
const BASE = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "http://localhost:3000";
const OUT = new URL("./out/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const CLIPS = join(OUT, "clips");
const STILLS = join(OUT, "stills");
mkdirSync(CLIPS, { recursive: true });
mkdirSync(STILLS, { recursive: true });
import { writeFileSync } from "node:fs";

/* What to film, read from the site's own API so the same script works on sample and live data. */
async function api(path) {
  const r = await fetch(`${BASE}${path}`);
  const j = await r.json();
  if (!j.ok) throw new Error(`${path}: ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
  return j;
}
const lb = await api("/api/leaderboard?window=30D");
const map = await api("/api/map?window=30D");
const rows = lb.data.rows;
const fall = [...rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0];
const held = new Map();
for (const l of map.data.links) held.set(l.traderId, (held.get(l.traderId) ?? 0) + l.long + l.short);
const bigId = [...held.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
const slug = (a) => (/^[A-Za-z0-9._-]+$/.test(a.symbol) ? a.symbol : String(a.id));
const splitAsset = map.data.assets.find((a) => a.split) ?? map.data.assets[0];
const topAsset = map.data.assets.find((a) => a.id !== splitAsset?.id) ?? map.data.assets[0];
const query = (rows[0]?.identity.handle ?? rows[0]?.identity.name ?? "a").slice(0, 3);
writeFileSync(join(OUT, "data.json"), JSON.stringify({ capturedAt: new Date().toISOString(), base: BASE, leaderboard: lb, map }, null, 1));
console.log(`source ${lb.freshness.source}: receipt ${fall?.identity.name}, bubble ${bigId}, split ${splitAsset?.symbol}, second ${topAsset?.symbol}, search "${query}"`);

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DESKTOP = { width: 1920, height: 1080 };
const PHONE = { width: 390, height: 844 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function scroll(page, dy, steps = 30, pause = 16) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy / steps);
    await wait(pause);
  }
}

async function toTop(page, selector, offset = 80) {
  await page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - o, behavior: "smooth" });
    },
    [selector, offset],
  );
  await wait(900);
}

async function center(page, locator) {
  const box = await locator.boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

async function glideTo(page, locator, steps = 28) {
  const p = await center(page, locator);
  if (p) await page.mouse.move(p.x, p.y, { steps });
  return p;
}

/** A bubble's screen point by trader id, read from the map's own SVG. */
async function bubble(page, id) {
  return page.evaluate((n) => {
    const tip = document.querySelector(`.bm-node[data-id="${n}"]`);
    const c = tip?.querySelector("circle:not([fill='none'])");
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, id);
}

const scenes = [
  {
    name: "01-dashboard",
    async run(page) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await wait(1800);
      const chart = page.locator("svg").filter({ has: page.locator("line") }).first();
      const box = await chart.boundingBox();
      if (box) {
        for (const f of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * f, { steps: 18 });
          await wait(450);
        }
      }
      await page.mouse.move(DESKTOP.width / 2, DESKTOP.height / 2, { steps: 10 });
      await scroll(page, 900, 45, 20);
      await wait(800);
      const headline = page.getByRole("button", { name: "Rank by return" });
      if (await headline.count()) {
        await glideTo(page, headline);
        await headline.click();
        await wait(1400);
        const audited = page.getByRole("button", { name: "Rank by trust" });
        await glideTo(page, audited);
        await audited.click();
        await wait(1400);
      }
      await scroll(page, 700, 35, 20);
      await wait(1200);
    },
    stills: ["home-top"],
  },
  {
    name: "02-receipt",
    async run(page) {
      await page.goto(`${BASE}/trader/${fall.identity.traderId}`, { waitUntil: "networkidle" });
      await wait(1800);
      await scroll(page, 600, 40, 22);
      await wait(900);
      const preview = page.getByRole("button", { name: "Preview card" });
      if (await preview.count()) {
        await glideTo(page, preview);
        await preview.click();
        await wait(600);
        await toTop(page, ".share-preview", 200);
        await wait(2200);
      }
      await scroll(page, 1400, 60, 22);
      await wait(1000);
    },
  },
  {
    name: "03-map",
    async run(page) {
      await page.goto(`${BASE}/map`, { waitUntil: "networkidle" });
      await wait(1200);
      await toTop(page, ".bm", 64);
      await wait(1200);
      const eq = await bubble(page, bigId);
      if (eq) {
        await page.mouse.move(eq.x, eq.y, { steps: 40 });
        await wait(1800);
        await page.mouse.click(eq.x, eq.y);
        await wait(2400);
      }
      const close = page.getByRole("button", { name: "Close trader details" });
      if (await close.count()) {
        await glideTo(page, close);
        await close.click();
        await wait(600);
      }
      const ungroup = page.getByRole("button", { name: "Ungroup clusters" });
      if (await ungroup.count()) {
        await glideTo(page, ungroup);
        await ungroup.click();
        await wait(1600);
        await page.getByRole("button", { name: "Group clusters" }).click();
        await wait(1200);
      }
      const chip = page.locator(".bm-chip", { hasText: splitAsset.symbol });
      if (await chip.count()) {
        await glideTo(page, chip.first());
        await chip.first().click();
        await wait(2600);
        const share = page.locator(".bm-mini.primary");
        await glideTo(page, share);
        await wait(1400);
      }
      await page.selectOption("#bm-focus", String(topAsset.id));
      await wait(2600);
    },
    stills: ["map-all"],
  },
  {
    name: "04-split-card",
    async run(page) {
      await page.goto(`${BASE}/map/${slug(splitAsset)}/opengraph-image`, { waitUntil: "networkidle" });
      await wait(2500);
    },
  },
  {
    name: "05-find-a-trader",
    async run(page) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await wait(1200);
      await page.keyboard.press("Control+k");
      await wait(700);
      await page.keyboard.type(query, { delay: 180 });
      // Live search can take a moment on a cold start; wait until results are on screen.
      await page.waitForSelector('[role="option"]', { timeout: 12000 }).catch(() => {});
      await wait(1600);
      await page.keyboard.press("ArrowDown");
      await wait(500);
      await page.keyboard.press("ArrowDown");
      await wait(900);
      await page.keyboard.press("Escape");
      await wait(400);
    },
  },
  ...["theses", "signals", "simulator", "compare", "watchlist", "search", "methodology"].map((p, i) => ({
    name: `${String(i + 6).padStart(2, "0")}-${p}`,
    async run(page) {
      await page.goto(`${BASE}/${p}`, { waitUntil: "networkidle" });
      await wait(2000);
      await scroll(page, 900, 50, 22);
      await wait(1200);
    },
  })),
  {
    name: "13-sidebar-and-theme",
    async run(page) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await wait(1000);
      await page.mouse.move(28, 300, { steps: 25 });
      await wait(1400);
      const appearance = page.locator(".rail [data-menu-trigger]");
      await glideTo(page, appearance, 18);
      await appearance.click();
      await wait(700);
      const light = page.getByRole("button", { name: "Light" });
      await glideTo(page, light, 16);
      await light.click();
      await wait(1800);
      const dark = page.getByRole("button", { name: "Dark" });
      await glideTo(page, dark, 16);
      await dark.click();
      await wait(1500);
      await page.keyboard.press("Escape");
      await page.mouse.move(900, 500, { steps: 20 });
      await wait(800);
    },
  },
];

const phoneScenes = [
  {
    name: "14-phone-map",
    async run(page) {
      await page.goto(`${BASE}/map`, { waitUntil: "networkidle" });
      await wait(1200);
      await toTop(page, ".bm", 56);
      await wait(1500);
      await scroll(page, 500, 30, 25);
      await wait(1200);
    },
  },
  {
    name: "15-phone-home",
    async run(page) {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await wait(1500);
      await scroll(page, 1200, 60, 25);
      await wait(1200);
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

async function record(browser, list, opts, capSize) {
  for (const s of list) {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(() => localStorage.setItem("ca-theme", "dark"));
    const page = await ctx.newPage();
    const stop = await startCapture(page, capSize);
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

async function stills(browser) {
  const shots = [
    ["home-dark", "/", "dark", null],
    ["home-light", "/", "light", null],
    ["map-dark", "/map", "dark", ".bm"],
    ["map-light", "/map", "light", ".bm"],
    ["map-split", `/map/${slug(splitAsset)}`, "dark", ".bm"],
    ["map-asset", `/map/${slug(topAsset)}`, "dark", ".bm"],
    ["receipt", `/trader/${fall.identity.traderId}`, "dark", null],
    ["theses", "/theses", "dark", null],
    ["signals", "/signals", "dark", null],
    ["simulator", "/simulator", "dark", null],
    ["compare", "/compare", "dark", null],
    ["methodology", "/methodology", "dark", null],
  ];
  const ctx = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 2 });
  for (const [name, path, theme, sel] of shots) {
    if (existsSync(join(STILLS, `${name}.png`))) continue;
    const page = await ctx.newPage();
    await page.addInitScript((t) => localStorage.setItem("ca-theme", t), theme);
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await wait(1500);
    if (sel) await toTop(page, sel, 64);
    await page.screenshot({ path: join(STILLS, `${name}.png`) });
    await page.close();
  }
  const cards = [
    ["card-split", `/map/${slug(splitAsset)}/opengraph-image`],
    ["card-trader", `/trader/${fall.identity.traderId}/opengraph-image`],
  ];
  for (const [name, path] of cards) {
    if (existsSync(join(STILLS, `${name}.png`))) continue;
    const page = await ctx.newPage();
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.locator("img").screenshot({ path: join(STILLS, `${name}.png`) }).catch(() => page.screenshot({ path: join(STILLS, `${name}.png`) }));
    await page.close();
  }
  await ctx.close();
  console.log("stills done");
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
if (!STILLS_ONLY) await record(browser, pick(scenes), { viewport: DESKTOP }, DESKTOP);
if (!STILLS_ONLY) await record(browser, pick(phoneScenes), { viewport: PHONE, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, { width: 1080, height: 2340 });
await stills(browser);
await browser.close();
