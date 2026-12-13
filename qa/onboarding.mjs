// Walks the three onboarding slides at several widths/themes; checks overflow and touch targets; saves screenshots.
import { chromium } from "playwright-core";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
fs.mkdirSync("qa/out/onboarding", { recursive: true });
let bad = 0, shots = 0;
for (const theme of ["light", "dark"]) for (const w of [320, 360, 390, 430, 768]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w > 600 ? 900 : 780 }, colorScheme: theme });
  const p = await ctx.newPage();
  await p.goto((process.env.BASE_URL || "http://localhost:5173") + "/onboarding");
  await p.waitForSelector("[data-testid=splash]", { state: "detached", timeout: 8000 });
  for (let s = 1; s <= 3; s++) {
    const r = await p.evaluate(() => ({
      over: document.documentElement.scrollWidth > innerWidth,
      small: [...document.querySelectorAll("button,a")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44) && getComputedStyle(e).visibility !== "hidden"; }).map(e => e.textContent.trim() || e.getAttribute("aria-label")),
    }));
    if (r.over || r.small.length) { bad++; console.log("ISSUE", theme, w, "slide", s, JSON.stringify(r)); }
    await p.screenshot({ path: `qa/out/onboarding/s${s}-${w}-${theme}.png` }); shots++;
    if (s < 3) await p.getByRole("button", { name: "Next" }).click();
  }
  await ctx.close();
}
await b.close();
console.log(`captures=${shots} issues=${bad}`);
