// Cancel-ride states in both themes: form, "not cancelled" error (arriving, no service), and cleared (searching, no service).
import { chromium } from "playwright-core";
import fs from "node:fs";
fs.mkdirSync("qa/out/pages", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const theme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
  await ctx.addInitScript(() => localStorage.setItem("elego.onboarded", "1"));
  const p = await ctx.newPage();
  const go = async (q) => { await p.goto((process.env.BASE_URL || "http://localhost:5173") + "/ride/cancel" + q); await p.waitForSelector("[data-testid=splash]", { state: "detached", timeout: 8000 }); };
  await go("?stage=arriving"); await p.getByRole("radio", { name: "Booked by mistake" }).click();
  await p.getByRole("button", { name: "Cancel ride" }).click(); await p.waitForSelector("[role=alert]");
  await p.screenshot({ path: `qa/out/pages/cancel-error-${theme}.png` });
  await go("?stage=searching"); await p.screenshot({ path: `qa/out/pages/cancel-form-${theme}.png` });
  await p.getByRole("button", { name: "Cancel ride" }).click(); await p.getByText("Ride cancelled").waitFor();
  await p.screenshot({ path: `qa/out/pages/cancel-done-${theme}.png` });
  await ctx.close();
}
await b.close();
