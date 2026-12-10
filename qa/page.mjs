// Screenshot specific routes after the launch splash has finished. Usage: ROUTES=/a,/b node qa/page.mjs
import { chromium } from "playwright-core";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
fs.mkdirSync("qa/out/pages", { recursive: true });
for (const theme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: theme });
  const p = await ctx.newPage();
  for (const r of process.env.ROUTES.split(",")) {
    await p.goto((process.env.BASE_URL || "http://localhost:5173") + r);
    await p.waitForSelector("[data-testid=splash]", { state: "detached", timeout: 8000 });
    await p.screenshot({ path: `qa/out/pages/${r.replace(/\//g, "_")}-${theme}.png` });
  }
  await ctx.close();
}
await b.close();
