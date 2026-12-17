/**
 * Overnight performance baseline/after capture.
 * Usage: node scripts/archive/overnight/perf.mjs before
 */
import { readdir, readFile, stat, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";

const phase = process.argv[2] ?? "before";
const base = process.env.CAPTURE_BASE ?? "http://127.0.0.1:3002";
const root = process.cwd();
const outDir = join(root, "docs", "archive", "overnight", phase);
await mkdir(outDir, { recursive: true });

async function walk(dir, suffix) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path, suffix)));
    else if (entry.name.endsWith(suffix)) files.push(path);
  }
  return files;
}

const jsFiles = await walk(join(root, ".next", "static"), ".js");
const cssFiles = await walk(join(root, ".next", "static"), ".css");
let jsRaw = 0;
let jsGzip = 0;
for (const file of jsFiles) {
  const buffer = await readFile(file);
  jsRaw += buffer.length;
  jsGzip += gzipSync(buffer).length;
}
let cssRaw = 0;
for (const file of cssFiles) cssRaw += (await stat(file)).size;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
});
const page = await context.newPage();
await page.addInitScript(() => {
  window.__overnight = { longTasks: [], events: [], lcp: [] };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__overnight.longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ entryTypes: ["longtask"] });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__overnight.lcp.push({ start: entry.startTime, size: entry.size });
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.interactionId) {
          window.__overnight.events.push({ name: entry.name, duration: entry.duration });
        }
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  } catch {}
});

async function measure(path, interact) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  if (interact) await interact(page);
  await page.waitForTimeout(900);
  return page.evaluate(() => {
    const lcpEntries = window.__overnight?.lcp ?? [];
    const lcpEntry = lcpEntries.at(-1) ?? performance.getEntriesByType("largest-contentful-paint").at(-1);
    const lcp = lcpEntry ? Number(lcpEntry.start ?? lcpEntry.startTime ?? lcpEntry.renderTime ?? lcpEntry.loadTime) : null;
    const paint = performance.getEntriesByType("paint");
    const fcp = paint.find((entry) => entry.name === "first-contentful-paint");
    const nav = performance.getEntriesByType("navigation")[0];
    const events = window.__overnight.events ?? [];
    const longTasks = window.__overnight.longTasks ?? [];
    return {
      lcpMs: lcp !== null && Number.isFinite(lcp) ? Math.round(lcp) : null,
      lcpCount: lcpEntries.length,
      lcpRaw: lcpEntry ?? null,
      fcpMs: fcp ? Math.round(fcp.startTime) : null,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      inpMs: events.length ? Math.round(Math.max(...events.map((event) => event.duration))) : null,
      interactionCount: events.length,
      longTaskCount: longTasks.length,
      longTaskMs: Math.round(longTasks.reduce((sum, task) => sum + task.duration, 0)),
      maxLongTaskMs: longTasks.length ? Math.round(Math.max(...longTasks.map((task) => task.duration))) : null,
    };
  });
}

const landing = await measure("/");
const dashboard = await measure("/dashboard", async (page) => {
  const search = page.getByRole("button", { name: "Open search" });
  if (await search.count()) {
    await search.click();
    await page.waitForTimeout(250);
    await page.keyboard.press("Escape");
  }
});

await browser.close();
const report = {
  phase,
  bundle: {
    jsFiles: jsFiles.length,
    jsRawBytes: jsRaw,
    jsGzipBytes: jsGzip,
    cssRawBytes: cssRaw,
  },
  landing,
  dashboard,
};
await writeFile(join(outDir, "perf.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
