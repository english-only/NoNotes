#!/usr/bin/env node
/** Fails if the app reintroduces build-time Google Fonts fetching. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      if (name === "node_modules" || name === ".next") continue;
      walk(path);
    } else if (/\.(tsx?|jsx?)$/.test(name)) {
      const text = readFileSync(path, "utf8");
      if (text.includes("next/font/google")) hits.push(path.replace(root, ""));
    }
  }
}

walk(join(root, "app"));
if (hits.length) {
  console.error("Build-time Google Fonts imports found:");
  for (const hit of hits) console.error(` - ${hit}`);
  console.error("Use next/font/local with committed WOFF2 assets.");
  process.exit(1);
}
console.log("OK: no next/font/google imports.");
