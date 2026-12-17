#!/usr/bin/env node
/** Structural checks for docs/plans/manan-v1/PRD.md and its eleven parts. */
import { readFileSync } from "node:fs";

const root = new URL("../../docs/plans/manan-v1/", import.meta.url);
const prd = readFileSync(new URL("PRD.md", root), "utf8");
let fail = 0;
const bad = (m) => {
  console.log(`FAIL: ${m}`);
  fail++;
};

const lines = prd.split("\n");

// 1. Parts present, in order, exactly once as body headings.
const parts = lines.filter((l) => /^## Part \d+ — /.test(l));
if (parts.length !== 11) bad(`expected 11 part headings, found ${parts.length}`);
parts.forEach((l, i) => {
  if (!l.startsWith(`## Part ${i + 1} — `)) bad(`part order wrong at ${i + 1}: ${l}`);
});

// 2. No duplicate headings.
const seen = new Map();
for (const l of lines) if (/^#{1,4} /.test(l)) seen.set(l, (seen.get(l) ?? 0) + 1);
for (const [h, n] of seen) if (n > 1) bad(`duplicate heading (${n}): ${h}`);

// 3. Tables rectangular.
const cells = (l) =>
  l.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).length;
let block = [];
let start = 0;
const flush = () => {
  if (block.length >= 2) {
    const widths = new Set(block);
    if (widths.size > 1) bad(`ragged table near line ${start}`);
  }
  block = [];
};
lines.forEach((l, i) => {
  const t = l.trim();
  if (t.startsWith("|") && t.endsWith("|")) {
    if (!block.length) start = i + 1;
    block.push(cells(t));
  } else flush();
});
flush();

// 4. Each part has numbered subsections.
for (const f of ["01-vision", "02-ia", "03-design", "04-motion", "05-data",
  "06-study", "07-assess", "08-insights-settings", "09-platform", "10-phases",
  "11-quality"]) {
  const txt = readFileSync(new URL(`prd/${f}.md`, root), "utf8");
  const n = f.slice(0, 2).replace(/^0/, "");
  if (!new RegExp(`^### ${n}\\.1(\\.| )`, "m").test(txt)) bad(`${f}: missing ### ${n}.1`);
  if (/\[TBD\]|TODO|lorem ipsum/i.test(txt)) bad(`${f}: placeholder text`);
}

// 5. Required anchors a reviewer will look for.
const required = [
  "## Phase map",
  "## How to read this document",
  "## What to check, as the external reviewer",
  "Part 10 — Delivery plan",
  "Part 11 — Quality, benchmarks, risks and review",
  "R-9",
  "1.1",
];
for (const r of required) if (!prd.includes(r)) bad(`missing anchor: ${r}`);

console.log(
  `${lines.length} lines, ${parts.length} parts, ${prd.split(/\s+/).length} words.`,
);
console.log(fail ? `${fail} check(s) failed` : "PRD checks passed");
process.exit(fail ? 1 : 0);
