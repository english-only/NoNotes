#!/usr/bin/env node
/**
 * Contrast gate for the Manan token layer.
 *
 * Reads app/globals.css and measures the real tokens, in both themes, for
 * every pairing the design system relies on. Exits non-zero if any pairing
 * misses its WCAG 2.2 target, so the floor cannot drift silently as the
 * palette evolves.
 *
 * Colour math: OKLCH -> OKLab -> linear sRGB -> WCAG relative luminance.
 * Translucent surfaces are composited in LINEAR light against a worst-case
 * backdrop. That is the conservative bound, not the optimistic one: for a
 * dark translucent panel carrying light text, browser source-over blends in
 * gamma-encoded sRGB and lands on a darker backdrop, i.e. MORE contrast than
 * this model reports. Measuring the pessimistic direction is the point.
 *
 * Usage: node scripts/check-contrast.mjs [--verbose]
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSS_PATH = join(ROOT, "app", "globals.css");

const VERBOSE = process.argv.includes("--verbose");

/* ── Colour math ─────────────────────────────────────────────────────────── */

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** oklch(L C H) or oklch(L C H / alpha) -> [r, g, b, a] with linear-light rgb. */
function oklchToLinear(str) {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/.exec(
    str.trim(),
  );
  if (!m) throw new Error(`Unsupported colour value: ${str}`);
  const L = Number(m[1]);
  const C = Number(m[2]);
  const H = (Number(m[3]) * Math.PI) / 180;
  let a = 1;
  if (m[4] !== undefined) a = Number(m[4]) / (m[5] === "%" ? 100 : 1);

  const A = C * Math.cos(H);
  const B = C * Math.sin(H);

  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

  return [
    clamp01(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    clamp01(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    clamp01(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
    a,
  ];
}

/** sRGB 8-bit channel -> linear light. */
const srgbToLinear = (c) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

/** #rgb, #rrggbb or #rrggbbaa -> [r, g, b, a] with linear-light rgb. */
function hexToLinear(str) {
  const hex = str.trim().slice(1);
  const full =
    hex.length === 3 || hex.length === 4
      ? [...hex].map((c) => c + c).join("")
      : hex;
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(full))
    throw new Error(`Unsupported hex colour: ${str}`);
  const ch = (i) => srgbToLinear(parseInt(full.slice(i, i + 2), 16) / 255);
  const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  return [ch(0), ch(2), ch(4), a];
}

/** Any supported colour notation -> linear-light rgba. */
function parseColour(str) {
  const s = str.trim();
  return s.startsWith("#") ? hexToLinear(s) : oklchToLinear(s);
}

/** WCAG relative luminance. Input is already linear-light sRGB. */
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Composite `top` over `bottom` in linear light. */
function composite(top, bottom) {
  const a = top[3];
  return [
    top[0] * a + bottom[0] * (1 - a),
    top[1] * a + bottom[1] * (1 - a),
    top[2] * a + bottom[2] * (1 - a),
    1,
  ];
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Smallest tint alpha at which a glass panel of colour `panel` carrying `fg`
 * reaches `target` over `backdrop`. Returns null if unreachable even opaque.
 */
function minPanelAlpha(fg, panel, backdrop, target) {
  const at = (alpha) =>
    composite([panel[0], panel[1], panel[2], alpha], backdrop);
  if (contrast(fg, at(1)) < target) return null;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (contrast(fg, at(mid)) >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

const OPAQUE_WHITE = [1, 1, 1, 1];
const OPAQUE_BLACK = [0, 0, 0, 1];

/* ── Token parsing ───────────────────────────────────────────────────────── */

function extractBlocks(css, selector) {
  const re = new RegExp(`^\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`, "m");
  const blocks = [];
  let from = 0;
  for (;;) {
    const slice = css.slice(from);
    const m = re.exec(slice);
    if (!m) break;
    const start = from + m.index + m[0].length;
    let depth = 1;
    let i = start;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    blocks.push(css.slice(start, i - 1));
    from = i;
  }
  return blocks;
}

function parseTokens(blocks) {
  const tokens = new Map();
  for (const block of blocks) {
    for (const decl of block.split(";")) {
      const at = decl.indexOf(":");
      if (at === -1) continue;
      const name = decl.slice(0, at).trim();
      const value = decl.slice(at + 1).trim();
      if (!name.startsWith("--")) continue;
      if (tokens.has(name)) continue; // first definition wins
      tokens.set(name, value);
    }
  }

  // Manan maps semantic tokens onto the palette (`--background: var(--paper)`).
  // Resolve one level of alias chains so every token reaches a literal colour;
  // an unresolvable token stays as written and fails loudly at measurement.
  const VAR = /^var\(\s*(--[\w-]+)\s*\)$/;
  for (const [name, value] of tokens) {
    let current = value;
    const seen = new Set([name]);
    for (let i = 0; i < 8; i++) {
      const m = VAR.exec(current);
      if (!m) break;
      if (seen.has(m[1])) throw new Error(`Circular token alias: ${name}`);
      seen.add(m[1]);
      const next = tokens.get(m[1]);
      if (next === undefined) throw new Error(`Unknown token alias: ${m[1]}`);
      current = next;
    }
    tokens.set(name, current);
  }

  return tokens;
}

/* Alpha tiers. Frosted is decorative by contract: blur carries the depth, the
 * transparency is not allowed to carry text. Enforced below. */
const FROSTED = 0.72;
const VEILED = 0.94;
const OVERLAY = 0.96;

function buildTheme(name, tokens) {
  const color = (token) => {
    const raw = tokens.get(token);
    if (raw === undefined) throw new Error(`${name}: missing token ${token}`);
    return parseColour(raw);
  };
  const raw = (token) => tokens.get(token);

  /** Worst-case backdrop for a translucent tier in this theme. */
  // Dark theme: a bright page or photo behind the glass appears washed out but
  // still darkened -> white is the hardest backdrop.
  // Light theme: the glass is near-white, so the darkest backdrop leaves the
  // least headroom for dark text -> black is the hardest backdrop.
  const worstBackdrop = name === "dark" ? OPAQUE_WHITE : OPAQUE_BLACK;

  // The tint a glass panel is made of. Defaults to the card surface, which is
  // what the style tile measured.
  const glassSurface = tokens.has("--glass-surface")
    ? color("--glass-surface")
    : color("--card");

  const glass = (tier, alpha) => {
    const panel = [glassSurface[0], glassSurface[1], glassSurface[2], alpha];
    return composite(panel, worstBackdrop);
  };

  const worstBackdropName = name === "dark" ? "white" : "black";
  return { name, color, raw, glass, glassSurface, worstBackdrop, worstBackdropName };
}

/* ── The pairings that must hold ─────────────────────────────────────────── */

const TARGET_TEXT = 4.5;
const TARGET_LARGE = 3;

function pairings(theme) {
  const { color, glass, raw } = theme;
  const onCanvas = (token) => ({
    bg: color("--background"),
    fg: color(token),
  });

  return [
    // Core reading surfaces on the canvas.
    { label: "--foreground on --background", ...onCanvas("--foreground"), target: TARGET_TEXT },
    { label: "--muted-foreground on --background", ...onCanvas("--muted-foreground"), target: TARGET_TEXT },
    { label: "--primary on --background", ...onCanvas("--primary"), target: TARGET_TEXT },
    { label: "--destructive on --background", ...onCanvas("--destructive"), target: TARGET_TEXT },
    { label: "--success on --background", ...onCanvas("--success"), target: TARGET_TEXT },
    { label: "--warning on --background", ...onCanvas("--warning"), target: TARGET_TEXT },
    { label: "--info on --background", ...onCanvas("--info"), target: TARGET_TEXT },

    // Cards and raised surfaces.
    { label: "--foreground on --card", bg: color("--card"), fg: color("--foreground"), target: TARGET_TEXT },
    { label: "--muted-foreground on --card", bg: color("--card"), fg: color("--muted-foreground"), target: TARGET_TEXT },
    { label: "--card-foreground on --surface-3", bg: color("--surface-3"), fg: color("--foreground"), target: TARGET_TEXT },
    { label: "--muted-foreground on --surface-3", bg: color("--surface-3"), fg: color("--muted-foreground"), target: TARGET_TEXT },

    // Semantic fills that carry their own foreground.
    { label: "--primary-foreground on --primary", bg: color("--primary"), fg: color("--primary-foreground"), target: TARGET_TEXT },
    { label: "--secondary-foreground on --secondary", bg: color("--secondary"), fg: color("--secondary-foreground"), target: TARGET_TEXT },
    { label: "--accent-foreground on --accent", bg: color("--accent"), fg: color("--accent-foreground"), target: TARGET_TEXT },

    // Sidebar is its own surface with its own token set.
    { label: "--sidebar-foreground on --sidebar", bg: color("--sidebar"), fg: color("--sidebar-foreground"), target: TARGET_TEXT },

    // Non-text contrast per WCAG 2.2 SC 1.4.11. The focus indicator is a real
    // requirement; a hairline divider is decorative, so it is reported only.
    { label: "--ring vs --background (focus indicator)", bg: color("--background"), fg: color("--ring"), target: TARGET_LARGE },
    { label: "--border vs --background (divider, informational)", bg: color("--background"), fg: color("--border"), target: 1.01, informational: true },

    // Glass tiers over their worst-case backdrop. These are the pairings that
    // fail in the wild, because the backdrop is not under our control.
    { label: "--foreground over veiled glass", bg: glass("veiled", VEILED), fg: color("--foreground"), target: TARGET_TEXT },
    { label: "--muted-foreground over veiled glass", bg: glass("veiled", VEILED), fg: color("--muted-foreground"), target: TARGET_TEXT },
    // --primary is a FILL colour. Over a lightened glass panel it does not hold,
    // so text uses --primary-ink, which is tuned for exactly this pairing.
    { label: "--primary-ink on --background", bg: color("--background"), fg: color("--primary-ink"), target: TARGET_TEXT },
    { label: "--primary-ink over veiled glass", bg: glass("veiled", VEILED), fg: color("--primary-ink"), target: TARGET_TEXT },
    { label: "--primary-ink over overlay glass", bg: glass("overlay", OVERLAY), fg: color("--primary-ink"), target: TARGET_TEXT },
    { label: "--primary-foreground on --primary-ink", bg: color("--primary-ink"), fg: color("--primary-foreground"), target: 1.01, informational: true },
    { label: "--foreground over overlay glass", bg: glass("overlay", OVERLAY), fg: color("--foreground"), target: TARGET_TEXT },
    { label: "--muted-foreground over overlay glass", bg: glass("overlay", OVERLAY), fg: color("--muted-foreground"), target: TARGET_TEXT },

    // Manuscript palette. `--paper`, `--cream` and `--saffron` are declared in
    // `:root` only, so these are light-theme rules; the dark theme re-expresses
    // the same meaning through the semantic tokens measured above.
    ...(theme.raw("--saffron") !== undefined
      ? [
          // Saffron is an accent fill and a rule. It clears 4.5:1 on paper and
          // must never be asked to clear it on cream: that pairing is forbidden.
          { label: "--saffron on --paper (accent text, just above the line)", bg: color("--paper"), fg: color("--saffron"), target: TARGET_TEXT },
          { label: "--saffron on --cream (FORBIDDEN, must stay below 4.5)", bg: color("--cream"), fg: color("--saffron"), target: TARGET_TEXT, forbidden: true },
          { label: "--foreground on --saffron-soft (accent tint behind text)", bg: color("--saffron-soft"), fg: color("--foreground"), target: TARGET_TEXT },
          { label: "--indigo-deep on --cream (headings on recessed panels)", bg: color("--cream"), fg: color("--indigo-deep"), target: TARGET_TEXT },
          { label: "--muted-foreground on --cream (secondary text on panels)", bg: color("--cream"), fg: color("--muted-foreground"), target: TARGET_TEXT },
        ]
      : []),

    // Documented in the style tile as measured, useful to see drift.
    ...(VERBOSE
      ? [
          { label: "--foreground over frosted glass", bg: glass("frosted", FROSTED), fg: color("--foreground"), target: 1.01, informational: true },
          { label: "--muted-foreground over frosted glass", bg: glass("frosted", FROSTED), fg: color("--muted-foreground"), target: 1.01, informational: true },
        ]
      : []),
  ].map((p) => ({ ...p, raw }));
}

/* ── Report ──────────────────────────────────────────────────────────────── */

// Comments are stripped before parsing: a comment sitting between two
// declarations otherwise merges into the following declaration's name and the
// token silently vanishes from the gate.
const css = readFileSync(CSS_PATH, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const themes = [
  buildTheme("light", parseTokens(extractBlocks(css, ":root"))),
  buildTheme("dark", parseTokens(extractBlocks(css, ".dark"))),
];

let failures = 0;

console.log("Manan contrast gate");
console.log(`source: ${CSS_PATH}\n`);

for (const theme of themes) {
  console.log(`${theme.name.toUpperCase()} THEME`);
  for (const p of pairings(theme)) {
    // A translucent foreground (hairlines, tints) has no contrast until it is
    // composited onto the surface behind it.
    const fg = p.fg[3] < 1 ? composite(p.fg, p.bg) : p.fg;
    const ratio = contrast(fg, p.bg);
    // A forbidden pairing is a rule in the other direction: the gate fails if it
    // ever becomes legible, because that would invite text onto it.
    const pass = p.forbidden ? ratio < p.target : ratio >= p.target;
    const mark = p.informational ? "·" : pass ? "PASS" : "FAIL";
    if (!pass && !p.informational) failures++;
    console.log(
      `  ${mark}  ${ratio.toFixed(2).padStart(6)}:1  (>= ${p.target.toFixed(1)})  ${p.label}`,
    );
  }

  // Ratio is the wrong number to quote for a decorative tint, so surface the
  // opacity at which muted text would become legible, as a distance-to-the-line.
  const need = minPanelAlpha(
    theme.color("--muted-foreground"),
    theme.glassSurface,
    theme.worstBackdrop,
    TARGET_TEXT,
  );
  console.log(
    `  ·  worst backdrop ${theme.worstBackdropName}: muted text needs tint alpha` +
      (need === null
        ? ` unreachable at any alpha (fully opaque gives ${contrast(theme.color("--muted-foreground"), theme.glassSurface).toFixed(2)}:1)`
        : ` >= ${need.toFixed(3)} for ${TARGET_TEXT}:1`),
  );

  // The frosted tier is decorative by contract, and only the dark theme can be
  // held to it: in the light theme a near-white panel stays legible over its
  // hardest backdrop, so the rule there is a convention rather than a
  // consequence of the numbers.
  const frostedMuted = contrast(
    theme.color("--muted-foreground"),
    theme.glass("frosted", FROSTED),
  );
  if (theme.name === "dark") {
    const ok = frostedMuted < TARGET_TEXT;
    if (!ok) failures++;
    console.log(
      `  ${ok ? "PASS" : "FAIL"}  frosted tier is measurably text-ineligible (muted ${frostedMuted.toFixed(2)}:1 < ${TARGET_TEXT}:1)\n`,
    );
  } else {
    console.log(
      `  ·  frosted is decorative by convention here: muted text measures` +
        ` ${frostedMuted.toFixed(2)}:1 over the hardest backdrop, so blur-only` +
        ` depth is a style rule in this theme, not a forced one\n`,
    );
  }
}

/* ── Identity colours ────────────────────────────────────────────────────── */

const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toHex = (linear) =>
  "#" +
  linear
    .slice(0, 3)
    .map((c) => Math.round(clamp01(toGamma(c)) * 255).toString(16).padStart(2, "0"))
    .join("");

console.log("IDENTITY COLOURS (must match viewport themeColor / manifest theme_color)");
for (const theme of themes) {
  console.log(`  ${theme.name.padEnd(5)} canvas ${toHex(theme.color("--background"))}`);
}
console.log(
  `\n${failures === 0 ? "OK — all pairings meet target." : `${failures} pairing(s) below target.`}`,
);

process.exit(failures === 0 ? 0 : 1);
