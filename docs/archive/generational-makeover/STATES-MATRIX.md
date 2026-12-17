# NoNotes — States Matrix

**Status:** Draft for implementation and E2E consumption · **Date:** 2026-10-22 · **Baseline:** `cff4cc4`
**Specification:** [PRD-V3.md](PRD-V3.md) §20 ([UX-10], [UX-14]) · **Evidence:** source at the baseline; E2E file inventory in `tests/e2e/`

Purpose: one contract per surface and state, so empty/loading/error/offline/partial behaviour is designed rather than discovered. Copy below is **intent**, not final strings. `current` behaviour is source-verified; `required` is the PRD target and may not exist yet.

**Cell format:** `behaviour → next action · requirements · evidence`
**Evidence legend:** `E:` = an existing test/component file (file presence verified; it may not assert this state yet). `+` = evidence that must be added. `SS` = 390/1440 screenshots plus reduced-motion check. No row is "done" because a spec file exists.

Cross-cutting rules: one primary action per state; never replace the whole shell for an inline failure; state the local-data truth ("your data stays on this device") in error copy; async status uses `role="status"`/`role="alert"`; no layout shift between loading and ready; no colour-only meaning; every failure names a next step ([UX-10], [UX-12], [A11Y-07]).

---

## 1. Surface × state matrix

| Surface | State | Expected user-visible behaviour and copy intent → next action | Req | Evidence |
| --- | --- | --- | --- | --- |
| Landing | Default | Marketing page with one primary "Open app"; secondary "Start with one course"; no data dependency. | [PERF-03], [SEO-01], [DS-03] | E: `smoke.spec.ts`, `navigation.spec.ts`; SS |
| Landing | Empty | **N/A** — no user data on this surface. | — | — |
| Landing | Loading | **N/A** — server-first marketing content (may be dynamically rendered for the CSP nonce); target is first paint, not a skeleton. Current client component ships motion; treat slow JS as a defect, not a state. | [PERF-03] | + RSC/client map, bundle diff |
| Landing | Error | **N/A** for data. A render failure falls to the global boundary: "NoNotes could not start. Reload the page to try again." | [UX-10] | E: `app/global-error.tsx`; + fault injection |
| Landing | Offline/partial | Cached `/` should render from the shell; if uncached, show `/offline`, never a browser error. Current precaches `/` but 0/22 scripts, so offline landing is not yet trustworthy. | [PWA-01], [PWA-02], [PWA-03] | + cold offline with cache cleared |
| Landing | Success | **N/A** — no mutation or saved state. | — | — |
| Dashboard | Default | Due count is the dominant number; one primary action starts the due review; courses/time are supporting, not vanity. | [UX-02] | E: `dashboard.spec.ts`; SS |
| Dashboard | Empty / no data | Zero courses or cards: "Your review queue is clear" plus a create-course action. First run should route into the course→source→generate loop, not a dead end. | [UX-01], [UX-02] | + first-run fixture, 390/1440 |
| Dashboard | Loading | Three stat skeletons in the final layout, `aria-busy`, no shift when numbers arrive. | [UX-02], [PERF-01], [A11Y-07] | E: `dashboard.spec.ts`; + CLS measurement |
| Dashboard | Error | Keep the page and shell; show an inline alert with **Retry**. Current error replaces the stats and offers no retry — a state-contract gap. | [UX-10], [UX-12] | E: `dashboard-stats.tsx`; + failure injection |
| Dashboard | Offline / partial | All reads are local, so the dashboard should render normally offline; if the shell is uncached, `/offline`. No false "you are offline" error. | [PWA-02], [PWA-08] | + CDP offline run |
| Dashboard | Success | Returning from a session shows the new due count and study time; a second tab updates without reload (P2). | [UX-02], [DATA-12] | + review-then-return spec |
| Courses | Default | Course list with count, one "Create course" action, edit/delete per row, updated date. | [UX-03] | E: `courses.spec.ts`; SS |
| Courses | Empty / no data | "No courses yet"; explain that a course gives each subject a home; primary "Create your first course". | [UX-01], [UX-03] | E: `courses.spec.ts`; + 390 screenshot |
| Courses | Loading | Three card skeletons matching the final grid; no empty-state flash before data resolves. | [UX-10] | E: `course-list.tsx`; + skeleton assertion |
| Courses | Error | "Couldn't load your courses" + a retry action; a failed delete keeps the list and shows an inline alert. | [UX-10], [UX-12] | E: `courses.spec.ts`; + delete-failure fixture |
| Courses | Offline / partial | Local list and CRUD work offline; uncached shell shows `/offline`. No network wording. | [PWA-02], [PWA-08] | + offline create/delete |
| Courses | Success | New course appears without reload; count updates; delete asks for confirmation and reports failure instead of silently removing. | [UX-03], [UX-13] | E: `courses.spec.ts`; + confirmation assertion |
| Course workspace | Default | Breadcrumbs, course title, and three explicit sections: topics, sources, decks, each with count and its own add action. | [UX-03] | E: `course-workspace.spec.ts`; SS |
| Course workspace | Empty / no data | Section-level empties ("No topics yet", "No sources yet", "No decks yet"), each with one relevant CTA; never a single global blank page. | [UX-03], [UX-01] | + section-empty fixture |
| Course workspace | Loading | Header and section skeletons sized to the final layout; sections resolve independently where possible. | [UX-10] | E: `course-workspace.tsx`; + screenshot |
| Course workspace | Error | Page-level "Couldn't load this course" + Try again; a section failure should not blank the other sections. | [UX-10], [UX-12] | + per-section failure injection |
| Course workspace | Offline / partial | Local reads/writes work. Text and Markdown ingestion work offline; URL ingestion and PDF extraction are unavailable offline (the pdf.js worker is lazy and not precached), stated at the action. | [PWA-08], [ING-02] | + offline ingestion check |
| Course workspace | Success | Source appears with its type and chunk state; topic/deck appears in place; deletes cascade with confirmation and a visible failure path. | [UX-03], [UX-04], [DATA-05] | E: `course-workspace.spec.ts`; + cascade assertion |
| Deck workspace | Default | Breadcrumbs, deck title, card count, "Generate" and "Add card" as distinct actions, card list. | [UX-03], [UX-04] | E: `deck-detail.spec.ts`; SS |
| Deck workspace | Empty / no data | "No cards yet" with "Create your first card"; generation offered only when a source exists. | [UX-04] | E: `deck-detail.spec.ts`; + empty fixture |
| Deck workspace | Loading | Header and card skeletons; no flash of "Deck not found" while the lookup runs. | [UX-10] | E: `deck-workspace.tsx`; + state assertion |
| Deck workspace | Error | "Couldn't load this deck" + Try again; delete failure keeps the card and shows an alert. | [UX-10], [UX-12] | + failure injection |
| Deck workspace | Offline / partial | Cards and manual edits work; generation is unavailable offline and says so instead of failing at the provider. | [PWA-08], [AI-02] | + offline generation guard |
| Deck workspace | Success | Accepted cards persist once and appear without reload; a partially failed generation keeps the successful cards and labels the gap. | [UX-04], [AI-01], [AI-02] | E: `generation.spec.ts`; + partial-batch fixture |
| Generation dialog | Default | Choose a source, set a total card count, see estimated calls/cards before starting; Generate is the single primary action. | [AI-01], [UX-04] | E: `generate-from-source-dialog.test.tsx`; SS |
| Generation dialog | Empty / no data | No sources: "No sources available. Add source material to this course first." Generate disabled, with a path to add a source. | [UX-04], [UX-12] | + no-source fixture |
| Generation dialog | Loading | Per-batch progress ("Batch 2 of 4"), elapsed/slow hint, a working **Cancel**; duplicate submits blocked. Current: spinner only, no progress or cancel. | [AI-02], [UX-04], [PERF-08] | + held-open mock, close/cancel assertion |
| Generation dialog | Error | Separate no-provider (link to Settings), auth, rate-limit, network and all-batches-failed messages; keep the chosen source so Retry is one action. | [AI-03], [AI-04], [AI-06], [UX-12] | E: `generation.spec.ts`; + each error class |
| Generation dialog | Offline / partial | Generation disabled with "Generating needs a connection"; do not promise queuing. If some batches fail, warn that part of the source was skipped and show only real cards. | [PWA-08], [AI-01], [UX-04] | + offline and partial-batch fixtures |
| Generation dialog | Success | Review list with accept/edit/reject, "N of M selected", one "Accept N cards"; persist is atomic and errors leave the review intact. | [UX-04], [AI-02] | E: `generate-from-source-dialog.test.tsx` |
| Source ingestion | Default | Format (text/Markdown/PDF/URL), title, content or file/URL, one "Add source"; source becomes chunked for generation. | [UX-04], [ING-02] | E: `create-source-dialog.test.tsx`, `ingestion.spec.ts` |
| Source ingestion | Empty / no data | Missing title, content, file or URL disables submit and states what is missing; image-only/encrypted PDFs are named as unsupported up front. | [ING-01], [UX-12] | + validation fixture |
| Source ingestion | Loading | PDF page progress ("page 3 of 12") then "Chunking content…"; `role="status"`, submit disabled, Cancel available for >1 s work. | [ING-02], [A11Y-07] | E: `ingestion.spec.ts`; + cancel assertion |
| Source ingestion | Error | Specific failure taxonomy: encrypted, image-only, zero pages, worker crash, invalid/unsupported URL, private URL, timeout, 413/415/429, quota — each with a next action and no raw route/worker text. | [ING-01], [SEC-02], [DATA-05], [UX-12] | E: `create-source-dialog.test.tsx`; + fixture per class |
| Source ingestion | Offline / partial | Text and Markdown work locally; PDF extraction (lazy worker) and URL fetch are unavailable offline with a clear reason. Partial extraction is never persisted and retry is safe. | [PWA-08], [ING-02], [ING-03] | + offline URL and partial-PDF fixtures |
| Source ingestion | Success | Source appears with type, title and usable chunks; generation is enabled; no duplicate raw/processed/chunk copy beyond the budget. | [UX-04], [ING-03], [DATA-05] | E: `ingestion.spec.ts`; + storage assertion |
| Study picker | Default | Decks sorted due-first with "N due" or "All caught up" and card count; one action opens a session. | [UX-05] | E: `study.spec.ts`; SS |
| Study picker | Empty / no data | "No decks to study"; "Create a deck and add cards…"; primary "Go to courses". | [UX-01], [UX-03], [UX-05] | E: `study.spec.ts`; + empty fixture |
| Study picker | Loading | Three deck skeletons in the final grid; no empty-state flash. | [UX-10] | E: `study-picker.tsx`; + assertion |
| Study picker | Error | "Couldn't load your decks" + Try again. | [UX-10], [UX-12] | + failure injection |
| Study picker | Offline / partial | Works from IndexedDB offline; uncached shell shows `/offline`. A deck whose course is gone shows a deliberate label, not "Unknown course". | [PWA-02], [PWA-08], [UX-10] | + orphan-course fixture |
| Study picker | Success | Due counts reflect the just-finished session; cross-tab refresh arrives without reload (P2). | [UX-05], [DATA-12] | + session-return spec |
| Study session | Default | Question first, one "Show answer", progress and cards-left; Space reveals, 1–4 rate, buttons remain available. | [UX-05], [A11Y-06] | E: `study.spec.ts`, `study-session.test.tsx`; SS |
| Study session | Empty / no data | No cards: "No cards yet" + back to deck. Nothing due: "Nothing due right now" with the next due time and back to deck. | [UX-05] | E: `study.spec.ts`; + both fixtures |
| Study session | Loading | Card-shaped skeleton, no layout shift when the first card paints; session starts from local data. | [UX-05], [PERF-01] | + CLS screenshot |
| Study session | Error | Load failure: "Couldn't load this session" + Try again. Rating write failure: keep the card, "Could not save your rating", allow retry. | [UX-05], [UX-12], [DATA-06] | E: `study-session.test.tsx`; + write-failure test |
| Study session | Offline / partial | Full reveal→rate→next loop works offline; writes are local. Double/stale ratings are ignored; "Again" requeues; progress never goes backwards. | [PWA-08], [UX-05], [DATA-06] | E: `study-session.test.tsx`; + offline and double-rate |
| Study session | Success | "Session complete" with the reviewed count; "Study again" refetches the current due set rather than replaying stale cards. | [UX-05] | E: `study.spec.ts`; + restart assertion |
| Explain / Feynman | Default | Course and optional source, concept, explanation with word count, one "Evaluate"; history below. | [UX-06] | E: `feynman.spec.ts`; SS |
| Explain / Feynman | Empty / no data | No courses: "No courses yet" + Go to courses. No source: submit explains "Add a source with content first". No provider: alert linking to Settings. | [UX-06], [UX-12], [AI-08] | E: `feynman.spec.ts`; + no-source/no-key fixtures |
| Explain / Feynman | Loading | "Evaluating…", submit disabled, draft preserved, bounded by the 20 s budget with Cancel. | [UX-06], [AI-06] | + held-open mock |
| Explain / Feynman | Error | Validation, auth, rate-limit, network and no-grounding errors as user-safe copy with Retry; never raw model text. | [UX-06], [AI-04], [AI-06] | + each error class |
| Explain / Feynman | Offline / partial | Unavailable offline with "Explain needs a connection"; the draft stays. A truncated source or missing grounding is disclosed before the feedback is trusted. | [PWA-08], [AI-05], [UX-06] | + offline and truncation fixtures |
| Explain / Feynman | Success | Scores, summary, misconceptions, missing concepts, corrections, improvement and follow-up; history newest-first; no wall of text. | [UX-06] | E: `feynman.spec.ts`; SS |
| Analytics | Default | Overview metrics, rating distribution, study summary, and "Needs attention" only when real signals exist. | [UX-07], [DATA-07] | E: `analytics.spec.ts`; SS |
| Analytics | Empty / no data | Zero reviews: "No reviews yet — start a study session to see your progress." Do not present zeroed charts as insight. | [UX-07] | E: `analytics.spec.ts`; + empty fixture |
| Analytics | Loading | Metric and chart skeletons; bounded reads do not block the shell. | [UX-07], [PERF-07], [UX-10] | + 100k fixture timing |
| Analytics | Error | "Couldn't load analytics" + Try again; keep the shell. | [UX-10], [UX-12] | + failure injection |
| Analytics | Offline / partial | Local aggregates work offline. Insufficient history says so rather than showing misleading percentages; charts have text/table equivalents. | [PWA-08], [UX-07], [A11Y-07] | + axe and low-history fixture |
| Analytics | Success | Numbers match the review-log baseline within the stated window; no fabricated or field-data claims. | [UX-07], [TEST-08], [PERF-10] | E: `analytics.scale.test.ts`; + baseline comparison |
| Settings | Default | Provider setup, export, import, storage, danger zone and privacy, each in its own section with one action. | [UX-08] | E: `settings.spec.ts`; SS |
| Settings | Empty / no data | No keys: "No Gemini keys yet" with the provider link. No data: export explains what an empty export contains; storage shows zero counts. | [UX-08], [AI-08] | + empty fixture |
| Settings | Loading | Storage counts show a placeholder rather than popping in; no hydration mismatch with a stored key. Current: React #418. | [UX-08], [A11Y-07] | E: `settings.spec.ts`; + console assertion |
| Settings | Error | Export/import/reset/quota failures are actionable; invalid file lists errors and disables Confirm; reset needs a second confirmation. | [UX-08], [UX-12], [UX-13], [DATA-05] | E: `pwa-import-export.spec.ts`; + quota and invalid file |
| Settings | Offline / partial | Keys, export, import and storage work offline; "Test connection" explains the network failure without a false success. A CSP-blocked provider gets a specific remediation message. | [PWA-08], [SEC-11] | + blocked-origin and offline test |
| Settings | Success | "Saved" feedback for config; import reports new/skipped/conflicting counts; export downloads a versioned file; reset reloads. | [UX-08], [DATA-03], [DATA-04] | E: `settings.spec.ts`; + import summary assertion |
| Search palette | Default | `⌘K`/trigger opens a search dialog; grouped results by type with parent context; keyboard-first. | [UX-09] | E: `search.spec.ts`; SS |
| Search palette | Empty / no data | Empty query shows a hint, not "No results". A real miss says "No results for …" with a next step (create or broaden). | [UX-09] | E: `search.spec.ts`; + no-data fixture |
| Search palette | Loading | Inline spinner, previous results cleared or visibly stale, no focus jump; debounce does not delay typing. | [UX-09], [A11Y-07] | + slow-index test |
| Search palette | Error | Index build/query failure shows "Search unavailable" + Retry, not a silent empty list. Current has no catch path. | [UX-09], [UX-12], [DATA-08] | + forced index failure |
| Search palette | Offline / partial | Local index works offline; freshness reflects recent edits; no duplicate or stale entries after a rebuild. | [PWA-08], [DATA-08], [DATA-09] | + offline and freshness tests |
| Search palette | Success | Arrow keys move, Enter navigates, Esc closes, focus returns to the trigger, body scroll locks, selection is announced. | [UX-09], [A11Y-04] | E: `search.spec.ts`; + scroll-lock and focus assertions |
| Shell / nav | Default | Sidebar + mobile nav with active state, route title, skip link, search trigger; one landmark structure. | [A11Y-08], [UX-11] | E: `navigation.spec.ts`, `responsive.spec.ts`; SS |
| Shell / nav | Empty | **N/A** — navigation always has items. | — | — |
| Shell / nav | Loading | Route change shows a route-level loading boundary or a deliberate client fallback; navigation is not gated on animation and does not remount the shell. | [UX-14], [PERF-05], [MOT-04] | + mount counter, nav timing |
| Shell / nav | Error | Workspace boundary: "Something went wrong… your study data is stored locally and is safe" + Try again; global boundary for a root failure. | [UX-10], [UX-12] | E: `error.tsx`, `global-error.tsx`; + fault injection |
| Shell / nav | Offline / partial | Cached shell renders; an offline indicator is honest about lost capability. A waiting update shows "Update available — reload" and keeps the old tab alive. Current: no indicator or update UI. | [PWA-04], [PWA-08] | + two-build update and offline banner |
| Shell / nav | Success | Back/forward preserves scroll and focus; no remount flash; skip link and landmarks work at 390 and 1440. | [PERF-05], [A11Y-08], [UX-11] | + back/forward trace |
| Offline capability | Default (online) | Capability matrix is published and reflected in the UI: study, search, analytics, settings and export work offline; AI, URL/PDF ingestion and generation do not. Install is offered. | [PWA-06], [PWA-08] | + capability test |
| Offline capability | Empty (no cache) | First visit or evicted cache: do not promise offline; state "Available offline after the first load" and show storage state. | [PWA-02], [PWA-09], [DATA-05] | + eviction fixture |
| Offline capability | Loading (installing/updating) | "Preparing offline…" or update progress; never a silent wait; do not activate a new worker under an active session without consent. | [PWA-04], [PWA-09] | + install/update trace |
| Offline capability | Error (uncached route) | `/offline` explains the route is not cached, offers Home/Retry and says local data is intact. Never `ERR_FAILED` or a blank screen. | [PWA-02], [UX-14], [UX-12] | + offline deep-link test |
| Offline capability | Offline / partial | Cold launch from cache, IndexedDB data visible, cached routes and search work; AI/URL/PDF actions explain they need a connection; stale data is labelled. | [PWA-02], [PWA-08], [PWA-09] | + CDP cache clear + offline |
| Offline capability | Success | Clean install caches 100% of required scripts/fonts/worker and `/offline`; cold offline navigations succeed; no RSC/API cache entries; update applies on action. | [PWA-01], [PWA-02], [PWA-05], [TEST-03] | + build-manifest assertion |

---

## 2. Missing boundaries and required states ([UX-10], [UX-14])

| Surface / route | Today | Required behaviour | Req | Evidence to add |
| --- | --- | --- | --- | --- |
| Every workspace route | No `loading.tsx` anywhere; client components own their own `status="loading"` skeletons. Navigation can show no transition while a route resolves. | Add route-level `loading.tsx` where it improves perceived speed, or document the client fallback per route and test it. Never a blank frame. | [UX-14], [UX-10] | Route-by-route decision table + screenshots |
| `/courses/[courseId]`, `/study/[deckId]` | No `not-found.tsx`; inline "Course/Deck not found" client states exist (verified). | Keep the client state only with a documented reason and a test; otherwise add `not-found.tsx` with Back to courses/study. | [UX-14] | `not-found` tests for both routes |
| `/offline` | Route does not exist; uncached deep links fall through to the browser. | Add `/offline` with explanation, Home/Retry, and the local-data statement; precache it. | [PWA-02], [UX-10] | Cold offline deep-link spec |
| Dashboard error | Replaces all stats with an alert; no retry. | Inline alert + Retry, stats preserved or clearly marked unavailable. | [UX-10], [UX-12] | Failure-injection spec |
| Search palette | No error branch for index failure; failure reads as "no results". | Visible "Search unavailable" + Retry. | [UX-09], [UX-12] | Forced-failure spec |
| Generation + ingestion | No Cancel on generation; no Cancel on PDF/URL extraction. | Cancellable >1 s operations with aborted work, no orphan records. | [AI-02], [ING-02] | Held-open mock tests |
| Settings | Hydration mismatch (#418) with a stored key; storage counts appear late. | Stable first paint; skeleton/placeholder for late data; console clean. | [UX-08], [A11Y-07] | Reload-with-key spec |
| Shell / offline | No online/offline indicator; no update banner; failed SW registration is silent. | Honest capability indicator and "Update available — reload"; registration failure does not claim offline support. | [PWA-04], [PWA-08] | Two-build and offline-banner specs |
| All surfaces | Partial data is often all-or-nothing (one failed read blanks a section). | Section-level degradation with a labelled partial state; never fabricate or silently drop data. | [UX-10], [UX-12] | Per-surface failure fixtures |

**Consumption rule:** [UX-10] is satisfied only when this matrix is consumed by E2E. Each `+` cell needs a deterministic fixture (seeded IndexedDB, mocked provider/route, CDP offline) and a screenshot at 390 and 1440, including reduced motion. Copy intent may change; the state contract may not be removed without updating this file and the traceability matrix.

[UX-01]: PRD-V3.md#20-ux-and-product-requirements
[UX-02]: PRD-V3.md#20-ux-and-product-requirements
[UX-03]: PRD-V3.md#20-ux-and-product-requirements
[UX-04]: PRD-V3.md#20-ux-and-product-requirements
[UX-05]: PRD-V3.md#20-ux-and-product-requirements
[UX-06]: PRD-V3.md#20-ux-and-product-requirements
[UX-07]: PRD-V3.md#20-ux-and-product-requirements
[UX-08]: PRD-V3.md#20-ux-and-product-requirements
[UX-09]: PRD-V3.md#20-ux-and-product-requirements
[UX-10]: PRD-V3.md#20-ux-and-product-requirements
[UX-11]: PRD-V3.md#20-ux-and-product-requirements
[UX-12]: PRD-V3.md#20-ux-and-product-requirements
[UX-13]: PRD-V3.md#20-ux-and-product-requirements
[UX-14]: PRD-V3.md#20-ux-and-product-requirements
[AI-01]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-02]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-03]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-04]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-05]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-06]: PRD-V3.md#10-ai-architecture-and-evaluation
[AI-08]: PRD-V3.md#10-ai-architecture-and-evaluation
[ING-01]: PRD-V3.md#91-w3b--ingestion-pdf-text-url
[ING-02]: PRD-V3.md#91-w3b--ingestion-pdf-text-url
[ING-03]: PRD-V3.md#91-w3b--ingestion-pdf-text-url
[DATA-03]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-04]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-05]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-06]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-07]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-08]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-09]: PRD-V3.md#9-data-persistence-and-recovery
[DATA-12]: PRD-V3.md#9-data-persistence-and-recovery
[PWA-01]: PRD-V3.md#11-pwa-and-offline
[PWA-02]: PRD-V3.md#11-pwa-and-offline
[PWA-03]: PRD-V3.md#11-pwa-and-offline
[PWA-04]: PRD-V3.md#11-pwa-and-offline
[PWA-05]: PRD-V3.md#11-pwa-and-offline
[PWA-06]: PRD-V3.md#11-pwa-and-offline
[PWA-08]: PRD-V3.md#11-pwa-and-offline
[PWA-09]: PRD-V3.md#11-pwa-and-offline
[PERF-01]: PRD-V3.md#15-performance-and-resource-budgets
[PERF-03]: PRD-V3.md#15-performance-and-resource-budgets
[PERF-05]: PRD-V3.md#15-performance-and-resource-budgets
[PERF-07]: PRD-V3.md#15-performance-and-resource-budgets
[PERF-08]: PRD-V3.md#15-performance-and-resource-budgets
[PERF-10]: PRD-V3.md#15-performance-and-resource-budgets
[A11Y-04]: PRD-V3.md#13-accessibility
[A11Y-06]: PRD-V3.md#13-accessibility
[A11Y-07]: PRD-V3.md#13-accessibility
[A11Y-08]: PRD-V3.md#13-accessibility
[MOT-04]: PRD-V3.md#14-motion-and-interaction
[DS-03]: PRD-V3.md#12-design-system-and-ui
[SEO-01]: PRD-V3.md#19-content-seo-and-internationalisation
[TEST-03]: PRD-V3.md#16-testing-and-qa
[TEST-08]: PRD-V3.md#16-testing-and-qa
[SEC-02]: PRD-V3.md#w1--security
[SEC-11]: PRD-V3.md#w1--security
