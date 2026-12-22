# Manan 1.0 — implementation status

**Date:** 13 December 2026
**Branch:** `manan/v1` (uncommitted working tree; nothing was pushed or deployed)
**Status of this document:** historical. It records the v1 build against `docs/plans/manan-v1/prd/10-phases.md`, a planning package removed on 19 Dec 2026. Current authority is `docs/plans/manan-v2/`.

**Scope:** R-2 to R-9 of `docs/plans/manan-v1/prd/10-phases.md`, built on the R-1 shell.

This file records what exists, what was run, and what was **not** checked. A
requirement is not called done here just because it compiles.

## Gates, all run against this working tree

| Command | Result |
| --- | --- |
| `npm run typecheck` | 0 errors |
| `npm run lint` | 0 errors, 0 warnings |
| `npm test` | 535 passed / 68 files |
| `npm run test:coverage` | statements 55.38, branches 47.07, functions 48.64, lines 56.52 — above the 54 / 47 / 47 / 55 ratchet |
| `npm run build` | production build passes; postbuild generated 70 precache entries |
| `npx playwright test --project=chromium --project=firefox` | 25 passed, 1 skipped (26 cases) |
| `npx playwright test --project=webkit` (Playwright 1.62.1 container) | 12 passed, 1 skipped (13 cases) |
| `npm run test:e2e:prod` | 4 passed |
| `npm run check:contrast` | all pairings meet target (OK) |
| `npm run check:fonts` | 4 families, 106,772 B / 225,280 B (OK) |

The journey suite has 13 cases per engine: seven journeys, three axe sweeps,
two keyboard/zoom checks and one evidence capture. Across the three engines
that is **37 passed and 2 skipped**. The evidence capture runs only in Chromium
because one screenshot set is the deliverable; the other engines skip that case.

Chromium and Firefox run natively at 1440 × 960 and 390 × 844. WebKit cannot
launch natively on this Omarchy/Arch host (the packaged build needs older
`libicu74`, `libflite1`, `libjxl.so.0.8` and `libxml2.so.2`). It was run with
the official `mcr.microsoft.com/playwright:v1.62.1-noble` image against the
same checkout:

```bash
docker run --rm --ipc=host -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.62.1-noble \
  npx playwright test --project=webkit
```

That is real WebKit, not a Chromium emulation, but it is the Linux WebKit
build inside a container, not Safari on macOS or iOS.

## Accessibility and layout checks

- Axe ran with the WCAG 2.0/2.1/2.2 A and AA tags on 12 routes in light, five
  routes in dark and Today at 390 px, in **Chromium, Firefox and WebKit**:
  **0 serious, 0 critical** violations.
- The keyboard walk ran on 11 routes in all three engines. On every route the
  first Tab reaches “Skip to main content”, Enter moves focus to `main`,
  Control+K opens the search dialog, Escape closes it, and the next eight app
  stops are visible and carry a focus indicator.
- The 200 % zoom check ran on the same 11 routes in all three engines. Browser
  zoom at 200 % halves the CSS viewport, so the viewport is 640 × 450 instead
  of 1280 × 900; media queries respond to that width. No route scrolls
  horizontally and the search control stays usable.

Two real defects were found by these runs and fixed in source:

1. **WebKit could not store image blobs.** WebKit's IndexedDB refuses `Blob`
   values in a private or ephemeral context with “Error preparing Blob/File
   data to be stored in object store”. Playwright's WebKit is ephemeral, and
   Safari private browsing behaves the same way. Blob rows now store an
   `ArrayBuffer` (`data`) and `blobFromRow` rebuilds the Blob for display and
   export. Rows written with the older `blob` field are still read, and
   export/import is unchanged (base64 in the JSON envelope).
2. **WebKit dropped the focus ring on native controls.** It ignores
   `box-shadow` on a native `<select>` and checkbox, and the utility
   `outline-none` removed the fallback. An unlayered `:focus-visible` outline
   now covers selects, checkboxes and radios in every engine.

## Evidence screenshots

Thirteen PNGs live in `docs/evidence/manan-v1/screens/`, captured from this build
by `tests/e2e/evidence.spec.ts` in Chromium at 1440 × 960, plus one dark
screenshot and one 390 × 844 screenshot:

`today-light`, `today-dark`, `today-390`, `courses`, `library`, `note-editor`,
`review`, `practice`, `exams`, `tutor`, `plan`, `insights`, `settings`.

The spec writes to `/tmp/manan-shots/evidence` and the current set was copied
into this folder after the run; the repository copies are the quoted evidence.
The Next.js development pill is hidden in each capture; it is not shipped.

The `note-editor` screenshot was inspected after capture. The 900 × 600
manuscript source is displayed at 720 × 480 (its height capped by `max-h`),
left-aligned (`self-start`) inside the 952 px content column, with no stretching
to full width. The “Image added” toast is visible. That is the intended result
of the `self-start` fix.

## What was built

### R-2 — data core

- `manan` Dexie database, version 1, 26 stores, string UUIDv7 ids,
  `createdAt`/`updatedAt`/`deletedAt`.
- One repository module (`lib/db/manan/repositories.ts`): bulk writes and
  cascades in one transaction; review read+write inside one `rw` transaction;
  import/export; storage estimate and persistence; delete-all. Deleting a
  course also removes image blobs referenced by its notes, not only source
  PDFs.
- Versioned export includes meta (settings, exam dates) and image bytes
  (base64). Import validates the envelope, accepts `meta` by its `key`, and a
  failed replace leaves the database unchanged.
- Database tests cover cascades (including note-image blobs), note revisions,
  chunking, duplicate sources, atomic review, plan blocks, byte-backed and
  legacy blobs, byte equality after export/import, and settings.

### R-3 — courses and syllabus

- 24 course identities, 23 selectable, 30 syllabus versions (21 current,
  7 superseded 2017 English/Mathematics, 2 future), 169 own-words topics.
- First run (`/welcome`): cohort year, searchable KLA-grouped picker, daily goal,
  optional exam staging, resume-safe; nothing is written until Finish.
- Courses list, course detail, topic state, reorder/rename/archive, syllabus
  coverage, keep-or-delete removal.
- Catalogue integrity tests (24 / 23 / 30 / 21-7-2, shared documents,
  Engineering Studies two versions, cohort resolution).

### R-4 — Library and sources

- Block editor (heading, paragraph, list, quote, callout, code, maths, table,
  image, divider), 600 ms autosave, blur save, visible save state, 20 revisions,
  Markdown export, “Make a card”. Images are resized on device to 1600 px,
  stored as bytes, rendered from an object URL, and survive export/re-import.
- Pasted/markdown/PDF/URL sources; pdf.js page parsing on device with progress
  and cancel; URL import with CSRF, disclosure, and specific failures.
- Filter state in the URL; Unicode search; chunk viewer with `?chunk=` anchor.
- Tests for import helpers, search, blocks; PDF/URL clients unit-tested;
  end-to-end note creation and card creation exercised in Playwright.

### R-5 — Review

- FSRS fixed parameters, injected clock; due queue deterministic.
- Resume after reload from `review-session` meta; undo restores exact state and
  removes the log atomically; leech choice (keep/suspend/delete).
- Keyboard: Space/Enter reveal, 1–4 rate, U undo, Esc summary.
- Time studied recorded through one hook (120 s idle, 180 min cap).
- Component tests for happy path and leech prompt; unit tests for queue,
  session, undo.

### R-6 — Practice and exams

- Practice hub with filters, question authoring, generation from a source with
  progress and cancel, sessions with draft autosave.
- AI marking against a rubric with a mandatory estimate label, or self-marking;
  six error kinds, overrides recorded.
- Exams hub: countdown, paper import (PDF/text/structure), structure editor,
  timed attempt that survives reload, one submission, AI or self marking,
  results, section timing, comparison with the previous attempt, error tags.
- Unit tests for marking, generation, paper parsing, timer, results; exam store
  covered by database tests.

### R-7 — Tutor and AI

- Browser-direct provider client for Gemini and OpenAI-compatible endpoints;
  streaming with cancel; one-sentence error mapping.
- Session-only key by default; encrypted remember with a non-extractable device
  key; never exported; never sent to a server.
- Grounded and Socratic threads with citations; no-key path shows the material
  and the question it would ask.
- `lib/ai/manan-ai.browser.test.ts` exercises the transport against a fake
  fetch (seven tests: streaming, cancellation, HTTP and network errors). The
  settings tests cover the key field, privacy copy and the non-AI path. No
  live provider was called.

### R-8 — Plan and Insights

- Exam countdowns, fit arithmetic, week grid with spread, 14-day forecast,
  backlog, proposal with reasons; plan writes never change a due date.
- Today uses the same data: proposal, next-action ranking, blocks, done-today,
  material pane with tabs.
- 13 metrics with windows and denominators; hand-built SVG; honest empty states.
- Tests for forecast, generator, fit, metrics, plan store, insights assembly,
  next-action ranking.

### R-9 — release

- Nine routes plus `/review`, `/welcome`, `/offline`; legacy `/study` and deck
  routes removed.
- Manifest with PNG 192/512 and maskable icons, 180 apple-touch icon, `id`,
  scope, light/dark theme colours, `viewport-fit=cover`; generated service
  worker with 70 precache entries; update banner.
- Theme is correct at first paint, follows the system when no choice is stored,
  and the dark theme is verified in all three engines.
- One editorial illustration in the Today material pane; all motion uses the
  token layer and reduced motion is respected.
- Package is `manan@1.0.0`.

## Dead code removed

A reachability walk from 27 entrypoints found 183 reachable modules and
**0 dead candidates**. Removed in this pass:

- NoNotes data layer: `lib/db/index.ts`, `schema.ts`, `client.ts` and
  `lib/db/repositories/*`.
- Legacy utilities: `lib/data-export.ts`, `lib/data-import.ts`, `lib/search/*`,
  `lib/ingestion/*`, `lib/analytics*`, `lib/study-metrics*`, and the old
  `lib/study/session*`.
- Old AI provider/registry/vault/generation modules and their tests; only
  `lib/ai/manan-ai.ts` and `lib/ai/presets.ts` remain live.
- Legacy `/study` and deck routes, old course dialogs/workspaces and their
  tests, and `components/ui/card.tsx`.

`lib/db/AGENTS.md` and `lib/ai/AGENTS.md` describe the remaining modules.

## Deliberately not verified

These are named so they are not mistaken for proof:

1. **Live provider calls.** AI code is tested against a fake HTTP transport. No
   real Gemini or OpenAI key was used. CORS behaviour of every provider was not
   re-probed in this round.
2. **PDF extraction at scale.** The page reader is unit-tested and wired with a
   worker pool, but no 40-page real PDF benchmark was recorded here.
3. **Paper structure accuracy.** Parsing is heuristic and editable; no
   calibration corpus was run.
4. **Marking calibration (SPEC §18.9).** The 24-question corpus and the ≥80 %
   criterion agreement result do not exist yet. The estimate label and the
   self-mark path are present; the quality bar is not proven.
5. **Real assistive technology and real browser zoom.** Axe, keyboard-only
   navigation and a 640 px reflow check now run in three engines, but no
   NVDA/VoiceOver pass, actual browser UI at 200 % zoom, or forced-colours
   review is recorded.
6. **Install and offline drills.** The worker is generated and the manifest is
   complete; a two-build update drill, cold-offline install on iOS/Android and a
   cache-eviction drill were not run.
7. **Safari and native WebKit.** WebKit passes in the Playwright Linux
   container (ephemeral storage), not on the host or in Safari; macOS/iOS
   behaviour is unproven.
8. **Quota pressure.** Quota estimates are shown; a simulated full-storage
   upload was not performed.
9. **Topic/NESA content review.** Topic trees are own words and pass the
   copyright test (no NESA sentences), but a teacher-level accuracy review has
   not been recorded.
10. **Old NoNotes data.** It is never opened by design. No migration path exists
    and none is claimed.

## Known design decisions in this build

- The `/study` and deck routes were removed; Review is a flow at `/review`.
- Exam dates live in `meta` (`exams`), not a table, because DATA_MODEL has no
  `exams` table; they travel in an export.
- Maths in notes is LaTeX source with a styled preview, not typeset KaTeX; no
  new dependency was added.
- Image bytes are stored as `ArrayBuffer`, not `Blob`, because WebKit's
  IndexedDB rejects Blobs in private/ephemeral contexts. Legacy `blob` rows are
  still readable; export and import are unchanged.
- The remaining NoNotes modules were removed; there is no fallback data layer.
