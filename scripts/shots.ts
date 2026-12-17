/** Screenshots for checking the look: tsx scripts/shots.ts <outDir> <path> [path...]  (BROWSER=webkit, FULL=1, WIDTHS=390,1440) */
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "@playwright/test";

const [out, ...paths] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const engine = process.env.BROWSER === "webkit" ? webkit : chromium;
const browser = await engine.launch();
for (const width of (process.env.WIDTHS ?? "390,1440").split(",").map(Number)) {
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, reducedMotion: process.env.FULL ? "reduce" : "no-preference" });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 400)));
  for (const path of paths) {
    const r = await page.goto(`${process.env.BASE_URL ?? "http://localhost:3000"}${path}`);
    await page.waitForTimeout(1400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (process.env.SCROLL) { await page.mouse.move(width / 2, 400); await page.mouse.wheel(0, Number(process.env.SCROLL)); await page.waitForTimeout(700); }
    const file = `${out}/${path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"}-${width}.png`;
    await page.screenshot({ path: file, fullPage: !!process.env.FULL });
    console.log(r?.status(), file, over > 0 ? `OVERFLOWS by ${over}px` : "");
  }
  await page.close();
}
await browser.close();
