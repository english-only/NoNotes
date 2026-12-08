# Phase 0 — Measured baseline

Captured 2026-10-08 on `main` (`cff4cc4`) with the Phase 1 token/style-tile work already in the working tree. Every "no regression" claim in later phases compares against this file, not against remembered numbers in docs.

## Test counts (measured)

| Suite | Command | Count | Result |
| --- | --- | --- | --- |
| Unit / integration | `npx vitest run` | **39 files, 388 tests** | ✅ pass |
| Typecheck | `npx tsc --noEmit` | — | ✅ clean |
| Contrast gate | `npm run check:contrast` | 12 pairings + identity colours | ✅ exit 0 |
| E2E | `npx playwright test` | **15 spec files, 133 tests** | ✅ pass (chromium) |
| Lint | `npm run lint` | app/components/lib | ✅ exit 0 |
| Build | `npx next build` | all routes compile | ✅ pass |

### Reconciling the doc contradiction (Phase 0 deliverable 4)

- `AGENTS.md` / `.agents/FRONTEND.md` said **268**; `README.md` said **378**.
- **Measured: 378.** `README.md` was right; the 268 figure is stale and has been removed from `.agents/FRONTEND.md`.

## Token / material state at baseline

- Glass tiers live in `app/globals.css`: `frosted` (72%, 14px, decorative, no text), `veiled` (94%, 18px, carries copy), `overlay` (96%, 22px, dialogs/sheet/palette).
- Accent: teal family (`hue ≈ 200`), violet removed from tokens. `--primary-ink` carries accent-as-text (6.09:1 over veiled glass vs 3.56:1 for `--primary`).
- Both themes designed: dark primary (`#040b0d`), light (`#f6fbfd`); `lib/theme.ts` + pre-paint bootstrap select between them.
- Worst-case measured pairings (white backdrop, linear-light compositing) all ≥ 4.5:1 — see `npm run check:contrast`.

## Measured state after Phase 2–4 work on this branch

- Study loop: `cardFlip` / `ratingPulse` / `progressFill` wired in `app/(workspace)/study/_components/study-session.tsx`; M4/M5 hooks in `lib/study-metrics.ts`.
- Reduced-motion path covered by `tests/e2e/study.spec.ts` ("Reduced motion" describe block).
- Shell/nav: Study-first hierarchy in `components/layout/navigation.ts`; both renderers updated; nav label "Feynman" → "Explain".
- Landing: §5.2 DECIDED voice copy applied; glass-veiled header; product-preview ornament removed so the only glow on the page is the governed `.app-backdrop` ambient wash.
- PWA identity: icons/favicon recolored, `sw.js` cache bumped, manifest/theme colors updated to the new canvas (`#040b0d` dark / `#f6fbfd` light).
- Docs: `.agents/FRONTEND.md` reconciled; `README.md` test counts updated to current measured values.

## Open items (deliberately not closed)

- Q2/Q3: accent and light theme are implemented as teal + designed light with dark default; confirm or re-open in the style tile before finalizing.
- Name: still `NoNotes`; rename workstream not landed (PRD §9.5 forbids adopting a name without availability checks).
- Metrics: M4/M5 instrumented locally; M1–M3 and a user-facing metrics panel not yet implemented (PRD Phase 5).

## Environment notes

- Playwright browsers absent on this machine (see above).
- Dev-mode HMR websocket does not hydrate through the preview proxy; verification should use the production build (`next build && next start`).
