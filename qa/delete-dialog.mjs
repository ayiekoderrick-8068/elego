// Screenshots the delete-place confirmation in both themes (seeds one on-device place).
import { chromium } from "playwright-core";
import fs from "node:fs";
fs.mkdirSync("qa/out/pages", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const theme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
  await ctx.addInitScript(() => { localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "other", name: "Gym", address: "Ngong Rd" }])); localStorage.setItem("elego.onboarded", "1"); });
  const p = await ctx.newPage();
  await p.goto((process.env.BASE_URL || "http://localhost:5173") + "/places");
  await p.waitForSelector("[data-testid=splash]", { state: "detached", timeout: 8000 });
  const url = p.url();
  if (!url.endsWith("/places")) { console.log(theme, "redirected to", url, "(needs a signed-in passenger)"); await ctx.close(); continue; }
  await p.getByRole("button", { name: "Delete Gym" }).click();
  await p.screenshot({ path: `qa/out/pages/delete-dialog-${theme}.png` });
  await ctx.close();
}
await b.close();
