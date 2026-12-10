// Captures the splash at fixed timeline points by seeking Web Animations (deterministic, not wall-clock).
import { chromium } from "playwright-core";
import fs from "node:fs";
const BASE = process.env.BASE_URL || "http://localhost:5173";
const EXE = process.env.CHROMIUM_PATH;
const times = [200, 450, 700, 1000, 1250, 1500, 1700, 2000, 2400];
fs.mkdirSync("qa/out/splash", { recursive: true });
const browser = await chromium.launch({ executablePath: EXE });
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: theme });
  const page = await ctx.newPage();
  await page.clock.install(); // freeze React timers so the overlay stays mounted while we seek animations
  await page.addInitScript((t) => localStorage.setItem("elego.theme", t), theme);
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-testid=splash]");
  for (const t of times) {
    await page.evaluate((ms) => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }); }, t);
    await page.waitForTimeout(60);
    await page.screenshot({ path: `qa/out/splash/${theme}-${String(t).padStart(4, "0")}.png` });
  }
  await ctx.close();
}
await browser.close();
console.log("done");
