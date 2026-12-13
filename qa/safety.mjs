// Safety centre in both themes: empty, with contacts, and the add form open. Seeds on-device contacts via localStorage.
import { chromium } from "playwright-core";
import fs from "node:fs";
fs.mkdirSync("qa/out/pages", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const theme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
  await ctx.addInitScript(() => { localStorage.setItem("elego.onboarded", "1"); if (location.search.includes("seed")) localStorage.setItem("elego.safety.contacts.v1", JSON.stringify([{ id: "a", name: "Mum", phone: "+254712345678" }, { id: "b", name: "Brother", phone: "+254722000111" }])); });
  const p = await ctx.newPage();
  const go = async (q) => { await p.goto((process.env.BASE_URL || "http://localhost:5173") + "/safety" + q); await p.waitForSelector("[data-testid=splash]", { state: "detached", timeout: 8000 }); };
  await go(""); await p.screenshot({ path: `qa/out/pages/safety-empty-${theme}.png`, fullPage: true });
  await go("?seed"); await p.screenshot({ path: `qa/out/pages/safety-contacts-${theme}.png`, fullPage: true });
  await p.getByRole("button", { name: "Add a trusted contact" }).click();
  await p.getByRole("button", { name: "Add contact" }).click();
  await p.screenshot({ path: `qa/out/pages/safety-form-${theme}.png`, fullPage: true });
  await ctx.close();
}
await b.close();
