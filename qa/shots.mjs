// Captures each route at the target widths in both themes and records horizontal overflow and small touch targets.
// Usage: CHROMIUM_PATH=/path/to/chrome node qa/shots.mjs   (needs `npm run preview` serving on :4173)
import { chromium } from "playwright-core";
import fs from "node:fs";

const routes = process.env.ROUTES ? process.env.ROUTES.split(",") : ["/welcome", "/splash", "/onboarding", "/register", "/verify-otp", "/forgot-password", "/reset-password", "/login", "/home", "/destination", "/pickup", "/choose-ride", "/payment-method", "/schedule", "/finding-driver", "/ride/tracking", "/ride/complete", "/ride/rate", "/account", "/driver", "/driver/request", "/driver/pickup", "/driver/active", "/driver/earnings", "/wallet", "/wallet/deposit", "/wallet/withdraw", "/wallet/history", "/wallet/success"];
const widths = [320, 360, 375, 390, 414, 430];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
fs.mkdirSync("qa/out", { recursive: true });
const rows = [];
for (const theme of ["light", "dark"]) {
  for (const w of widths) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme });
    const p = await ctx.newPage();
    for (const r of routes) {
      await p.goto((process.env.BASE_URL || "http://localhost:4173") + r);
      await p.waitForLoadState("networkidle");
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const under44 = await p.evaluate(() =>
        [...document.querySelectorAll("button, input, .dock__item")]
          .map((e) => ({ e, r: e.getBoundingClientRect() }))
          .filter(({ e, r }) => r.width > 0 && r.height < 44 && !(e.matches("input[type=checkbox]") && (e.closest("label")?.getBoundingClientRect().height ?? 0) >= 44))
          .map(({ e, r }) => `${e.tagName}:${e.getAttribute("aria-label") || e.textContent?.trim().slice(0, 20)}:${Math.round(r.height)}`),
      );
      rows.push({ theme, w, r, overflow, under44 });
      await p.screenshot({ path: `qa/out/${theme}-${w}-${r === "/" ? "welcome" : r.slice(1).replace(/\//g, "-")}.png` });
    }
    await ctx.close();
  }
}
await b.close();
fs.writeFileSync("qa/out/report.json", JSON.stringify(rows, null, 1));
const bad = rows.filter((x) => x.overflow || x.under44.length);
console.log(bad.length ? bad.map((x) => JSON.stringify(x)).join("\n") : "no overflow, no <44px targets");
console.log(rows.length, "captures");
