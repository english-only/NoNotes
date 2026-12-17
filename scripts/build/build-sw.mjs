#!/usr/bin/env node
/**
 * Generate public/sw.js from scripts/build/sw-template.mjs and the real Next build.
 * The build ID is embedded in the worker bytes so a deploy always installs a
 * new worker (a byte-identical /sw.js would never update).
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import template from "./sw-template.mjs";

const root = new URL("../..", import.meta.url).pathname;
const buildIdPath = join(root, ".next", "BUILD_ID");
if (!existsSync(buildIdPath)) {
  console.error("Missing .next/BUILD_ID; run `next build` before generating the worker.");
  process.exit(1);
}
const buildId = readFileSync(buildIdPath, "utf8").trim();

const assets = [];
const staticRoot = join(root, ".next", "static");
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path);
    else if (/\.(js|css|woff2)$/.test(name) && !name.includes("pdf.worker")) {
      assets.push(
        "/_next/static/" + relative(staticRoot, path).replaceAll("\\", "/"),
      );
    }
  }
}
walk(staticRoot);

// Public shell only. Authenticated workspace HTML/RSC is never precached
// (SPEC §16.7); the offline fallback stays static.
const shellRoutes = [
  "/",
  "/pricing",
  "/subjects",
  "/legal/terms",
  "/legal/privacy",
  "/legal/ai",
  "/legal/refunds",
  "/legal/acceptable-use",
  "/help",
  "/install",
  "/offline",
  "/manifest.json",
  "/favicon.svg",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];
const precache = [...new Set([...shellRoutes, ...assets])].sort();

const worker = template
  .replaceAll("__BUILD_ID__", buildId)
  .replace("__PRECACHE_URLS__", JSON.stringify(precache, null, 2));

writeFileSync(join(root, "public", "sw.js"), worker);
writeFileSync(
  join(root, "public", "sw-manifest.json"),
  JSON.stringify({ buildId, assets: precache }, null, 2) + "\n",
);
console.log(`Generated public/sw.js for ${buildId}: ${precache.length} precache entries.`);
