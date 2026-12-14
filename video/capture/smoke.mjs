// Loads every screen of a running site in headless Chrome and reports crashes, console errors and error states.
// Usage: node capture/smoke.mjs [baseUrl] [traderId] [thesisId]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3000";
const trader = process.argv[3] ?? "1036";
const thesis = process.argv[4] ?? "";
const pages = ["/", "/map", "/map/SOL", `/trader/${trader}`, "/theses", ...(thesis ? [`/theses/${thesis}`] : []), "/signals", "/simulator", "/compare", "/search", "/watchlist", "/methodology"];

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 500 });
  for (const p of pages) {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 160)}`));
    try {
      await page.goto(`${BASE}${p}`, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(1500);
      const state = await page.evaluate(() => ({
        crash: document.body.innerText.includes("Application error"),
        errorStates: [...document.querySelectorAll(".state.error, [role=alert]")].map((e) => e.textContent?.trim().slice(0, 140)),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        h1: document.querySelector("h1")?.textContent?.trim().slice(0, 50),
      }));
      const bad = state.crash || state.errorStates.length || errors.length || state.overflow;
      console.log(`${bad ? "CHECK" : "ok   "} ${viewport.width} ${p} h1="${state.h1}"${state.overflow ? " overflow" : ""}${state.errorStates.length ? ` states=${JSON.stringify(state.errorStates)}` : ""}${errors.length ? ` errors=${JSON.stringify(errors.slice(0, 3))}` : ""}`);
    } catch (e) {
      console.log(`FAIL  ${viewport.width} ${p} ${String(e).split("\n")[0]}`);
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
