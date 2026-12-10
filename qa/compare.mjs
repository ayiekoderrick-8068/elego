// Side-by-side visual comparison: Figma board crop | implementation | difference.
// Usage: CHROMIUM_PATH=... node qa/compare.mjs   (needs `npm run preview -- --port 4173` running)
// The reference crops (design/reference/board/*.png) are ~1x crops of the master board, not 2x Figma exports,
// and include the iOS status bar, which the implementation simulates with --safe-top: 36px; --safe-bottom: 34px.
import { chromium } from "playwright-core";
import fs from "node:fs";

const screens = [
  ["03-passenger-home", "/home"],
  ["19-destination-search", "/destination"],
  ["20-confirm-pickup", "/pickup"],
  ["04-choose-ride", "/choose-ride"],
  ["22-select-payment", "/payment-method"],
  ["21-schedule-ride", "/schedule"],
  ["23-finding-driver", "/finding-driver"],
  ["05-live-tracking", "/ride/tracking"],
  ["24-trip-complete", "/ride/complete"],
  ["25-rate-ride", "/ride/rate"],
  ["06-driver-dashboard", "/driver"],
  ["26-driver-request", "/driver/request"],
  ["27-driver-pickup", "/driver/pickup"],
  ["28-driver-active-ride", "/driver/active"],
  ["29-driver-earnings", "/driver/earnings"],
  ["08-wallet", "/wallet"],
  ["09-deposit", "/wallet/deposit"],
  ["31-withdraw", "/wallet/withdraw"],
  ["32-payment-confirmation", "/wallet/confirm", "confirm"],
  ["33-payment-success", "/wallet/success?demo=1"],
  ["34-payment-history", "/wallet/history"],
  ["01-welcome", "/welcome"],
  ["02-login", "/login"],
  ["12-create-account", "/register"],
  ["13-verify-otp", "/verify-otp"],
  ["15-reset-password", "/reset-password"],
  ["16-splash", "/splash"],
  ["17-onboarding", "/onboarding"],
  ["18-forgot-password", "/forgot-password"],
];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
fs.mkdirSync("qa/out/compare", { recursive: true });
const results = [];
for (const [name, route, setup] of screens) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: "light" });
  const p = await ctx.newPage();
  // Seed booking state the way the flow would (destination chosen) so screens show the same content as the frames.
  await p.goto((process.env.BASE_URL || "http://localhost:4173") + "/destination");
  await p.waitForLoadState("networkidle");
  await p.getByRole("button", { name: /JKIA Terminal 1A/ }).click();
  await p.getByRole("button", { name: "Continue" }).click();
  await p.addStyleTag({ content: ":root{--safe-top:36px;--safe-bottom:34px}" });
  if (setup === "confirm") { await p.evaluate(() => { history.pushState({}, "", "/wallet/deposit"); dispatchEvent(new PopStateEvent("popstate")); }); await p.getByRole("button", { name: /Continue/ }).click(); } else await p.evaluate((r) => { history.pushState({}, "", r); dispatchEvent(new PopStateEvent("popstate")); }, route);
  await p.waitForTimeout(400);
  const impl = await p.screenshot({ clip: { x: 0, y: 0, width: 390, height: 844 } });
  await ctx.close();

  const ref = fs.readFileSync(`design/reference/board/${name}.png`);
  const c2 = await b.newContext({ viewport: { width: 1200, height: 900 } });
  const q = await c2.newPage();
  await q.setContent("<canvas id=c></canvas>");
  const stats = await q.evaluate(async ([a, bb]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = "data:image/png;base64," + s; });
    const [ia, ib] = await Promise.all([load(a), load(bb)]);
    const W = 390, H = 844, c = document.getElementById("c"); c.width = W * 3 + 40; c.height = H;
    const g = c.getContext("2d"); g.fillStyle = "#888"; g.fillRect(0, 0, c.width, H);
    g.drawImage(ia, 0, 0); g.drawImage(ib, W + 20, 0);
    const t = (im) => { const k = document.createElement("canvas"); k.width = W; k.height = H; const x = k.getContext("2d"); x.drawImage(im, 0, 0); return x.getImageData(0, 0, W, H); };
    const A = t(ia), B = t(ib), D = g.createImageData(W, H); let sum = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      const d = (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2])) / 3;
      sum += d; const v = 255 - Math.min(255, d * 4); D.data[i] = 255; D.data[i + 1] = v; D.data[i + 2] = v; D.data[i + 3] = 255;
    }
    g.putImageData(D, (W + 20) * 2, 0);
    return { png: c.toDataURL("image/png").split(",")[1], meanDiff: +(sum / (W * H)).toFixed(2) };
  }, [ref.toString("base64"), impl.toString("base64")]);
  fs.writeFileSync(`qa/out/compare/${name}.png`, Buffer.from(stats.png, "base64"));
  results.push({ name, route, meanAbsDiff0to255: stats.meanDiff });
  await c2.close();
}
await b.close();
fs.writeFileSync("qa/out/compare/summary.json", JSON.stringify(results, null, 1));
console.table(results);
