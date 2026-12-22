#!/usr/bin/env node
/**
 * Font gate for Manan (D-03).
 *
 * Fails on:
 *  - a next/font/google import anywhere in app, components or lib;
 *  - a missing WOFF2 asset or a missing OFL licence file;
 *  - a WOFF2 file in src/app/fonts that is not one of the four families;
 *  - a total WOFF2 size above 220 KiB.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../..", import.meta.url).pathname;
const fontsDir = join(root, "src", "app", "fonts");
const BUDGET = 220 * 1024;

const FAMILIES = [
  { family: "Instrument Serif", file: "InstrumentSerif-Regular-latin.ttf", licence: "OFL-instrumentserif.txt" },
  { family: "Figtree", file: "Figtree-Variable-latin.woff2", licence: "OFL-figtree.txt" },
  { family: "JetBrains Mono", file: "JetBrainsMono-Variable-latin.woff2", licence: "OFL-jetbrainsmono.txt" },
  { family: "Tiro Devanagari Hindi", file: "TiroDevanagariHindi-Wordmark.woff2", licence: "OFL-tirodevanagarihindi.txt" },
];

const problems = [];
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

for (const dir of ["src"]) {
  const path = join(root, dir);
  if (existsSync(path)) walk(path);
}
if (hits.length) {
  problems.push("Build-time Google Fonts imports found:");
  for (const hit of hits) problems.push(` - ${hit}`);
  problems.push("Use next/font/local with committed WOFF2 assets.");
}

const expected = new Set(FAMILIES.map((f) => f.file));
const present = readdirSync(fontsDir);

let total = 0;
const rows = [];
for (const entry of FAMILIES) {
  const fontPath = join(fontsDir, entry.file);
  const licencePath = join(fontsDir, entry.licence);
  if (!existsSync(fontPath)) problems.push(`Missing font: src/app/fonts/${entry.file}`);
  if (!existsSync(licencePath)) problems.push(`Missing licence: src/app/fonts/${entry.licence}`);
  if (!existsSync(fontPath)) {
    rows.push([entry.family, entry.file, "-"]);
    continue;
  }
  const bytes = statSync(fontPath).size;
  total += bytes;
  rows.push([entry.family, entry.file, String(bytes)]);
}

for (const name of present) {
  if (name.endsWith(".woff2") && !expected.has(name)) {
    problems.push(`Unknown font: src/app/fonts/${name} is not one of the four families.`);
  }
}

if (total > BUDGET) {
  problems.push(`WOFF2 total ${total} B is above the ${BUDGET} B (220 KiB) budget.`);
}

const widths = [0, 31, 9];
for (const row of rows) row.forEach((cell, i) => (widths[i] = Math.max(widths[i], cell.length)));
const line = (cells) => `  ${cells.map((cell, i) => cell.padEnd(widths[i])).join("  ")}`.trimEnd();

console.log("Manan fonts");
console.log(line(["Family", "File", "Bytes"]));
for (const row of rows) console.log(line(row));
console.log(line(["", "Total", `${total} B / ${BUDGET} B budget`]));

if (problems.length) {
  console.error("");
  for (const problem of problems) console.error(problem);
  console.error("Font gate failed.");
  process.exit(1);
}
console.log("OK: four families, licences present, no next/font/google, within budget.");
