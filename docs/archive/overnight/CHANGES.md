# Overnight redesign — changed files

Every file touched during this run, with a one-line reason. Pre-existing
modifications from the earlier AI-provider/makeover work are preserved and not
claimed here unless touched again.

## Foundation / shell

| File | Reason |
| --- | --- |
| `app/globals.css` | Added landing atmosphere/scroll utilities, coarse-pointer touch targets, reduced-motion neutralisers. No existing token value changed. |
| `app/layout.tsx` | Added `data-scroll-behavior="smooth"` to satisfy Next 16 guidance. |
| `components/ui/button.tsx` | Replaced `transition-all` with named properties. |
| `components/ui/card.tsx` | Replaced `transition-all` with named properties. |
| `components/layout/sidebar-nav.tsx` | Named transitions; full-contrast label/icon states. |
| `components/layout/mobile-navigation.tsx` | Named transitions; removed low-contrast `/65` mobile labels; full-contrast icons. |
| `components/layout/desktop-sidebar.tsx` | Replaced emerald literal and glow shadow with `bg-success`. |

## Landing

| File | Reason |
| --- | --- |
| `app/page.tsx` | Cursor atmosphere wrapper, magnetic CTA, CSS scroll preview, loop SVG, app-scale headings, visible-without-JS initial states. |
| `components/landing/hero-atmosphere.tsx` | New rAF pointer spotlight + ambient wash; reduced-motion/coarse-pointer disabled. |
| `components/landing/magnetic-link.tsx` | Created then removed: the gzip measurement showed it was not the source of the bundle delta; the CTA now uses a CSS-only hover lift. |
| `app/page.tsx` | Removed gradient shadow literal; uses token shadow. |

## Workspace surfaces

| File | Reason |
| --- | --- |
| `app/(workspace)/dashboard/page.tsx` | Concrete Dashboard heading/copy; app-scale h1; removed eyebrow. |
| `app/(workspace)/courses/page.tsx` | Concrete Courses heading/copy; app-scale h1; removed eyebrow. |
| `app/(workspace)/study/page.tsx` | Concrete Study heading/copy; app-scale h1; removed eyebrow. |
| `app/(workspace)/analytics/_components/analytics-dashboard.tsx` | Concrete Analytics heading/copy; app-scale h1; semantic warning/success chart colours; named transitions. |
| `app/(workspace)/feynman/_components/feynman-evaluation.tsx` | Concrete Explain heading/copy; app-scale h1; semantic warning/success colours; named transitions. |
| `app/(workspace)/courses/_components/course-workspace.tsx` | App-scale object h1; removed eyebrow. |
| `app/(workspace)/courses/_components/deck-workspace.tsx` | App-scale object h1; removed eyebrow. |
| `app/(workspace)/courses/_components/create-course-dialog.tsx` | Semantic success tokens. |
| `app/(workspace)/courses/_components/generate-from-source-dialog.tsx` | Semantic warning tokens. |
| `app/(workspace)/settings/_components/settings-page.tsx` | Two-column settings layout, app h1, concrete side-rail copy, corrected encrypted-key/privacy copy, warning tokens. |
| `app/(workspace)/settings/_components/ai-provider-section.tsx` | Stable first paint, concise provider copy, semantic success/warning tokens, key reveal controls moved outside the input after hit-test regression. |
| `app/(workspace)/settings/_components/ai-provider-section.test.tsx` | Updated stable-first-paint assertion. |
| `app/(workspace)/study/_components/study-session.tsx` | Named transition; semantic colours audited. |

## States / 404

| File | Reason |
| --- | --- |
| `app/not-found.tsx` | New designed global 404 with one action. |
| `app/(workspace)/error.tsx` | Audited; no change needed. |
| `app/offline/page.tsx` | Audited; no change needed. |

## Tests

| File | Reason |
| --- | --- |
| `tests/e2e/settings.spec.ts` | Match app-scale Settings heading; heading-role Privacy assertion. |
| `tests/e2e/hydration.spec.ts` | Stable default form assertion; no hidden local-storage key claim. |
| `tests/e2e/pwa-import-export.spec.ts` | Match app-scale Settings h1. |
| `tests/e2e/deck-detail.spec.ts` | Removed obsolete “Deck workspace” eyebrow assertion. |
| `tests/e2e/feynman.spec.ts` | Match concrete “Explain” h1. |
| `lib/ai/generation.ts` | AI-01 total card budget across batches; 12-call guard; abort between map calls. |
| `lib/ai/generation.test.ts` | Budget allocation, no-full-total-per-batch, abort regression tests. |
| `app/(workspace)/courses/_components/generate-from-source-dialog.tsx` | Pass AbortSignal, Stop control, close-to-abort, “up to” copy. |
| `docs/archive/generational-makeover/TRACEABILITY-MATRIX.md` | Corrected stale P0/P1 evidence rows; AI-01 verified, AI-02 partial. |

## Evidence / scripts / docs

| File | Reason |
| --- | --- |
| `scripts/archive/overnight/capture.mjs` | New deterministic 96-shot before/after harness with seeded local data. |
| `scripts/archive/overnight/perf.mjs` | New bundle + navigation/long-task LCP/INP harness. |
| `scripts/archive/overnight/lcp.mjs` | New 3-run desktop/mobile lab LCP method. |
| `docs/archive/overnight/before/**` | 96 baseline screenshots + manifest + perf JSON. |
| `docs/archive/overnight/after/**` | 96 final screenshots + manifest + perf JSON + contact sheets. |
| `docs/archive/generational-makeover/ADR-REGISTER.md` | ADR-19 accent/light decision; ADR-20 landing motion. |
| `docs/archive/generational-makeover/UI-REVIEW-AI-PROVIDER.md` | Settings UI review evidence and Better Design quota limitation. |
| `docs/archive/generational-makeover/M1-EVIDENCE.md` | Post-M1 provider/UI evidence updated. |
| `docs/archive/generational-makeover/EXECUTION-STATE.md` | Resume point updated. |
| `public/sw.js` | Regenerated by `postbuild`; cache policy unchanged, build ID changed. |
| `docs/archive/overnight/CHANGES.md` | This file. |
| `docs/archive/overnight/REPORT.md` | Final honest report. |

## Not touched (safety contract)

`lib/db/schema.ts`, `lib/ai/vault.ts`, `lib/security/**`, service-worker cache
policy, `tests/fixtures/**`, lockfiles, dependency lists, git history/branch.
No commit, reset, clean, stash, restore, checkout or bulk stage was run.

## Closure additions (2026-10-29)

| File | Reason |
| --- | --- |
| `app/(workspace)/layout.tsx` | Added global `MotionConfig reducedMotion="user"`. |
| `app/page.tsx` | Added MotionConfig; CSS-only CTA hover replaced the removed magnetic module. |
| `app/globals.css` | Promoted micro type/tracking tokens; removed duplicate coarse-pointer block; reduced-motion scroll-preview override. |
| `lib/ai/generation.ts` | AI-01 total card budget, 12-batch guard, abort between map calls. |
| `lib/ai/generation.test.ts` | Budget/abort regression tests; updated batch expectations. |
| `app/(workspace)/courses/_components/generate-from-source-dialog.tsx` | Stop/close abort, budget wording. |
| `scripts/archive/overnight/lcp.mjs` | Reproducible 3-run desktop/mobile LCP lab method. |
| `scripts/archive/overnight/perf.mjs` | Fixed LCP extraction from the buffered entry. |
| `docs/archive/generational-makeover/TRACEABILITY-MATRIX.md` | Corrected stale evidence rows and AI/A11Y status. |
| `docs/archive/generational-makeover/IMPLEMENTATION-PLAN.md` | Current phase statuses. |
