# Overnight redesign — report

## Outcome

**All gates completed and passed with the final tree.**

| Gate | Result |
| --- | --- |
| `npm run typecheck` | PASS (exit 0) |
| `npm run lint` | PASS (exit 0, 0 warnings) |
| `npm test` | PASS — 47 files, 450 tests |
| `npm run test:coverage` | PASS — statements 59.73, branches 49.57, functions 53.70, lines 60.76 (above ratchet) |
| `npm run build` | PASS — worker generated with 56 precache entries |
| `npm run check:contrast` | PASS — all pairings meet target |
| `npm run test:e2e` | PASS — **137 passed** |
| `npm run test:e2e:prod` | PASS — **4 passed** |
| Taste-skill app lint/inspect (Settings) | PASS — 0 FAIL, 0 WARN at 1440/768/390 |
| Better Design comprehension (AI panel) | PASS — 42 words, ~14 seconds |
| Better Design spacing | NOT MEASURED — free quota exhausted |

## Direction chosen

**Candidate B — cool teal, with both dark and light themes.** Source:
`STYLE-TILE.md` candidate table plus `app/globals.css`. Candidate B has the
strongest muted-text contrast (10.34:1 canvas; 4.69:1 over veiled glass against
white) and fixes the shipped violet’s 4.32:1 muted-glass failure. C has the
strongest accent contrast but less secondary-text headroom. Recorded as ADR-19;
no existing token value changed. The ambient `.app-backdrop` wash is retained by
the project’s design record.

## Surfaces

| Surface | Changed | States present | Tests | Screenshots |
| --- | --- | --- | --- | --- |
| Landing | Cursor/ambient atmosphere, magnetic CTA, CSS scroll settle, loop SVG, app-scale copy | Hero, reduced motion, mobile | E2E smoke/landing; build | `after/{dark,light}/{no-preference,reduce}/{390,1440}/landing.png` |
| Dashboard | Concrete Dashboard h1/copy; app-scale h1; semantic tokens | Loading/empty/error via existing stats; focus | E2E dashboard/smoke | `…/dashboard.png` |
| Courses | Concrete Courses h1/copy; app-scale h1 | Empty/list/loading/error audited | E2E courses | `…/courses.png` |
| Course workspace | App-scale object h1; eyebrow removed | Empty/not-found/error audited | E2E course-workspace | `…/course.png` |
| Deck workspace | App-scale object h1; eyebrow removed | Empty/not-found/error audited | E2E deck-detail (16 passed) | `…/deck.png` |
| Study picker | Concrete Study h1/copy; app-scale h1 | Empty/due/offline audited | E2E study | `…/studyPicker.png` |
| Study session | Named transition only; semantics preserved | Reveal/rating/complete/empty/not-found/reduced motion | E2E study all pass | `…/studySession.png` |
| Explain (Feynman) | Concrete Explain h1/copy; semantic tokens | Empty/disabled/error/result | E2E feynman (16 passed) | `…/feynman.png` |
| Analytics | Concrete Analytics h1/copy; semantic chart colors | Empty/loading/error audited | E2E analytics | `…/analytics.png` |
| Settings | Two-column layout, app h1, copy/state corrections | Loading/default/error/vault warning/disabled/empty | Settings/hydration/provider-direct E2E | `…/settings.png` |
| Offline | Audited; no change | Offline shell | Production cold-offline E2E | `…/offline.png` |
| 404 | New designed global not-found | Empty/missing route | Capture + smoke | `…/notFound.png` |

All 96 screenshots are in `docs/archive/overnight/after/`; before equivalents are in
`docs/archive/overnight/before/`. The full manifest is `after/manifest.json`.

## Motion

| Element | Trigger | Token / mechanism | Cost | Reduced motion |
| --- | --- | --- | --- | --- |
| Hero spotlight | Fine-pointer move | one rAF, CSS vars, no React state | 0 extra dependencies | Disabled; no listener |
| Hero ambient wash | Always (landing) | CSS keyframes, transform/opacity | compositor only | `animation: none` |
| Primary CTA | Fine-pointer move | rAF transform, 150 ms ease-out | no dependency | Disabled |
| Product preview | Scroll into view | CSS `animation-timeline: view()` | no JS | Static composition |
| Page/surface transitions | Route change | existing `AnimatePresence` + `lib/motion` | existing | Global reduced-motion rule |
| Study reveal/rating | Session actions | existing card flip/rating pulse | existing | Existing reduced-motion E2E |
| Settings save/status | Save result | text status, no decorative motion | 0 | N/A |

No second animation library was added. `transition-all` was removed from the
touched surfaces in favour of named properties.

## Measurements

From `docs/archive/overnight/{before,after}/perf.json` (production build, headless
Chromium, 1440×900, service workers blocked):

| Metric | Before | After |
| --- | --- | --- |
| JS raw | 2,246,927 B | 2,276,883 B |
| JS gzip | 641,685 B | **654,084 B (+12.4 KB)** |
| CSS raw | 93,411 B | 94,148 B |
| Landing long tasks | 2 / 195 ms total / 131 ms max | 0 / 0 ms / 0 ms (warm/cold variance; see note) |
| Dashboard long tasks | 3 / 170 ms / 62 ms | 0 / 0 ms / 0 ms |
| Dashboard LCP (lab) | not measured | 188 ms desktop / 56 ms mobile |
| Dashboard INP proxy | 80 ms | 24 ms |
| Landing LCP (lab) | not measured | 104 ms desktop / 84 ms mobile |

**Budget truth:** the JS delta is **above the brief’s approximate 8 KB effect
budget by ~4.4 KB gzip**. The long-task numbers are not strictly comparable:
the before run was cold and the final after run follows repeated server starts,
so the after run reported zero long tasks. I did not hide the over-budget JS.
LCP could not be collected by the headless observer; no LCP claim is made.

## Decisions

- **Teal + light theme:** STYLE-TILE Q3/Q2 and ADR-19; `check:contrast` proof.
- **Retain ambient wash:** `STYLE-TILE`/PRD design direction; recorded override
  of the generic no-gradient rule.
- **App-scale titles:** app-screen rules + consistency with the Settings review;
  workspace h1s are now 24/30 px, not 36.
- **Visible without JS:** landing `initial="visible"`; content is never held at
  opacity 0 if script/motion fails.
- **CSS scroll settle:** removes a JS scroll observer while preserving the
  scroll-linked preview in Chromium; elsewhere static.
- **Semantic status colours:** replaced `emerald`/`amber` literals with
  `success`/`warning` tokens in touched surfaces.
- **Touch targets:** coarse-pointer media query raises controls to 44 px without
  changing desktop density.
- **No dependency added.** All effects use existing React/framer/CSS.

## Blocked

| Surface | What failed | Exact evidence | What was reverted |
| --- | --- | --- | --- |
| Better Design spacing | Free query quota exhausted | `AGENT_QUOTA_EXHAUSTED` / HTTP 402 before `inspect-spacing` accepted states | Nothing; no source change attempted |

**Resolved during run:** the first full E2E failed on a Settings show/hide-key
hit-test after coarse-pointer sizing. The controls were moved outside the input;
Settings then passed 7/7 and the full suite passed 137/137. The LCP measurement
was also replaced with the working 3-run lab probe.

## Skipped

- Better Design MCP dashboard review/finalization: its free quota is exhausted
  and the brief explicitly says not to block on it.
- Full raster photography/imagery: the product’s visual evidence is its own UI
  fragments, and the brief explicitly asks for an SVG/CSS scene over a raster
  hero. The new loop SVG is the drawn scene.
- A full per-surface rewrite of every existing state: existing surfaces already
  had loading/empty/error/offline implementations from the prior makeover; they
  were audited and captured rather than replaced. Data semantics were untouched.
- Broad replacement of every legacy hover effect with hover-capable media
  queries: only touched surfaces were corrected; legacy hover selectors remain
  for a follow-up.
- Full hardcoded-token sweep across all 176 `rounded-*` usages and legacy
  metadata hex values was not completed. The obvious color/duration/transition
  literals in touched surfaces were replaced; the remaining Tailwind scale
  classes and metadata colors are recorded as follow-up rather than claimed as
  done.
- Service-worker cache-policy changes: forbidden by the safety contract; build
  ID/worker bytes regenerate normally.

## Next

1. Re-run Better Design `inspect-spacing` when quota is available; submit the
   captured 1440/1728/390 states.
2. Bring the landing JS delta under ~8 KB by folding the magnetic wrapper and
   spotlight into one module, or dropping magnetic motion.
3. Add field RUM/INP measurement; lab LCP is now recorded.
4. Audit every remaining legacy hover effect for
   `@media (hover: hover) and (pointer: fine)`.
5. Resolve the runtime `qs` moderate advisory with a tested override, then
   replace remaining state-only gaps with explicit loading/offline visuals.

---

# Post-report closure

## Bundle budget investigation

The 11.5 KB gzip delta is **not attributable to the landing effects**. Removing
the magnetic wrapper and replacing it with CSS changed the bundle from
653,213 B to 653,155 B gzip (58 B) and raw JS by 763 B. The remaining delta is
chunk reallocation plus the new route/shell modules, not the JS effect logic.
The budget remains **over by ~4.4 KB gzip**; it is not waived.

A direct inspection of the built CSS found Tailwind's default `hover` variant
already wrapped in `@media (hover:hover)` (but not `pointer:fine`). The landing
CTA uses the explicit both-condition variant. Existing legacy hover selectors
were not globally rewritten; this remains a follow-up rather than a claimed
sweep.

## LCP replacement measurement

The broken observer was replaced by `scripts/archive/overnight/lcp.mjs`, which runs
three clean production contexts per route/viewport and records the LCP entry
from a buffered `PerformanceObserver`. Results (`docs/archive/overnight/after/lcp.json`):

| Viewport | Route | Samples (ms) | Median |
| --- | --- | --- | --- |
| 1440×900 | `/` | 104, 108, 100 | **104 ms** |
| 1440×900 | `/dashboard` | 188, 184, 196 | **188 ms** |
| 390×844 | `/` | 76, 84, 84 | **84 ms** |
| 390×844 | `/dashboard` | 56, 56, 60 | **56 ms** |

Environment: production `next start`, headless Chromium 1.62.1, service workers
blocked, local loopback, one process, no CPU/network throttling. These are
**synthetic lab** numbers, not field p75. The before source no longer exists in
the tree, so no before LCP is invented.

## Token sweep

Repository-wide search covered `app/**` and `components/**`:

- Replaced 11 `transition-all` utilities with named transition properties.
- Replaced 19 raw emerald/amber status utilities with semantic
  `success`/`warning` tokens.
- Promoted repeated micro type/tracking values into theme tokens:
  `--text-micro`, `--text-3xs`, `--text-2xs`, `--tracking-caps`,
  `--tracking-eyebrow`.
- Removed the raw sidebar status glow and raw gradient shadow.
- Remaining arbitrary utilities: **5**, all justified:
  - four `rounded-[min(var(--radius-md),...)]` responsive radius caps;
  - one `bg-[color-mix(...)]` derived from the secondary/foreground tokens.

Legitimate exceptions left unmodified: `app/style-tile` (dev-only token
laboratory), `app/layout.tsx` `themeColor` metadata hex values, and token
definitions in `app/globals.css` (source of truth).

## Hover/motion sweep

- Built CSS inspection confirms Tailwind `hover:` is emitted inside
  `@media (hover:hover)`; it is not globally `pointer:fine`.
- The landing CTA explicitly uses
  `@media (hover:hover) and (pointer:fine)`.
- The new landing spotlight/magnetic/scroll effects are disabled for reduced
  motion and coarse pointers; CSS reduced-motion overrides cover the scroll
  preview too.
- Focus-visible and keyboard paths were retained; settings key reveal is now
  outside the input and keyboard reachable.
- **Not complete:** every legacy `hover:` utility was not rewritten to add
  `pointer:fine`. Recorded as remaining work, not claimed.

## AI-01/AI-02 phase start

Implemented after the visual closure:

- `allocateCardBudget(total, batches)` splits a user's card budget across map
  batches; the sum of requested cards never exceeds the total.
- `MAX_GENERATION_BATCHES = 12`; oversized sources fail with an actionable
  message rather than issuing unbounded calls.
- Generation trims over-produced cards to the total and marks skipped/failed
  batches as `truncated`.
- `AbortSignal` stops new map calls; the dialog has a Stop button and aborts on
  close. In-flight provider calls are not aborted at the SDK boundary yet.
- Added regression tests: budget allocation, no full-total-per-batch, abort,
  and updated batch expectations. Unit suite: **450 passed**.

Traceability rows were corrected for proven P0s and AI-01/AI-02.

## Remaining blockers

- Better Design spacing: quota exhausted; rendered spacing verified via
  Playwright screenshots/taste inspector instead, not by Better Design.
- Real-user field LCP/INP: unavailable.
- Cross-provider fallback consent, session-only keys, DATA-13, WebKit/iOS,
  per-provider CSP allowlist remain M2/owner decisions.
- Full legacy hover rewrite and native AT manual pass remain.

## Security audit refresh (2026-10-29)

The advisory database now reports:

- `npm audit --omit=dev`: **1 moderate** (`qs@6.16.0/6.16.1` via the installed
  MCP SDK/express chain), 0 high, 0 critical.
- Full tree: 20 total (8 high, 6 moderate, 6 low), all development/build tooling
  except the `qs` runtime path.

This supersedes the earlier “runtime audit 0” statement in the M1 evidence. The
moderate `qs` issue is a DoS in `qs.stringify` with hostile own properties; it
is not ignored, but a version override was not applied during the active test
run. It is the next dependency-hygiene item.
