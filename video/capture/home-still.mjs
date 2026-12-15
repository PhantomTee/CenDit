// Takes one sharp picture of the live home page for the explainer.
//   node capture/home-still.mjs https://pegasustrades.vercel.app
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:3000";
const out = new URL("./out/stills/home.png", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, colorScheme: "dark" });
await ctx.addInitScript(() => sessionStorage.setItem("pegasus-intro", "1"));
const page = await ctx.newPage();
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.waitForSelector(".how .eg");
await page.waitForTimeout(600);
await page.screenshot({ path: out });
await browser.close();
