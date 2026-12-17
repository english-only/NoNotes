# NoNotes — Repository Coverage Ledger

**Purpose:** account for every relevant repository area, record what was inspected, the disposition, the requirement IDs and the verification. This is the completeness counterpart to `AUDIT-REGISTER.md` and `TRACEABILITY-MATRIX.md`.

**Snapshot:** 2026-10-22, commit `cff4cc4`, branch `gen-makeover-phase-5`. 1,588 tracked files; 37 modified, 1,163 deleted, 7 untracked (pre-existing ECC removal and makeover work). No application files modified by this audit.

**Legend — Inspected:** Y = read/executed; P = partial (key files/representative sample); N = not inspected (exclusion given). **Disposition:** Retain / Improve / Replace / Remove / Introduce / Investigate.

---

## 1. Repository, runtime and configuration

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification / exclusion |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_REPO_01 | `.git`, branch, index | Version state | Y | `git status`, `git log` | Retain | — | Preserve 37 M/1,163 D/7 ?? |
| INV_REPO_02 | `package.json` | Scripts/deps/metadata | Y | 2.2.1; Next 16.3.5 | Improve | PLAT-01/03 | Audit/build |
| INV_REPO_03 | `package-lock.json`, `yarn.lock` | Lockfiles | P | Both exist | Improve | PLAT-02 | Choose one lockfile; `npm ci` |
| INV_REPO_04 | `next.config.ts` | Headers/runtime | Y | 3 headers; no CSP | Improve | SEC-06 | Header test |
| INV_REPO_05 | `tsconfig.json`, `eslint.config.mjs` | Type/lint | Y | scripts pass | Retain | TEST-01 | typecheck/lint |
| INV_REPO_06 | `vitest.config.ts`, `playwright.config.ts` | Test config | Y | coverage ratchet; dev server | Improve | TEST-01/02/03 | CI |
| INV_REPO_07 | `components.json` | shadcn style | Y | `base-nova`, @shadcn only | Retain | DS-05 | shadcn checklist |
| INV_REPO_08 | `.env.example` | Env contract | Y | stale ECC vars; no app vars | Replace | HYG-02 | File review |
| INV_REPO_09 | `.gitignore` | Ignore rules | Y | ignores `.env`, `.next`, coverage | Retain | SEC-10 | Scan |
| INV_REPO_10 | `README.md` | Setup | Y | 388/133 counts | Improve | DOC-02 | Doc check |
| INV_REPO_11 | `AGENTS.md` (project) | Project rules | Y | current stack/commands | Improve | DOC-01 | Doc review |
| INV_GLOBAL_01 | `~/.config/opencode/AGENTS.md` | Global standards/routing | Y | Superpowers/8 MCPs | Retain | DOC-01/05 | Doc review |
| INV_GLOBAL_02 | `~/.agents/skills/**` | Installed skills | Y | 37 dirs incl. `writing-prds` | Retain | DOC-05 | `skills list` |
| INV_GLOBAL_03 | OpenCode config/MCPs | Runtime tools | Y | 8 connected | Retain | §22 | `opencode mcp list` |

---

## 2. Routes and UI surfaces

> **URL convention (ADR-08):** canonical post-ADR-08 URLs are `/courses?courseId=...` and `/study?deckId=...` (the deck workspace is `/courses?courseId=...&deckId=...`). The bracketed forms (`/courses/[courseId]`, `/study/[deckId]`) are retained as legacy redirects for one release.

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_ROUTE_01 | `app/layout.tsx` | Root layout/fonts/metadata | Y | 3 Google fonts; theme script; no OG/Apple icon | Improve | PERF-04, PWA-06, SEO-01 | Build/browser |
| INV_ROUTE_02 | `app/page.tsx` | Landing | Y | client-only; framer-motion; no OG | Improve | PERF-03, SEO-01, DS-03 | RSC/bundle/OG |
| INV_ROUTE_03 | `app/(workspace)/layout.tsx` | Shell/layout | Y | client; keyed AnimatePresence | Improve | PERF-05, MOT-04 | Nav timing |
| INV_ROUTE_04 | `app/(workspace)/dashboard/page.tsx` + `_components/dashboard-stats.tsx` | Dashboard | Y | stats/week logs; transition-all | Improve | UX-02, DATA-07, MOT-02 | E2E/bench |
| INV_ROUTE_05 | `app/(workspace)/courses/page.tsx` + `course-list.tsx` | Courses | Y | skeleton→empty/create | Improve | UX-03, A11Y | E2E |
| INV_ROUTE_06 | `app/(workspace)/courses/page.tsx` (`?courseId=...`) + `course-workspace.tsx`; legacy `courses/[courseId]` redirect | Course workspace | Y | static shell; legacy redirect | Improve | PWA-07, UX-03 | Build/offline |
| INV_ROUTE_07 | `.../courses/page.tsx` (`?courseId=...&deckId=...`) + `deck-workspace.tsx`; legacy nested route redirect | Deck/cards | Y | static shell; generation | Improve | PWA-07, UX-04, AI-01 | E2E/offline |
| INV_ROUTE_08 | `.../create-*-dialog.tsx`, `create-source-dialog.tsx` | Creation/ingestion | Y | progress; pdf lazy; quota raw errors | Improve | UX-04/12, DATA-05 | E2E/mock |
| INV_ROUTE_09 | `.../generate-from-source-dialog.tsx` | Generation UI | Y | spinner/no cancel; card count UI | Improve | AI-01/02, UX-04 | Mock/E2E |
| INV_ROUTE_10 | `app/(workspace)/study/page.tsx` + `study-picker.tsx` | Study picker | Y | empty state with courses CTA | Retain/improve | UX-05, A11Y | E2E |
| INV_ROUTE_11 | `app/(workspace)/study/page.tsx` (`?deckId=...`) + `study-session.tsx`; legacy `study/[deckId]` redirect | Study loop | Y | static shell; keyboard; reduced-motion; all cards load | Improve | UX-05, DATA-07, MOT-04 | E2E/trace |
| INV_ROUTE_12 | `app/(workspace)/feynman/page.tsx` + `feynman-evaluation.tsx` | Explain | Y | validation; progress; transition-all | Improve | UX-06, MOT-02, AI-05 | E2E |
| INV_ROUTE_13 | `app/(workspace)/analytics/page.tsx` + `analytics-dashboard.tsx` | Analytics | Y | full-table reads | Improve | UX-07, DATA-07 | Bench/E2E |
| INV_ROUTE_14 | `app/(workspace)/settings/page.tsx` + `settings-page.tsx`, `ai-provider-section.tsx` | Settings/AI/import/export | Y | hydration #418; keys; inputs | Improve | UX-08, SEC-07, A11Y-05 | Console/E2E |
| INV_ROUTE_15 | `app/style-tile/page.tsx` | Internal design tile | Y | in production build | Gate/remove | DS-09, HYG-03 | Route manifest |
| INV_ROUTE_16 | `app/global-error.tsx`, `app/(workspace)/error.tsx` | Error surfaces | Y | no loading/not-found files | Improve | UX-10/12 | Fault injection |
| INV_ROUTE_17 | `components/search/command-palette.tsx` | Search UI | Y | rebuild loop; scroll lock absent | Improve | DATA-08, UX-09, A11Y-04 | Loop test/axe |
| INV_ROUTE_18 | `components/layout/*` (app-shell, desktop-sidebar, mobile-navigation, sidebar-nav) | Shell/nav | Y | labels 4.21:1; sheet | Improve | DS-01, A11Y-04/08 | axe/E2E |
| INV_ROUTE_19 | `components/ui/*` (9 primitives) | Primitives | Y | uniform radius/card shell | Improve | DS-05 | Review |
| INV_ROUTE_20 | `components/shared/section-placeholder.tsx`, `components/db-initializer.tsx`, `service-worker-registration.tsx` | Shared/init/SW | Y | DB hook; production register only | Improve | HYG-01, PWA-01/04 | Build/browser |
| INV_ROUTE_21 | `components/landing/product-preview.tsx` | Landing preview | Y | static mock UI | Retain | DS-03 | Visual |

---

## 3. API and security

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_API_01 | `app/api/extract-url/route.ts` | URL proxy | Y | SSRF hostname-only; body timeout; errors | Replace/improve | SEC-01–05, API-01–04 | Tests/load |
| INV_API_02 | `app/api/extract-url/rate-limit.ts` | Limiter | Y | in-memory; spoofable key | Improve | SEC-03 | Spoof test |
| INV_API_03 | `app/api/extract-url/route.test.ts`, `rate-limit.test.ts` | API tests | Y | literals/redirects; no DNS | Improve | SEC-01, TEST-05 | DNS tests |
| INV_API_04 | `next.config.ts` headers | Headers | Y | 3 only | Improve | SEC-06 | Header test |
| INV_API_05 | AI HTTP clients (`openai-compatible.ts`) | Outbound AI | Y | 120 s timeout; auth header; http allowed | Improve | SEC-07, AI-03/06 | Tests |

---

## 4. Data, domain and search

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_DATA_01 | `lib/db/schema.ts` | Types | Y | no runtime schema; fsrs v1 | Improve | DATA-01/02 | Zod/migrations |
| INV_DATA_02 | `lib/db/index.ts`, `lib/db/client.ts` | Dexie v4 | Y | no versionchange/blocked; window hook | Improve | DATA-01/06, HYG-01 | Two-tab tests |
| INV_DATA_03 | `lib/db/repositories/*` (course/topic/deck/card/source/chunk/review/feynman) | CRUD | Y | read-merge-put; cascades | Improve | DATA-06 | Concurrency tests |
| INV_DATA_04 | `lib/fsrs/scheduler.ts` + tests | FSRS | Y | deterministic; golden | Retain | DATA-10 | Golden tests |
| INV_DATA_05 | `lib/data-import.ts`, `lib/data-export.ts` | Backup/restore | Y | schema v1; no FSRS validation; stale app version | Improve | DATA-02–05 | Fixtures |
| INV_DATA_06 | `lib/search/index.ts`, `search.ts`, `types.ts` | Search | Y | full rebuild/loop; ASCII; O(D×T) | Replace/improve | DATA-08/09 | Benchmark |
| INV_DATA_07 | `lib/analytics.ts`, `analytics.test.ts`, `analytics.scale.test.ts` | Metrics | Y | pure functions; fetch unbounded | Improve | DATA-07 | 100k fixture |
| INV_DATA_08 | `lib/study/session.ts`, `study-metrics.ts` | Session state | Y | pure; Again requeue | Retain | UX-05, DATA-10 | Unit/E2E |
| INV_DATA_09 | `lib/ingestion/processor.ts`, `pdf-extractor.ts`, `url-extractor.ts` | Ingestion | Y | bulk writes; worker; progress | Retain | ING-01, ING-02, ING-03, UX-04 | Bench/E2E |
| INV_DATA_10 | `lib/utils.ts`, `lib/theme.ts`, `lib/motion.ts` | Utilities/theme/motion | Y | reduced-motion helper; tokens | Improve | MOT-01/04, A11Y-06 | Review |
| INV_DATA_11 | `lib/ai/evaluation.ts`, `context-budget.ts`, `config.ts` | AI config/eval | Y | eval code; keys localStorage | Improve | AI-07/08 | Eval/key tests |

---

## 5. AI

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_AI_01 | `lib/ai/provider.ts` | Schemas/interfaces | Y | cardCount 1–50; strings unbounded | Improve | AI-04/05 | Schema tests |
| INV_AI_02 | `lib/ai/gemini.ts` | Gemini provider | Y | no abort; no structured output; raw error text | Improve | AI-02/04/06 | Mock tests |
| INV_AI_03 | `lib/ai/openai-compatible.ts` | OAC provider | Y | 120 s timeout; no external abort; no response_format | Improve | AI-02/04/06 | Mock tests |
| INV_AI_04 | `lib/ai/registry.ts` | Provider chain/fallback | Y | cross-provider automatic | Improve | AI-03 | Consent tests |
| INV_AI_05 | `lib/ai/generation.ts` | Batching/generation | Y | cardCount per batch; no abort/progress | Improve | AI-01/02 | Mock/bench |
| INV_AI_06 | `lib/ai/errors.ts` | Error classification | Y | 400/403 as auth | Improve | AI-03 | Tests |
| INV_AI_07 | `lib/ai/config.ts` | Key/config storage | Y | localStorage + legacy duplicate | Improve | SEC-07/AI-08 | Export/URL tests |
| INV_AI_08 | `lib/ai/gemini.test.ts`, `provider.test.ts`, `generation.test.ts`, `registry.test.ts`, `evaluation.test.ts` | AI tests | Y | schema/fallback tests | Improve | AI-07 | Eval extension |

---

## 6. PWA, assets and design

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_PWA_01 | `public/sw.js` | Worker | Y | 9 precache; network-first nav; no RSC/API filter | Replace | PWA-01–05/09 | Offline/update |
| INV_PWA_02 | `public/manifest.json` | Manifest | Y | SVG only; no id; dark theme | Improve | PWA-06, SEO-02 | Install/Lighthouse |
| INV_PWA_03 | `public/icons/icon-192.svg`, `icon-512.svg`, `favicon.svg` | Identity | Y | SVG only | Replace/improve | PWA-06 | Install |
| INV_PWA_04 | `components/service-worker-registration.tsx` | Registration | Y | production only; no update UI | Improve | PWA-04 | E2E |
| INV_DESIGN_01 | `app/globals.css` | Tokens/themes/motion | Y | teal/glass/light-dark; contrast fail; dead tokens | Improve | DS-01–08, MOT-01 | axe/token audit |
| INV_DESIGN_02 | `lib/motion.ts` | Motion variants | Y | reduced helper; unused tokens | Improve | MOT-01/04 | Review |
| INV_DESIGN_03 | `scripts/checks/check-contrast.mjs` | Contrast gate | Y | token-only; misses opacity | Replace/extend | DS-01/A11Y-01 | axe/computed |
| INV_DESIGN_04 | `docs/archive/generational-makeover/STYLE-TILE.md` | Design reference | Y | teal/glass decisions | Retain | DS-02/10 | Sign-off |

---

## 7. Tests, CI, operations and docs

| ID | Area / path | Purpose | Insp. | Evidence | Disposition | Reqs | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INV_TEST_01 | `lib/**/*.test.ts`, `app/**/_components/*.test.tsx` | Unit/component | Y | 39 files/388 | Improve | TEST-01/06/07 | Coverage |
| INV_TEST_02 | `tests/e2e/*.spec.ts` (15), `helpers.ts` | E2E | Y | 133 pass; dev server; no SW/offline | Improve | TEST-02/03/09 | CI |
| INV_TEST_03 | `vitest.config.ts`, `playwright.config.ts` | Test harness | Y | ratchet; dev webServer | Improve | TEST-01/02 | CI |
| INV_TEST_04 | `.github/workflows/ci.yml` | CI | Y | type/lint/unit/build/E2E; no axe/audit/PWA | Improve | OPS-01, TEST-04/05 | CI |
| INV_TEST_05 | `release.yml`, `reusable-*.yml`, `supply-chain-watch.yml`, `dependabot.yml` | Release/supply chain | Y | missing scripts; ECC artifacts | Remove/repair | OPS-03 | Actionlint |
| INV_OPS_01 | `package.json` scripts | Commands | Y | no security/release scripts | Improve | OPS-01/02 | CI |
| INV_OPS_02 | deployment assets (`Dockerfile`, `vercel.json`, etc.) | Hosting | N | none exist | Introduce/document | OPS-02/04 | ADR-04 |
| INV_DOC_01 | `docs/archive/generational-makeover/PRD.md` (v1) | Prior PRD | Y | ECC-era; design decisions | Preserve/history | DOC-03 | Link |
| INV_DOC_02 | `docs/archive/generational-makeover/PRD-V2.md` | Prior PRD | Y | 101 reqs; superseded | Preserve/history | DOC-03 | Link |
| INV_DOC_03 | `docs/archive/generational-makeover/BASELINE.md` | Baseline | Y | 388/133, teal/light | Retain | DOC-04 | Update |
| INV_DOC_04 | `rules/**` (122 files) | Legacy rules | P | 122 present; advisory | Preserve/advisory | DOC-01 | Review as needed |
| INV_DOC_05 | `.agents/**` (96 tracked) | Legacy harness | P | mostly deleted; AGENTS authoritative | Preserve/cleanup | DOC-01 | Git state |
| INV_DOC_06 | `.opencode/**` (81 tracked) | OpenCode commands/plugins | P | 35 commands | Investigate | DOC-01/05 | Inventory |
| INV_DOC_07 | `skills/**` (464 tracked) | Deleted ECC skills | N | tracked but absent; out of current workflow | Exclude | — | Deleted; not read individually |
| INV_DOC_08 | `.claude/**` (300), `.cursor/**` (69), `.kiro/**` (153) | Legacy mirrors | N | deleted in worktree | Exclude | — | Pre-existing deletions |
| INV_DOC_09 | `public/**` | Icons/manifest/SW | Y | see PWA | Improve | PWA | Browser |
| INV_DOC_10 | `scripts/checks/check-contrast.mjs` | Maintenance | Y | token-only | Extend | DS-01 | CI |

---

## 8. Explicit exclusions

| Area | Why excluded | What was examined | Remaining uncertainty |
| --- | --- | --- | --- |
| `node_modules/**` | Vendored dependencies | Dependency tree, audit, versions | Transitive runtime behavior not line-read |
| `.next/**` | Generated build output | Route manifest, HTML, chunks, cache | Build reproducibility tested once (font fail/retry) |
| `coverage/**` | Generated report | Summary percentages | Per-file gaps not enumerated |
| `.claude/**`, `.cursor/**`, `.kiro/**` | Pre-existing ECC deletions | Git status, tracked inventory | Cannot execute deleted harness |
| `skills/**` (464) | Deleted ECC pack | Inventory only | Not part of current workflow |
| `.agents/**` legacy skills | Mostly deleted; project AGENTS authoritative | Inventory, AGENTS | Deleted skill contents not read |
| `rules/**` (122) | Legacy advisory | Directory inventory, representative files | Not every rule re-validated |
| `yarn.lock` | Second lockfile | Presence | Not used; lockfile policy in PLAT-02 |
| Binary/media assets | Not source | File list/sizes | Visual inspection where rendered |

---

## 9. Coverage summary

- Routes/pages: 11 pages + 1 API route + global/workspace errors + style tile; all inspected.
- Shared components: UI primitives, shell/nav, search, landing, init, SW registration; all inspected.
- Domain modules: DB/schema/repositories (8), FSRS, ingestion, search, analytics, import/export, AI (8 modules), study session; all inspected.
- Config/docs: Next, TS, ESLint, Vitest, Playwright, package/locks, env, CI (12 workflows), docs (5), rules (inventory), AGENTS; inspected.
- Tests: 39 unit files, 15 E2E specs; executed.
- Supporting artifacts: `SECURITY-THREAT-MODEL.md`, `STATES-MATRIX.md`, `AUDIT-REGISTER.md`, `TRACEABILITY-MATRIX.md`, `ADR-REGISTER.md`.
- Surface states: `STATES-MATRIX.md` is the surface-by-state artifact (surface × empty/loading/error/offline/partial, message, next action), consumed by the E2E suites.
- Exclusions are generated/vendored/deleted surfaces with rationale above.

**Not claimed:** exhaustive line-by-line reading of every one of 1,588 tracked files, every legacy deleted ECC file, every transitive dependency, or every rule. The ledger distinguishes inspected, partial and excluded.
