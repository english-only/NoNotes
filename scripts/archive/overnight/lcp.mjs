/**
 * Reproducible lab LCP probe for the production build at 1440 and 390.
 * Usage: node scripts/archive/overnight/lcp.mjs after
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const phase = process.argv[2] ?? "after";
const base = process.env.CAPTURE_BASE ?? "http://127.0.0.1:3002";
const outDir = join(process.cwd(), "docs", "archive", "overnight", phase);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = {};

for (const viewport of [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "mobile-390", width: 390, height: 844 },
]) {
  for (const path of ["/", "/dashboard"]) {
    const samples = [];
    for (let run = 0; run < 3; run += 1) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__lcp = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__lcp.push(entry.startTime);
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1200);
      const value = await page.evaluate(() => {
        const entries = window.__lcp ?? [];
        return entries.length ? Math.round(entries.at(-1)) : null;
      });
      samples.push(value);
      await context.close();
    }
    const valid = samples.filter((value) => typeof value === "number").sort((a, b) => a - b);
    results[`${viewport.name}${path}`] = {
      viewport,
      path,
      samples,
      medianMs: valid.length ? valid[Math.floor(valid.length / 2)] : null,
    };
  }
}

await browser.close();
await writeFile(join(outDir, "lcp.json"), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
