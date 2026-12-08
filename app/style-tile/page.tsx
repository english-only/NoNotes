"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import "./tile.css";

/* ── The measured evidence ──────────────────────────────────────────────
 * Every ratio below was computed with a WCAG 2.x implementation over the
 * candidate's own token values: OKLCH -> linear sRGB -> relative luminance,
 * with alpha compositing done in linear space. Worst-case backdrop is pure
 * white (#fff), i.e. a bright textbook photo behind frosted glass.
 */

type Measured = {
  fgOnCanvas: number;
  mutedOnCanvas: number;
  accentOnCanvas: number;
  decorativeFgWhite: number;
  decorativeMutedWhite: number;
  veiledFgWhite: number;
  veiledMutedWhite: number;
  overlayFgWhite: number;
  overlayMutedWhite: number;
  minAlphaMuted: number;
};

type Candidate = {
  id: string;
  label: string;
  rationale: string;
  t: Record<string, string>;
  m: Measured;
};

const CANDIDATES: Candidate[] = [
  {
    id: "current",
    label: "Current (violet)",
    rationale: "Shipped palette, kept here as the control. Violet primary, deep indigo canvas.",
    t: {
      canvas: "oklch(0.11 0.028 260)",
      surface: "oklch(0.15 0.03 260)",
      surface2: "oklch(0.19 0.032 260)",
      border: "oklch(1 0 0 / 10%)",
      fg: "oklch(0.935 0.015 260)",
      muted: "oklch(0.76 0.022 260)",
      accent: "oklch(0.72 0.16 287)",
      accentFg: "oklch(0.13 0.025 260)",
      success: "oklch(0.72 0.17 155)",
      warning: "oklch(0.82 0.15 85)",
      destructive: "oklch(0.65 0.2 25)",
      info: "oklch(0.72 0.14 235)",
    },
    m: {
      fgOnCanvas: 16.91, mutedOnCanvas: 9.53, accentOnCanvas: 7.89,
      decorativeFgWhite: 2.61, decorativeMutedWhite: 1.47,
      veiledFgWhite: 7.67, veiledMutedWhite: 4.32,
      overlayFgWhite: 9.31, overlayMutedWhite: 5.25,
      minAlphaMuted: 0.944,
    },
  },
  {
    id: "A",
    label: "A · Neutral + sky",
    rationale: "Near-neutral surfaces so content carries the colour, with one cool sky accent for state and action.",
    t: {
      canvas: "oklch(0.14 0.008 250)",
      surface: "oklch(0.19 0.010 250)",
      surface2: "oklch(0.235 0.012 250)",
      border: "oklch(1 0 0 / 12%)",
      fg: "oklch(0.95 0.008 250)",
      muted: "oklch(0.78 0.012 250)",
      accent: "oklch(0.70 0.13 235)",
      accentFg: "oklch(0.16 0.02 250)",
      success: "oklch(0.74 0.15 155)",
      warning: "oklch(0.83 0.13 85)",
      destructive: "oklch(0.68 0.18 25)",
      info: "oklch(0.74 0.12 235)",
    },
    m: {
      fgOnCanvas: 17.21, mutedOnCanvas: 9.96, accentOnCanvas: 7.62,
      decorativeFgWhite: 2.71, decorativeMutedWhite: 1.57,
      veiledFgWhite: 7.80, veiledMutedWhite: 4.51,
      overlayFgWhite: 9.40, overlayMutedWhite: 5.44,
      minAlphaMuted: 0.940,
    },
  },
  {
    id: "B",
    label: "B · Cool teal",
    rationale: "Calm, low-glare, unmistakably not the previous generation's violet. Best muted-text contrast of the three.",
    t: {
      canvas: "oklch(0.14 0.014 215)",
      surface: "oklch(0.19 0.016 215)",
      surface2: "oklch(0.235 0.018 215)",
      border: "oklch(1 0 0 / 12%)",
      fg: "oklch(0.95 0.010 215)",
      muted: "oklch(0.79 0.018 215)",
      accent: "oklch(0.74 0.12 195)",
      accentFg: "oklch(0.16 0.02 215)",
      success: "oklch(0.75 0.15 160)",
      warning: "oklch(0.83 0.13 85)",
      destructive: "oklch(0.68 0.18 25)",
      info: "oklch(0.75 0.12 215)",
    },
    m: {
      fgOnCanvas: 17.23, mutedOnCanvas: 10.34, accentOnCanvas: 9.06,
      decorativeFgWhite: 2.72, decorativeMutedWhite: 1.63,
      veiledFgWhite: 7.80, veiledMutedWhite: 4.69,
      overlayFgWhite: 9.41, overlayMutedWhite: 5.65,
      minAlphaMuted: 0.935,
    },
  },
  {
    id: "C",
    label: "C · Warm amber",
    rationale: "Warmest and most distinct from the field; amber carries progress and success without a second colour.",
    t: {
      canvas: "oklch(0.145 0.010 60)",
      surface: "oklch(0.195 0.012 60)",
      surface2: "oklch(0.24 0.014 60)",
      border: "oklch(1 0 0 / 12%)",
      fg: "oklch(0.95 0.010 60)",
      muted: "oklch(0.79 0.014 60)",
      accent: "oklch(0.80 0.13 78)",
      accentFg: "oklch(0.18 0.02 60)",
      success: "oklch(0.76 0.14 150)",
      warning: "oklch(0.83 0.13 78)",
      destructive: "oklch(0.68 0.18 25)",
      info: "oklch(0.76 0.11 235)",
    },
    m: {
      fgOnCanvas: 17.09, mutedOnCanvas: 10.22, accentOnCanvas: 10.46,
      decorativeFgWhite: 2.70, decorativeMutedWhite: 1.62,
      veiledFgWhite: 7.75, veiledMutedWhite: 4.63,
      overlayFgWhite: 9.34, overlayMutedWhite: 5.58,
      minAlphaMuted: 0.937,
    },
  },
];

const RATINGS = [
  { value: 1, label: "Again", hint: "Show again today", tone: "destructive" },
  { value: 2, label: "Hard", hint: "Soon", tone: "warning" },
  { value: 3, label: "Good", hint: "On schedule", tone: "success" },
  { value: 4, label: "Easy", hint: "Push it out", tone: "info" },
];

function Ratio({ value, target = 4.5 }: { value: number; target?: number }) {
  const pass = value >= target;
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
      style={{
        color: pass ? "var(--success)" : "var(--destructive)",
        border: `1px solid ${pass ? "var(--success)" : "var(--destructive)"}`,
        opacity: pass ? 0.95 : 1,
      }}
    >
      {value.toFixed(2)}:1 {pass ? "pass" : "FAIL"}
    </span>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]" style={{ color: "var(--fg)" }}>
        {title}
      </h2>
      {note ? (
        <p className="mt-1 max-w-3xl text-sm leading-6" style={{ color: "var(--muted)" }}>
          {note}
        </p>
      ) : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function StyleTilePage() {
  const [id, setId] = useState("B");
  const [motion, setMotion] = useState<"full" | "reduced">("full");
  const [flipped, setFlipped] = useState(false);
  const [rating, setRating] = useState<number | null>(null);

  const c = CANDIDATES.find((x) => x.id === id) ?? CANDIDATES[2];
  const t = c.t;
  const m = c.m;

  return (
    <div
      className="tile min-h-dvh"
      data-motion={motion}
      style={
        {
          "--canvas": t.canvas,
          "--surface": t.surface,
          "--surface-2": t.surface2,
          "--border": t.border,
          "--fg": t.fg,
          "--muted": t.muted,
          "--accent": t.accent,
          "--accent-fg": t.accentFg,
          "--success": t.success,
          "--warning": t.warning,
          "--destructive": t.destructive,
          "--info": t.info,
          background: "var(--canvas)",
          color: "var(--fg)",
        } as CSSProperties
      }
    >
      <div className="mx-auto max-w-6xl px-6 py-12">
        {/* ── Header + controls ─────────────────────────────────────── */}
        <header className="tile-rise">
          <p className="text-xs font-medium uppercase tracking-caps" style={{ color: "var(--accent)" }}>
            NoNotes · Phase 1 gate
          </p>
          <h1 className="mt-3 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Style tile — calm frosted glass
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7" style={{ color: "var(--muted)" }}>
            Three accent directions for the generational makeover, rendered with real tokens and measured contrast.
            This route is isolated: it defines no global tokens and changes nothing in the shipped app. Pick a
            candidate, then approve, reject, or ask for a fourth.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {CANDIDATES.map((x) => {
              const active = x.id === c.id;
              return (
                <button
                  key={x.id}
                  onClick={() => setId(x.id)}
                  className="tile-rating rounded-lg px-3 py-2 text-sm font-medium"
                  style={{
                    background: active ? "var(--accent)" : "var(--surface)",
                    color: active ? "var(--accent-fg)" : "var(--fg)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {x.label}
                </button>
              );
            })}
            <button
              onClick={() => setMotion(motion === "full" ? "reduced" : "full")}
              className="tile-rating ml-auto rounded-lg px-3 py-2 text-sm font-medium"
              style={{ background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" }}
            >
              Motion: {motion === "full" ? "full" : "reduced"}
            </button>
          </div>

          <p className="mt-3 text-sm leading-6" style={{ color: "var(--muted)" }}>
            {c.rationale}
          </p>
        </header>

        {/* ── Palette ───────────────────────────────────────────────── */}
        <Section
          title="Palette"
          note="Colour comes only from tokens — no raw values in component markup. The accent is reserved for action and state, never for decoration."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["canvas", t.canvas],
              ["surface", t.surface],
              ["surface-2", t.surface2],
              ["border", t.border],
              ["foreground", t.fg],
              ["muted-foreground", t.muted],
              ["accent (primary)", t.accent],
              ["accent-foreground", t.accentFg],
              ["success", t.success],
              ["warning", t.warning],
              ["destructive", t.destructive],
              ["info", t.info],
            ].map(([name, value]) => (
              <div
                key={name}
                className="tile-card overflow-hidden rounded-xl"
                style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
              >
                <div className="h-16 w-full" style={{ background: value }} />
                <div className="px-3 py-2">
                  <p className="text-sm font-medium">{name}</p>
                  <p className="mt-0.5 font-mono text-[11px]" style={{ color: "var(--muted)" }}>
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Material system ──────────────────────────────────────── */}
        <Section
          title="Material system — and the rule the measurements forced"
          note="Frosted tier is decorative only. Every surface carrying text uses veiled or overlay, because translucent text surfaces fail WCAG the moment a bright backdrop sits behind them."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {/* dark backdrop */}
            <div
              className="rounded-2xl p-5"
              style={{ background: "var(--canvas)", border: "1px solid var(--border)" }}
            >
              <p className="text-xs font-medium uppercase tracking-caps" style={{ color: "var(--muted)" }}>
                over dark canvas
              </p>
              <div className="mt-4 space-y-3">
                {[
                  ["frosted · decorative", 0.72, 14, m.decorativeFgWhite, m.decorativeMutedWhite, false],
                  ["veiled · carries text", 0.94, 18, m.veiledFgWhite, m.veiledMutedWhite, true],
                  ["overlay · dialogs", 0.96, 22, m.overlayFgWhite, m.overlayMutedWhite, true],
                ].map(([label, alpha, blur, , , carriesText]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl p-4"
                    style={{
                      background: `color-mix(in oklab, var(--surface) ${Number(alpha) * 100}%, transparent)`,
                      backdropFilter: `blur(${blur}px)`,
                      WebkitBackdropFilter: `blur(${blur}px)`,
                      border: "1px solid var(--border)",
                      boxShadow: "inset 0 1px 0 0 oklch(1 0 0 / 6%)",
                    }}
                  >
                    <p className="text-sm font-medium">{String(label)}</p>
                    <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                      {carriesText ? "Body text may sit here." : "No text on this tier."}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* bright stress backdrop — the case that fails */}
            <div
              className="rounded-2xl p-5"
              style={{
                background:
                  "linear-gradient(135deg, oklch(0.99 0 0) 0%, oklch(0.94 0.01 90) 45%, oklch(0.99 0.005 240) 100%)",
                border: "1px solid var(--border)",
              }}
            >
              <p className="text-xs font-medium uppercase tracking-caps" style={{ color: "oklch(0.35 0.02 250)" }}>
                over a bright page or photo — the failure case
              </p>
              <div className="mt-4 space-y-3">
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: `color-mix(in oklab, ${t.surface} 72%, transparent)`,
                    backdropFilter: "blur(14px)",
                    WebkitBackdropFilter: "blur(14px)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">frosted, with text on it</p>
                    <Ratio value={m.decorativeFgWhite} />
                  </div>
                  <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                    Muted text here is unreadable:
                  </p>
                  <div className="mt-1">
                    <Ratio value={m.decorativeMutedWhite} />
                  </div>
                </div>
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: `color-mix(in oklab, ${t.surface} 94%, transparent)`,
                    backdropFilter: "blur(18px)",
                    WebkitBackdropFilter: "blur(18px)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">veiled, with text on it</p>
                    <Ratio value={m.veiledFgWhite} />
                  </div>
                  <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                    Same backdrop, legible — muted text:
                  </p>
                  <div className="mt-1">
                    <Ratio value={m.veiledMutedWhite} />
                  </div>
                </div>
              </div>
              <p className="mt-3 font-mono text-[11px]" style={{ color: "oklch(0.35 0.02 250)" }}>
                min tint alpha for muted text at 4.5:1 → {m.minAlphaMuted.toFixed(3)}
              </p>
            </div>
          </div>
        </Section>

        {/* ── Contrast matrix ──────────────────────────────────────── */}
        <Section
          title="Measured contrast"
          note="Foreground / muted-foreground against every tier over a worst-case white backdrop. Targets: 4.5:1 for body text, 7:1 where we can get it."
        >
          <div className="overflow-x-auto rounded-xl" style={{ border: "1px solid var(--border)" }}>
            <table className="w-full text-sm">
              <thead style={{ background: "var(--surface-2)" }}>
                <tr>
                  {["Pairing", "Ratio", "Notes"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["foreground on canvas", m.fgOnCanvas, "Primary reading surface"],
                  ["muted on canvas", m.mutedOnCanvas, "Secondary text, labels"],
                  ["accent on canvas", m.accentOnCanvas, "Links, active state, emphasis"],
                  ["foreground over veiled glass (white backdrop)", m.veiledFgWhite, "Cards that carry text"],
                  ["muted over veiled glass (white backdrop)", m.veiledMutedWhite, "The tightest pairing in the system"],
                  ["foreground over overlay (white backdrop)", m.overlayFgWhite, "Dialogs and sheets"],
                  ["muted over overlay (white backdrop)", m.overlayMutedWhite, "Dialog secondary text"],
                ].map(([label, value, note]) => (
                  <tr key={String(label)} style={{ borderTop: "1px solid var(--border)" }}>
                    <td className="px-4 py-3">{String(label)}</td>
                    <td className="px-4 py-3">
                      <Ratio value={Number(value)} />
                    </td>
                    <td className="px-4 py-3" style={{ color: "var(--muted)" }}>
                      {String(note)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* ── Typography ───────────────────────────────────────────── */}
        <Section
          title="Typography"
          note="Scale follows the recovered NoNotes ruleset exactly. Note the conflict it exposes: the ruleset says font-heading is Geist Sans, while app/layout.tsx loads Space Grotesk for headings."
        >
          <div className="space-y-4 rounded-xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <p className="font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Page h1 — exactly one per route
            </p>
            <p className="font-heading text-xl font-semibold">Section title — font-heading, xl</p>
            <p className="font-heading text-base font-medium">Card title — font-heading, base, medium</p>
            <p className="max-w-2xl text-base leading-7">
              Body — text-base leading-7. The study loop is read in long sessions, so the measure stays under 75
              characters and line height stays generous.
            </p>
            <p className="max-w-2xl text-sm leading-6" style={{ color: "var(--muted)" }}>
              Secondary body — text-sm leading-6 muted. Used for hints, timestamps and supporting detail.
            </p>
            <p className="text-sm font-medium">Label — text-sm font-medium</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Metadata — text-xs
            </p>
            <p className="text-xs font-medium uppercase tracking-caps" style={{ color: "var(--muted)" }}>
              Overline
            </p>
            <p className="font-mono text-sm" style={{ color: "var(--muted)" }}>
              Mono — 1,024 cards · 173 due · 14 day streak
            </p>
          </div>
        </Section>

        {/* ── Radius + spacing ─────────────────────────────────────── */}
        <Section title="Radius and rhythm" note="Radius conventions from the ruleset, with intentional variation rather than one radius everywhere.">
          <div className="flex flex-wrap items-end gap-6">
            {[
              ["rounded-lg · buttons", "12px"],
              ["rounded-xl · cards", "16px"],
              ["rounded-2xl · hero", "24px"],
              ["rounded-full · progress", "999px"],
            ].map(([label, radius]) => (
              <div key={label} className="text-center">
                <div
                  className="size-24"
                  style={{
                    borderRadius: radius,
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    boxShadow: "inset 0 1px 0 0 oklch(1 0 0 / 6%)",
                  }}
                />
                <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Motion ───────────────────────────────────────────────── */}
        <Section
          title="Motion"
          note="Ease-out entering, ease-in exiting, never linear. Flip the motion toggle above to see the reduced-motion demotion — every sample stays comprehensible with motion removed."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <p className="text-sm font-medium">Entering — ease-out, 200ms</p>
              <div
                key={`rise-${id}-${motion}`}
                className="tile-rise mt-3 rounded-lg px-4 py-3 text-sm"
                style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
              >
                Staggered section reveal
              </div>
              <div className="mt-4">
                <p className="text-sm font-medium">Progress fill — 300ms</p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                  <div
                    key={`fill-${id}-${motion}`}
                    className="tile-progress-fill h-full rounded-full"
                    style={{ width: "62%", background: "linear-gradient(90deg, var(--accent), var(--accent))" }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <p className="text-sm font-medium">Card reveal — 3D flip, 300ms</p>
              <button
                onClick={() => setFlipped((f) => !f)}
                className="tile-reveal mt-3 w-full text-left"
                data-flipped={flipped}
                aria-pressed={flipped}
              >
                <div className="tile-reveal-inner">
                  <div
                    className="tile-face rounded-xl px-4 py-8 text-center"
                    style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
                  >
                    <p className="text-xs uppercase tracking-caps" style={{ color: "var(--muted)" }}>
                      prompt
                    </p>
                    <p className="mt-2 font-heading text-lg font-medium">What does FSRS optimise for?</p>
                    <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
                      Click to reveal
                    </p>
                  </div>
                  <div
                    className="tile-face tile-face-back rounded-xl px-4 py-8 text-center"
                    style={{ background: "var(--surface-2)", border: "1px solid var(--accent)" }}
                  >
                    <p className="text-xs uppercase tracking-caps" style={{ color: "var(--muted)" }}>
                      answer
                    </p>
                    <p className="mt-2 text-sm leading-6">
                      Review timing that keeps recall probability above your target, using the least number of reviews.
                    </p>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </Section>

        {/* ── Composite ────────────────────────────────────────────── */}
        <Section
          title="Composite — the study loop in this language"
          note="Layering, material and the rating row together, at the size and density the flagship screen will use."
        >
          <div
            className="overflow-hidden rounded-2xl"
            style={{ background: "var(--canvas)", border: "1px solid var(--border)" }}
          >
            <div
              className="flex items-center justify-between px-5 py-3"
              style={{
                background: `color-mix(in oklab, var(--surface) 80%, transparent)`,
                backdropFilter: "blur(14px)",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="grid size-8 place-items-center rounded-lg text-xs font-semibold"
                  style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
                >
                  N
                </div>
                <span className="font-heading text-sm font-semibold">Study session</span>
              </div>
              <span className="text-xs" style={{ color: "var(--muted)" }}>
                17 of 32
              </span>
            </div>

            <div className="p-6">
              <div className="mx-auto max-w-2xl">
                <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                  <div
                    key={`bar-${id}-${motion}`}
                    className="tile-progress-fill h-full rounded-full"
                    style={{ width: "53%", background: "var(--accent)" }}
                  />
                </div>

                <div
                  className="tile-card mt-6 rounded-2xl p-8"
                  style={{
                    background: `color-mix(in oklab, var(--surface) 94%, transparent)`,
                    backdropFilter: "blur(18px)",
                    border: "1px solid var(--border)",
                    boxShadow: "0 24px 60px -40px oklch(0 0 0 / 90%)",
                  }}
                >
                  <p className="text-xs font-medium uppercase tracking-caps" style={{ color: "var(--muted)" }}>
                    Cellular respiration · Biology
                  </p>
                  <p className="mt-4 font-heading text-xl font-medium leading-8">
                    Where in the cell does the Krebs cycle take place?
                  </p>
                  <p className="mt-6 text-sm leading-6" style={{ color: "var(--muted)" }}>
                    Space to reveal · 1–4 to rate
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {RATINGS.map((r) => {
                    const selected = rating === r.value;
                    return (
                      <button
                        key={r.value}
                        className="tile-rating rounded-xl px-3 py-3 text-left"
                        data-selected={selected}
                        onClick={() => setRating(r.value)}
                        style={{
                          background: selected ? "var(--surface-2)" : "var(--surface)",
                          border: `1px solid ${selected ? `var(--${r.tone})` : "var(--border)"}`,
                        }}
                      >
                        <span className="block text-sm font-medium" style={{ color: `var(--${r.tone})` }}>
                          {r.label}
                        </span>
                        <span className="mt-0.5 block text-xs" style={{ color: "var(--muted)" }}>
                          {r.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </Section>

        {/* ── Sign-off ─────────────────────────────────────────────── */}
        <Section title="What I need from you" note="Phase 1 cannot close until these are answered; the rest of the makeover is gated behind the tile.">
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-6">
            <li>
              <strong>Q3 — accent:</strong> approve A, B or C (or ask for a fourth direction). Teal wins on muted-text
              contrast ({CANDIDATES[2].m.veiledMutedWhite.toFixed(2)}:1), amber wins on accent contrast (
              {CANDIDATES[3].m.accentOnCanvas.toFixed(2)}:1 on canvas), neutral+sky is the most restrained.
            </li>
            <li>
              <strong>Q2 — light theme:</strong> the tile is dark-primary. Say whether a real light theme ships or the
              light tokens get deleted. Half the token system is currently dead code.
            </li>
            <li>
              <strong>Typography conflict:</strong> the ruleset names Geist Sans for headings; the code loads Space
              Grotesk. Pick one and I will align ruleset and code.
            </li>
            <li>
              <strong>Material rule:</strong> confirm the measured conclusion — frosted stays decorative, text lives on
              veiled (≥0.94) or overlay (≥0.96).
            </li>
          </ol>
        </Section>

        <footer className="mt-12 border-t pt-6 text-xs" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
          Isolated route: no global tokens changed, no components touched. Ratios computed over linear-space alpha
          compositing against a worst-case white backdrop; targets are WCAG 2.2 AA (4.5:1 body, 3:1 non-text).
        </footer>
      </div>
    </div>
  );
}
