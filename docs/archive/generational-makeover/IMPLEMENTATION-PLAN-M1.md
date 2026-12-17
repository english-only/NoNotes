# NoNotes — M1 "Safe" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **Do not begin implementation until the owner approves this plan.**

**Goal:** Close the 14 M1 P0 release blockers plus the minimum enablers required to prove them, without changing product scope or breaking local-first data.

**Architecture:** Upgrade the vulnerable dependency baseline and make builds reproducible; fix data integrity and concurrency; remove the search rebuild loop; replace the hostname-only URL proxy with a DNS-pinned outbound client; ship a build-versioned service worker with real cold-offline behaviour; fix contrast and settings hydration; add CSP/headers; and prove everything against a production build with browser, offline, slow-network, accessibility and security tests.

**Tech Stack:** Next.js 16.4.3 target, React 19.2.8, TypeScript 5.9.3, Dexie 4, Vitest 4, Playwright 1.62.1 (pinned), Node 22 LTS, npm.

**Spec:** `docs/archive/generational-makeover/PRD-V3.md` + `AUDIT-REGISTER.md`, `COVERAGE-LEDGER.md`, `TRACEABILITY-MATRIX.md`, `ADR-REGISTER.md`, `SECURITY-THREAT-MODEL.md`, `STATES-MATRIX.md`.

**Baseline (verified 2026-10-23):** `cff4cc4`; 37 modified, 1,163 deleted, 7 untracked (pre-existing); typecheck/lint/unit 388/E2E 133 pass; coverage 55.41%; runtime audit 11 (2 critical, 5 high, 4 moderate); full tree 28; axe 4 serious contrast nodes per page/theme; normal `next build` exit 0; the 2026-10-22 font-build failure was not reproduced.

## Global Constraints

- No implementation before explicit plan approval; no commits, installs or upgrades during planning.
- Local-first: no accounts, no server copy of study data, no telemetry.
- FSRS scheduling semantics are frozen; only presentation may change.
- One package manager/lockfile; Node 22 LTS supported; no second UI primitive library.
- No secrets in source, logs, exports, MCP prompts or test fixtures.
- One writer per file. T04/T05/T07/T08 may run in parallel after T01; T05→T06; T02→T11a; T08→T11b; T11b→T10b; T09a→T09b; T09b/T10b/T11b→T12; T07/T09b/T10b/T11b/T12→T13; T12/T13→T14/T15.
- Every behavior change is TDD: failing test → minimal fix → full suite → evidence.
- Do not weaken or delete inconvenient tests.
- Production URL ingestion is disabled by default until the deployment mode and network protection are verified.
- M1 does not bump the Dexie schema. DATA-13 remains M2; no destructive migration is in scope.
- The 2026-10-22 build failure is a confirmed event, not a proven code regression; local fonts are the deterministic fix.

## Review Focus

1. **A DNS check that validates but does not pin the connection** — looks secure, still SSRF.
2. **A service worker that passes warm offline** but fails a clean install/cache eviction or never updates because `sw.js` bytes do not change.
3. **A review transaction that reads outside the transaction** — loses a schedule under concurrency.
4. **An import migration whose result is discarded before writes** — un-reviewable data.
5. **A CSP that blocks the PDF/search workers or a LAN provider** — a broken feature that looks like a network error.

---

## A. Scope and outcomes

## A.1 P0 requirements (14)

| ID | Task | Why it blocks release | Current verified evidence | Intended result |
| --- | --- | --- | --- | --- |
| PLAT-01 | T01 | Next 16.3.5 is inside the current advisory range; `sharp` <0.35.5 | `package.json:25`; `npm audit --omit=dev`; official v16.4.3 | Next 16.4.3 pinned; runtime audit 0 un-triaged critical/high |
| SEC-01 | T10a/T10b | Hostname-only SSRF check; DNS names resolve private | `route.ts:58-110,216-222,303` | Resolve+validate+pin; redirects revalidated; route gated |
| SEC-10 | T01/T12/T14 | Secret leakage would invalidate trust | `git grep`; export excludes keys | Git/bundle/export scans clean |
| DATA-02 | T05 | v1 imports bypass FSRS backfill and can be un-reviewable | `data-import.ts:71-80,121-133`; `db/index.ts:45-58` | Migrated data is what gets written; v1 card reviewable |
| DATA-06 | T06 | Read-modify-`put` outside transaction; no versionchange | `review-repository.ts:30-68` | Atomic read+schedule+write; no lost update/resurrection |
| DATA-08 | T04 | 4,720 rebuilds / 9,440 reads in 2 s | `command-palette.tsx:53-59`; `index.ts:174-176` | One build; invalidation never re-enters |
| DATA-10 | T05/T06/T15 | Import must preserve FSRS semantics | Golden tests pass; no import equivalence | Golden + import equivalence unchanged |
| PWA-01 | T09a | 9-URL precache; clean SW cache held 0/22 scripts (HTTP cache still served them, so cold-install is not isolated) | `sw.js:9-19`; cache measurement | 100% required assets in the versioned worker precache |
| PWA-02 | T09b | Cold offline not self-sufficient; RSC/icon errors | Offline run; cache 0/22 | Clean-cache offline shell + search + `/offline` |
| DS-01 | T07 | 4 serious nodes/page/theme at 4.21:1 | axe dashboard/settings both themes | axe 0 serious; computed contrast all named surfaces |
| A11Y-01 | T07/T13 | WCAG 2.2 AA is the floor | axe; manual not run | Automated + manual AA evidence |
| UX-05 | T15 | Study loop is the core journey | 133 E2E pass | Keys, <100 ms next card, no CLS, FSRS unchanged |
| UX-08 | T08 | Settings React #418 with a stored key | `ai-provider-section.tsx:106`; console #418 | Stable hydration; deterministic repro |
| TEST-06 | T03–T13, T14 | Fixes without failing-first tests are unproven | Existing tests miss the P0s | Red/green artifact for every P0 |

## A.2 M1 enablers (P1, required for P0 evidence)

| Enabler | Task |
| --- | --- |
| PLAT-02 | T01 |
| PLAT-03 | T01 |
| PLAT-04 | T02 |
| SEC-02 | T10b |
| SEC-03 | T10b |
| SEC-04 | T10b |
| SEC-05 | T10b |
| SEC-06 | T11a |
| SEC-11 | T11b |
| PWA-03 | T09a |
| PWA-04 | T09b |
| PWA-05 | T09a |
| PWA-10 | T09a |
| A11Y-02 | T13 |
| TEST-02 | T03/T12 |
| TEST-03 | T03/T12 |
| TEST-05 | T03/T12 |

**Deferred to M2:** AI-01/02/03, DATA-03/04/05/07/09/12/13, PWA-06/07/08, SEC-07, PERF-01–10, DS-02+, A11Y-03+, UX-01–04/06/07/09+.
**Out of M1:** `/style-tile` gating, naming, Firefox, analytics aggregates.

---

## B. Hosting, dependency and build facts

## B.0 Hosting and URL-ingestion gate

**Verified:** no `Dockerfile`, `vercel.json`, `netlify.toml`, `fly.toml`, deploy workflow, or production URL exists. `next start` is the only documented runtime; `/api/extract-url` is a Node route; the limiter is a module-local `Map`; dynamic record routes return `no-store`.

| Option | SSRF/egress | Rate limiting | M1 consequence |
| --- | --- | --- | --- |
| **Single Node 22 behind TLS proxy (recommended)** | DNS resolve+pin with a Node `http(s)` connector | In-memory per-IP + global valid for one instance; `TRUST_PROXY` explicit | Route enabled only after T10 evidence |
| Serverless/multi-instance | Platform egress/proxy must be verified | Needs shared limiter/edge control | Route stays disabled in M1 |
| Static export | Not possible with the API route | N/A | Out of scope |

**Decision:** implement defensively, ship `EXTRACT_URL_ENABLED=false` in production by default (true in development/test). Enabling requires an owner-confirmed host, `TRUST_PROXY=true` with a trusted header, and T10 evidence. If serverless, the route stays disabled. This is the safe boundary and does not block M1.

## B.1 Next and dependency facts

- Latest stable: **Next 16.4.3** (released 23 Oct 2026; official release page). It includes an extensionless Google-font URL fix (#100277), but the observed 2026-10-22 failure is a **fetch failure**, so 16.4.3 is not proven to fix it. Self-hosted fonts are the deterministic remedy.
- Current runtime audit **11**: `next`/`proxy-addr` critical; `@modelcontextprotocol/sdk`/`body-parser`/`sharp`/`zod`/`source-map-js` high; `fast-uri`/`hono`/`ip-address`/`ajv` moderate. Full tree 28.
- Available fixes: `next@16.4.3`, `zod@4.6.7`, `@google/genai@2.31.0`, `sharp@0.35.5` (optional via Next), `proxy-addr@2.0.8`, `body-parser@2.4.0`, `@modelcontextprotocol/sdk@1.32.2`, `eslint-config-next@16.4.3`, `shadcn@4.22.1` (dev), `fast-uri@4.2.3`, `markdown-it@15.0.3`, `source-map-js@1.2.2`.
- The current `overrides` pin vulnerable `fast-uri@3.1.7`; `markdown-it@14.3.0` is also stale.
- Node 22 is required by policy; `package.json` currently says `>=18`, and there is no `.nvmrc`.

---

## C. Dependency graph and safe order

```text
T01 dependency/security baseline
 ├─> T02 fonts (layout)
 │    └─> T11a CSP/nonce (layout + next.config)
 ├─> T03 test/CI foundation
 │    ├─> T09a manifest/worker
 │    │    └─> T09b offline/update UI+tests
 │    └─> T10a DNS/pin
 │    └─> T11a (also T02) ─> T11b CSRF/SEC-11 (also T08)
 │                              └─> T10b route integration
 ├─> T04 search ─> T07 contrast (shared palette file)
 ├─> T05 import/FSRS
 │    └─> T06 review atomicity
 └─> T08 hydration ─> T11b

T09b + T10b + T11b ─> T12 production/offline/security E2E
T07 + T09b + T10b + T11b + T12 ─> T13 accessibility verification
T05 + T06 + T12 ─> T15 study invariants/perf
T12/T13/T15 ─> T14 M1 proof, rollback, evidence
```

| Task | Depends on | Shared-file rule |
| --- | --- | --- |
| T01 | — | package/lock only |
| T02 | T01 | `app/layout.tsx` before T11a |
| T03 | T01 | test/CI config |
| T04 | T01 | `command-palette.tsx` before T07 |
| T05 | T01 | DB/import files before T06 |
| T06 | T05 | DB files |
| T07 | T03, T04 | all color surfaces |
| T08 | T01 | settings component before T11b |
| T09a | T02, T03 | worker/manifest/scripts |
| T09b | T09a | offline/update specs |
| T10a | T03 | security helpers/route tests |
| T10b | T10a, T11b | route/config/UI |
| T11a | T02, T03 | proxy/layout/next.config |
| T11b | T08, T11a | cookie/SEC-11 |
| T12 | T09b, T10b, T11b | production E2E |
| T13 | T07, T09b, T10b, T11b, T12 | manual verification |
| T14 | T12, T13, T15 | evidence/rollback |
| T15 | T05, T06, T12 | study perf/FSRS |

**Parallel-safe after T01:** T02, T03, T04, T05, T08, T10a. **After T04:** T07. **Sequential:** T05→T06; T02→T11a; T08→T11b; T11b→T10b; T09a→T09b; T09b/T10b/T11b→T12. **Never parallelize** T04/T07 (`command-palette.tsx`), T05/T06 (DB modules), T02/T11a (`app/layout.tsx`), T08/T11b (`ai-provider-section.tsx`), T09a/T09b (`package.json` scripts), T10a/T10b (`route.ts`), T09a/T11a (`next.config.ts`).

---

## D. Task specifications

## T01 — Dependency and security-patched baseline

**PRD:** PLAT-01 (P0), PLAT-02/03 (P1), SEC-10 (P0).
**Risk:** known framework advisories; vulnerable runtime transitive packages; two lockfiles; unreviewed dev findings.

**Files:** `package.json`, `package-lock.json`, delete `yarn.lock`, `.nvmrc` (new), `scripts/check-audit.mjs` (new), `scripts/check-secrets.mjs` (new), `docs/security/DEPENDENCY-TRIAGE.md` (new), `docs/archive/generational-makeover/evidence/M1/T01/` (new).

**TDD sequence:**

1. Add `scripts/check-audit.mjs` (parse `npm audit --omit=dev --json`; fail on critical/high absent from a triage table with owner/expiry) and `scripts/check-secrets.mjs` (`git grep` patterns + `.next/static` + export-key assertion). Run both; expect audit **FAIL** and secrets pass.
2. Add the triage table for all 11 runtime findings; classify runtime/dev, reachability, decision, owner, expiry.
3. Upgrade `next@16.4.3`, `eslint-config-next@16.4.3`, `zod@4.6.7`, `@google/genai@2.31.0`, `@modelcontextprotocol/sdk@1.32.2` (peer), pin `@playwright/test` exactly (1.62.1), set `engines.node` to `>=22 <23`, add `.nvmrc` `22`. Update `overrides` to `fast-uri@4.2.3`, `markdown-it@15.0.3`, `source-map-js@1.2.2`; if a major override breaks a tool, use the highest patched compatible version and document it. Remove `yarn.lock`; run `npm ci`.
4. Run `node scripts/check-audit.mjs`; expect PASS for the runtime tree. If a transitive remains, use a narrow override or remove the consuming optional path; never suppress without triage.
5. Run typecheck/lint/unit/build/E2E and both scripts; record exit codes.

**Acceptance:** one lockfile; Node 22 enforced; Next 16.4.3; runtime audit no un-triaged critical/high; full-tree table checked in; build/typecheck/lint/unit/E2E pass; no secret patterns.
**Rollback:** revert package/lock and `.nvmrc`; `npm ci`; no data impact.
**Do not:** `npm audit fix --force`, major React upgrade, or broad dependency churn.

## T02 — Reproducible fonts and build

**PRD:** PLAT-04 (P1), PERF-04 (P1); addresses the confirmed 2026-10-22 font-build failure.
**Risk:** `next build` fetches Google Fonts; reproducibility/privacy/CI failure.

**Verified:** `layout.tsx:2-22` uses `next/font/google` (Geist/Geist Mono/Space Grotesk). Failure message was `next/font: error: Failed to fetch … from Google Fonts`; retry passed; normal build 2026-10-23 exit 0. 16.4.3 contains a font-URL fix, not proven to be the cause. Current fonts are variable; do not silently drop weights.

**Files:** `app/layout.tsx`; `app/fonts/Geist-Variable.woff2`, `GeistMono-Variable.woff2`, `SpaceGrotesk-Variable.woff2`; `app/fonts/OFL-Geist.txt`, `OFL-SpaceGrotesk.txt`; `scripts/checks/check-fonts.mjs` (new); `tests/e2e/typography.spec.ts` (new).

**TDD sequence:**

1. Add `scripts/checks/check-fonts.mjs` failing on `next/font/google` under `app/`; run; expect **FAIL**.
2. Vendor the three **variable** WOFF2 files with per-family licence texts; copy into `app/fonts/`. Keep `weight: "100 900"` / `"300 700"` matching the files; grep `font-light|font-black` before narrowing.
3. Replace Google imports with `next/font/local`, preserving CSS variables and `display: "swap"`.
4. Run the check, `npm run build`, and a production browser network check (no `fonts.gstatic.com`); assert `document.fonts` loads each family/weight used.
5. Build in a network-isolated shell if available; if not, record the limitation and rely on the source check + empty remote-font network log.

**Acceptance:** no `next/font/google`; local fonts/licences; build pass; CLS unchanged; no remote font requests; all used weights load.
**Rollback:** revert layout/font assets; no data impact.

## T03 — Production E2E, offline, axe and security harness

**PRD:** TEST-02/03/05 (enablers), TEST-06.
**Risk:** dev-only E2E hides the production SW; no axe/audit/offline gate.

**Verified:** `playwright.config.ts:25-30` starts `next dev`; SW registers only in production; CI runs `npm run test:e2e`; no axe/audit/prod/offline.

**Files:** `playwright.production.config.ts` (new), `package.json`, `eslint.config.mjs` (extend lint scope to `tests`), `.github/workflows/ci.yml`, `tests/e2e/helpers.ts`, `tests/e2e/offline.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/security.spec.ts`, `tests/security/ssrf.test.ts`, `@axe-core/playwright` dev dependency.

**TDD sequence:**

1. Add `test:e2e:prod` = `npm run build && npx playwright test -c playwright.production.config.ts`; webServer `npm run start -- -p 3800`; run; expect **FAIL** if config absent.
2. Add the production job after build; install Chromium; run existing suite; expect 133 pass under `next start`.
3. Add offline spec: unregister → delete caches → clear HTTP cache → load online → wait for install/cache entries → `setOffline(true)` → reload; assert shell/search/scripts; expect **FAIL** now.
4. Add axe spec over all named surfaces/themes; expect **FAIL** (4 nodes now).
5. Add `tests/security/ssrf.test.ts` with mocked DNS/private/mixed/NAT64; expect **FAIL**; add `test:security` and `test:a11y` scripts.

**Acceptance:** production config runs; 133 baseline passes; red offline/a11y/SSRF tests prove the gaps; lint covers `tests`; CI wired; artifacts on failure.
**Rollback:** config/CI/tests only.
**Do not:** force SW in dev; use production build.

## T04 — Search rebuild loop and freshness

**PRD:** DATA-08 (P0).
**Risk:** continuous full-table indexing; search stale after writes if loop fix is naive; 4,720 rebuilds/2 s.

**Verified:** palette effect rebuilds then subscribes to `onIndexChange(() => rebuildIndex())`; `rebuildIndex` calls `notifyListeners()` → loop. `scheduleRebuild`/`invalidateIndex` exist; no production code calls `invalidateIndex` today (grep).

**Files:** `components/search/command-palette.tsx`, `lib/search/index.ts`, `lib/search/index.test.ts`, `components/search/command-palette.test.tsx`, repository write call sites (`course-`, `deck-`, `flashcard-`, `source-`, `chunk-repository.ts`).

**TDD sequence:**

1. Add a test that counts `db.chunks.toArray`/`flashcards.toArray` calls across mount + an `invalidateIndex()` + a 400 ms settle window; expect **FAIL** (loop).
2. Remove `notifyListeners()` from `rebuildIndex`; make `invalidateIndex()` set `cachedIndex=null` and notify; delete `scheduleRebuild` or make it call only `getIndex()` on next consumer. Guard concurrent builds with a shared promise.
3. Palette builds once per open; on invalidation, rebuild once on the next query/open, never in a notification loop.
4. Call `invalidateIndex()` from the write paths for courses/decks/cards/sources/chunks (or a single Dexie hook) so a new card is searchable without reload.
5. Add “create card → search finds it” test and the 2 s counter; expect PASS and ≤2 reads/table.

**Acceptance:** no loop; one build per action; new writes searchable; search E2E passes.
**Rollback:** revert search/palette/repository calls; no data impact.
**Deferred:** inverted index/worker/Unicode (DATA-09, M2).

## T05 — Import migration, FSRS backfill and export version

**PRD:** DATA-02 (P0), DATA-10 (P0); DATA-01 (support only).
**Risk:** migrated data is computed but the original raw objects are written; un-reviewable v1 cards; stale export version.

**Verified:** `validateImport` only reports; `importData` re-validates then casts the **original** `obj` to entities; `EXPORT_SCHEMA_VERSION=1`; `APP_VERSION="1.0.0-rc.2"`; Dexie v2 backfills only on DB upgrade. `db-migration.test.ts:14-40` already builds a v1 fixture.

**Files:** `lib/data-import.ts`, `lib/data-export.ts`, `lib/data-import.test.ts`, `lib/data-export.test.ts`, `lib/db/db-migration.test.ts` (extend), `tests/fixtures/m1/v1-export.json` (new).

**TDD sequence:**

1. Add a v1 fixture with one course/deck/card lacking `fsrs`.
2. Extend `db-migration.test.ts` to capture the upgraded card’s `fsrs` from fake-indexeddb; use it as the expected value.
3. Add `migrateExport(data): {data, warnings}`; v1→v2 sets `fsrs = createInitialState(dueAt)` and preserves `dueAt`; bump `EXPORT_SCHEMA_VERSION=2`.
4. Call `migrateExport` at the **top** of `importData` and use its returned data for validation and **writes**; `validateImport` remains a report-only check. This is the critical fix: do not cast the original `obj` for `bulkAdd`.
5. `APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? pkg.version` (static `package.json` import; `resolveJsonModule` is enabled). Test the export value in Vitest statically and in the production build.
6. Add tests: v1 import → `recordReview({flashcardId, rating:3})` yields `reps:1`; v2 round trip; v2 export cannot be read by the pre-M1 app (clean refusal documented in the runbook); no Dexie bump.

**Acceptance:** migrated data is written; v1 card reviewable; `appVersion` 2.2.1; export v2; downgrade behaviour documented; existing data untouched.
**Evidence:** red/green fixture, upgraded-vs-imported `fsrs` deep-equal, export JSON.
**Rollback:** revert import/export; no schema bump; test on a copy only.

## T06 — Atomic reviews, concurrency and versionchange

**PRD:** DATA-06 (P0), DATA-10 (P0).
**Risk:** lost scheduling update; resurrection; in-flight write dropped on close.

**Verified:** `review-repository.ts:30-33` reads before transaction; `:65-68` writes log+`put`; no `versionchange`/`blocked`; edits use read-merge-`put`.

**Files:** `lib/db/repositories/review-repository.ts`, `lib/db/index.ts`, `lib/db/repositories/review-repository.test.ts`, `lib/db/db-migration.test.ts`.

**TDD sequence:**

1. Add a concurrency test using the real `recordReview({flashcardId, rating, reviewedAt})` object signature; assert two successful ratings yield `reps:2` and two logs, and one state advance per rating.
2. Add a test that spies call order on `db.transaction` and the card read; assert the read happens **inside** the transaction (the test must fail if the read is hoisted).
3. Add a delete race: delete then stale edit must yield 0 updates/not-found, not re-insert. Use `Table.update` and check the count; never `put` a full row.
4. Add `db.on("versionchange", ...)` and `blocked` handling; close only after in-flight transactions settle, block new writes, surface “reload to update”. Test `versionchange` with a second connection opened at a higher version; do not claim `blocked` is tested (M2).
5. Run concurrency, delete-race, FSRS golden and study E2E.

**Acceptance:** no lost update/resurrection; read inside transaction proven; in-flight write drains before close; FSRS golden unchanged; study E2E pass.
**Rollback:** revert repository/index; no schema bump.

## T07 — Contrast across all named surfaces

**PRD:** DS-01 (P0), A11Y-01 (P0).
**Risk:** 4.21:1 small labels; token-only gate hides it; other surfaces likely share the class.

**Verified:** axe 4 serious nodes/page/theme; sidebar `text-muted-foreground/60` (`sidebar-nav.tsx:60,73,86`, `desktop-sidebar.tsx:39`); `/60` and `/70` small labels exist in analytics (`:186,223`), study (`:583`), dashboard (`:195`), search (`:193`).

**Files:** `app/globals.css`, `components/layout/sidebar-nav.tsx`, `components/layout/desktop-sidebar.tsx`, analytics/study/dashboard/search components as found, `tests/e2e/a11y.spec.ts`, `scripts/checks/check-contrast.mjs` (extend) / `scripts/check-computed-contrast.mjs` (new).

**TDD sequence:**

1. Run axe over landing, dashboard, courses, deck, study, Explain, analytics, settings, search, both themes; record all failures.
2. Add the computed-style walker over the same surfaces; assert body ≥4.5, large ≥3, non-text ≥3.
3. Replace failing opacity-modified small labels with `text-muted-foreground` or one `--muted-foreground-strong` token; fix every failing surface, not only the sidebar.
4. Re-run both gates; expect 0 serious; capture screenshots before/after.
5. Run token contrast, typecheck, lint.

**Acceptance:** 0 serious axe; computed ratios recorded for named surfaces/themes; identity unchanged.
**Rollback:** revert CSS/classes; no data impact.

## T08 — Settings hydration diagnosis and fix

**PRD:** UX-08 (P0).
**Risk:** #418; wrong key count; production may recover silently.

**Verified:** `useState(() => getProviderConfig())` at `ai-provider-section.tsx:106`; #418 with a stored key; cause suspected.

**Files:** `app/(workspace)/settings/_components/ai-provider-section.tsx`, `lib/ai/config.ts`, `tests/e2e/hydration.spec.ts`, `app/(workspace)/settings/_components/ai-provider-section.test.tsx`.

**TDD sequence:**

1. Add a jsdom test using `renderToString` + `hydrateRoot` with `onRecoverableError`; seed a config in `localStorage`; expect **FAIL** with #418.
2. Add a production Playwright assertion comparing server HTML `API keys (0)` with post-hydration `API keys (1)` and console errors.
3. Initialize state to a default (0 keys), load config in `useEffect`, render a stable placeholder until loaded; do not suppress hydration warnings.
4. Re-run both tests; no #418; no layout shift; key count stable.
5. Run settings/unit/E2E.

**Acceptance:** deterministic #418 reproduction; fix passes; no secret in logs; existing add/reveal/remove passes.
**Rollback:** revert component; no data impact.

## T09a — Versioned precache manifest and worker

**PRD:** PWA-01 (P0); PWA-03/05/10 (enablers).
**Risk:** worker never updates because `sw.js` bytes do not change; 9-URL precache; error pages cached.

**Verified:** `sw.js:9-19` 9 URLs; network-first nav; any same-origin GET cache-first; no RSC/API exclusion; `skipWaiting`/`claim`; cache puts without `waitUntil`; `public/sw.js` is a static tracked file.

**Files:** `scripts/sw-template.js` (new), `scripts/build/build-sw.mjs` (new), `public/sw.js` (generated, removed from git and added to `.gitignore`; deployment build produces it), `public/sw-manifest.json` (generated), `package.json` `postbuild`, `app/offline/page.tsx` (new), `tests/e2e/offline.spec.ts`. **Do not edit `next.config.ts` here; T11a owns the worker/manifest `Cache-Control` headers.**

**TDD sequence:**

1. Add a build assertion that `public/sw.js` contains the current `BUILD_ID` and its bytes differ across two builds; expect **FAIL** (static script).
2. Add `build-sw.mjs`: read `.next/BUILD_ID`, `.next/build-manifest.json`, `.next/app-build-manifest.json`, `.next/static/**` (JS/CSS/WOFF2), exclude `pdf.worker*`; include shell routes + `/offline` + icons; render `sw-template.js` with the build ID and asset list; write `public/sw.js` and `sw-manifest.json`; add `postbuild`.
3. Rewrite the worker: install `cache.addAll` in `waitUntil`; `CACHE_NAME = nonotes-${BUILD_ID}`; cache-first navigation with background revalidation and `/offline`; static-only cache; bypass `?_rsc`, `RSC`, `/api/*`, non-OK; no auto `skipWaiting`; purge N-2, keep N-1.
4. Leave `next.config.ts` headers to T11a; T09a only generates the versioned worker/manifest and declares the required URLs.
5. Assert 100% of HTML scripts/CSS/fonts are in the precache list; manifest changes across builds.

**Acceptance:** versioned worker bytes; 100% required assets; no RSC/API; N-1; no non-OK cache; headers.
**Rollback:** deploy previous versioned worker + manifest; keep N-1; documented purge.

## T09b — Offline startup, update UI and tests

**PRD:** PWA-02 (P0), PWA-04 (enabler).
**Risk:** false-green offline test deletes the cache; update never prompts.

**Files:** `components/service-worker-registration.tsx`, `components/service-worker-update.tsx` (new), `tests/e2e/offline.spec.ts`, `tests/e2e/sw-update.spec.ts` (new).

**TDD sequence:**

1. Offline sequence exactly: unregister → delete caches → clear HTTP cache → **online load** → wait for install completion (`caches.keys()` + expected entry count; not `serviceWorker.ready`) → `setOffline` → reload without clearing; assert shell, search, cached routes; expect PASS after T09a.
2. Add `/offline` for unknown deep links; assert no `ERR_FAILED`.
3. Add update test: build/start v1, load, build v2 with a changed chunk, reload; assert waiting worker + banner; click reload; no chunk 404; old tab survives.
4. Add `skipWaiting` message flow; no auto-activation; test.
5. Run cold/slow/update specs; record counts.

**Acceptance:** clean install 100%; cold offline; `/offline`; update banner/reload; N-1; no RSC/API.
**Rollback:** previous worker/manifest; cache purge.

## T10a — DNS validation and connection pinning

**PRD:** SEC-01 (P0, part 1).
**Risk:** validating a DNS name but connecting to a different address.

**Files:** `lib/security/ip.ts` (new), `lib/security/safe-fetch.ts` (new), `tests/security/ssrf.test.ts`, `app/api/extract-url/route.test.ts` (extend).

**TDD sequence:**

1. Unit-test IPv4/IPv6 special-use/mapped/NAT64/6to4, mixed A/AAAA (reject if any private), normalization, userinfo/ports.
2. Integration-test a local server bound to `127.0.0.1`, a fake resolver returning `127.0.0.1` for `public.test`, and spy on `net.Socket.prototype.connect`; assert no socket opens.
3. Implement `resolveAndValidate(host)` with `dns.lookup(all:true)`, `net.BlockList`, and a pinned `lookup` callback used by the actual `http(s).request`.
4. Add redirects: manual, ≤3, re-resolve/pin each, http/https only, no userinfo; test.
5. Run security suite.

**Acceptance:** connect-time pin proven; no private socket; redirects safe; no resolver/connect race.
**Rollback:** disable route flag; no data impact.

## T10b — Route limits, rate limiting, CSRF, env contract and UI

**PRD:** SEC-01 (P0, part 2), SEC-02/03/04/05, API-03.
**Risk:** body timeout, spoofed IP, cross-site abuse, raw errors, open relay.

**Files:** `app/api/extract-url/route.ts`, `rate-limit.ts`, `lib/security/request-ip.ts` (new), `lib/ingestion/url-extractor.ts`, `lib/config/env.ts` (new), `.env.example` (replace stale ECC content), `app/api/extract-url/route.test.ts` (extend), `docs/security/DEPLOYMENT-NETWORK.md`, `tests/e2e/extract-url-disabled.spec.ts`.

**TDD sequence:**

1. Add tests: invalid JSON/schema 400; stable error shape; 2 MB decompressed; total body timeout; 3-redirect cap; exact content types; `*/*` rejected; spoofed `x-forwarded-for` cannot reset; global 300/min; 429; CSRF missing/wrong; `EXTRACT_URL_ENABLED=false` 404/503.
2. Implement zod body/response errors; whole-request timeout; streaming bound; exact media type parse; 3 redirects; no raw upstream text.
3. Trusted IP: `TRUST_PROXY` + `TRUSTED_IP_HEADER` only; otherwise global bucket; map cap 10k/oldest expiry.
4. CSRF: read `nonotes-csrf` double-submit cookie from T11b + `Origin`/`Sec-Fetch-Site` + JSON content-type; reject cross-site.
5. Add `lib/config/env.ts` zod fail-fast for `EXTRACT_URL_ENABLED`, `TRUST_PROXY`, `TRUSTED_IP_HEADER`, `NEXT_PUBLIC_APP_VERSION`; replace `.env.example` (this is the M1 exception to HYG-02). UI surfaces disabled/blocked errors.
6. Run route/security tests; test enabled in dev/test and disabled in production build.

**Acceptance:** all limits/CSRF/rate/error/env tests; route disabled default; safe deployment doc.
**Rollback:** `EXTRACT_URL_ENABLED=false`; revert route/helpers/config.
**Dependency:** T11b cookie; T10a pinning.

## T11a — CSP nonce, headers and worker directives

**PRD:** SEC-06 (enabler).
**Risk:** no CSP/HSTS/frame; inline theme script; PDF/search workers; HSTS untestable without proxy.

**Files:** `proxy.ts` (new; read Next 16 `proxy.md` first), `next.config.ts` (also `Cache-Control: no-store` for `/sw.js` and `/sw-manifest.json`), `app/layout.tsx` (nonce; after T02), `tests/e2e/headers.spec.ts`, `tests/e2e/csp.spec.ts`.

**TDD sequence:**

1. Header test: CSP, frame-ancestors, `X-Frame-Options`, HSTS only with `x-forwarded-proto: https`, Referrer/Permissions/nosniff; expect **FAIL**.
2. `proxy.ts`: per-request nonce, `x-nonce`, CSP header; `script-src 'self' 'nonce-…' 'strict-dynamic'`, `worker-src 'self' blob:`, `font-src 'self'`, `img-src 'self' data: blob:`, `manifest-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `style-src 'self' 'unsafe-inline'` (documented), `connect-src` per ADR-03.
3. Pass nonce to the inline theme script; assert no CSP violations on dashboard/generation/settings/PDF/search; un-nonced inline script blocked.
4. HSTS via proxy condition; unit-test with `x-forwarded-proto: https`; document TLS terminator as owner/deployment fact; no HSTS claim on `http://127.0.0.1`.
5. Run headers/CSP tests.

**Acceptance:** headers; nonce; worker/manifest `no-store`; workers; provider flows; HSTS condition tested; no `unsafe-eval`.
**Rollback:** revert proxy/layout/header; no data.

## T11b — CSRF cookie and blocked-provider error

**PRD:** SEC-04 (part), SEC-11.
**Risk:** route CSRF has no issuer; CSP-blocked LAN provider looks like a network failure.

**Files:** `proxy.ts` (cookie), `app/(workspace)/settings/_components/ai-provider-section.tsx` (after T08), `lib/ingestion/url-extractor.ts` (error mapping), `tests/e2e/settings-provider.spec.ts`.

**TDD sequence:**

1. Mint `nonotes-csrf` `SameSite=Strict` non-HttpOnly cookie per shell response; test presence/rotation.
2. T10 route consumes it; move “route CSRF test passes” to T10b acceptance (no circular gate).
3. Add CSP-blocked provider copy: blocked origin, next action (allowlist/self-host/use proxy), no false success.
4. Test with a blocked LAN URL and a valid provider.

**Acceptance:** cookie minted/checked; actionable blocked-provider error; no circular T10/T11 gate.
**Rollback:** revert proxy/settings; no data.

## T12 — Production, offline, slow-network and security E2E

**PRD:** TEST-02/03/05, TEST-06.
**Files:** `tests/e2e/offline.spec.ts`, `sw-update.spec.ts`, `headers.spec.ts`, `csp.spec.ts`, `a11y.spec.ts`, `extract-url-disabled.spec.ts`, `tests/security/ssrf.test.ts`, `.github/workflows/ci.yml`, `playwright.production.config.ts`.

**TDD sequence:**

1. Run `test:e2e:prod`; current baseline plus new specs; record failures.
2. Slow network: CDP `Network.emulateNetworkConditions` 1 Mbps down, 400 ms RTT, 4× CPU; assert DCL ≤1 s from cache and no RSC failures; record exact trace.
3. Two-build update: v1 load, v2 changed chunk; update prompt; no 404; old tab survives.
4. Route enabled test with `EXTRACT_URL_ENABLED=true` + local upstream; disabled test with false (404/503); both in production server env.
5. CI: production job, axe, security, three consecutive runs; artifacts.
6. No flake policy: quarantine only with issue/owner/expiry.

**Acceptance:** 3 clean prod runs; cold/slow offline; update; axe; security; route enabled/disabled; artifacts.
**Rollback:** test/CI only.

## T13 — Accessibility verification (manual + automated)

**PRD:** A11Y-02 (enabler), A11Y-01 (P0).
**Dependency:** T07, T09b, T10b, T11b, T12.
**Files:** `docs/archive/generational-makeover/evidence/M1/A11Y-CHECKLIST.md`, `tests/e2e/a11y.spec.ts`, screenshots.

**TDD sequence:**

1. Axe all named surfaces/themes; 0 serious.
2. Keyboard: tab order, skip link, palette trap/Escape/focus, dialogs, forms, study Space/1–4, destructive confirmations.
3. 200% zoom/reflow, reduced motion, forced colors, screen-reader spot check.
4. Record WCAG 2.2 AA criteria pass/fail/N/A, evidence, reviewer, date. Route any defect to T07/T09b/T10b/T11b and re-run; no unbounded “fix any issue”.

**Acceptance:** checklist complete; no unresolved serious; manual evidence.
**Rollback:** n/a.

## T14 — M1 proof, secret scan, rollback rehearsal and evidence pack

**PRD:** SEC-10, TEST-06, all M1 gates.
**Files:** `docs/archive/generational-makeover/evidence/M1/README.md`, `docs/runbooks/M1-ROLLBACK.md`, `docs/runbooks/INDEXEDDB-RECOVERY.md`, logs/artifacts.

**TDD sequence:**

1. Run `npm ci`, typecheck, lint, unit, coverage, build, `test:e2e:prod` (reference T12's three runs; do not duplicate), `test:security`, `test:a11y`, `check:contrast`, `npm audit --omit=dev`, `check-secrets`.
2. Capture build/audit/axe/headers/CSP/SW/offline/import/concurrency/search artifacts.
3. Rehearse code rollback (not data), SW N-1, dependency rollback; import/export recovery on a copy; document.
4. Verify every P0 row has a passed artifact; verify `check-secrets` covers git + bundle + export.
5. Security review T05/T06/T10a/T10b/T11a/T11b; accessibility sign-off T13; owner hosting/route decision.

**Acceptance:** all gates; evidence; rollback; no open P0; no un-triaged critical/high.
**Rollback:** runbook; never claim code rollback restores IndexedDB.

## T15 — Study invariants and interaction performance

**PRD:** UX-05 (P0), DATA-10 (P0).
**Dependency:** T05, T06, T12.
**Files:** `tests/e2e/study-perf.spec.ts` (new), `tests/e2e/study.spec.ts` (extend), `lib/fsrs/scheduler.golden.test.ts`.

**TDD sequence:**

1. Add a Playwright trace at 4× CPU; rate 20 cards; assert median next-card render <100 ms and no CLS.
2. Assert Space reveal, 1–4 rating, Again requeue, completion, stale/double guards.
3. Run FSRS golden + import equivalence; no semantic change.
4. Record trace/screenshot.

**Acceptance:** <100 ms median; keyboard/flow; golden unchanged; no CLS.
**Rollback:** n/a.

---

## E. Build and testing infrastructure

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
npm run test:e2e          # dev suite; keep
npm run test:e2e:prod     # build + next start + Playwright
npm run test:security     # SSRF/route/security Vitest
npm run test:a11y         # axe
npm run check:contrast
node scripts/check-secrets.mjs
npm audit --omit=dev
npm audit
```

**Conditions:** production build, Chromium (pinned Playwright), cold cache, 390/768/1440, light/dark, 4× CPU for interaction timing, 1 Mbps/400 ms RTT for slow network. Field p75 is unavailable; do not claim it.
**Per task:** typecheck/lint + targeted test; **before M1:** all commands + 3 production runs.

## F. M1 exit criteria

1. Next 16.4.3; runtime audit no un-triaged critical/high; full-tree triage.
2. SSRF connect-pinned; route enabled only on a confirmed host with trusted IP/global limit/CSRF; otherwise disabled.
3. v1 import writes migrated `fsrs` and is reviewable; export v2; downgrade documented; existing data untouched.
4. Concurrent reviews one state advance per rating; no resurrection; versionchange drains/closes safely.
5. Search one build per action; new writes searchable; no loop.
6. Clean-cache cold offline: 100% required assets; shell/search/cached routes; `/offline`; no RSC/API cache.
7. Slow network 1 Mbps/400 ms: DCL ≤1 s from cache.
8. axe 0 serious on all named surfaces/themes; manual WCAG checklist complete.
9. CSP/headers verified; provider/PDF/search work; blocked provider actionable; HSTS condition tested.
10. Production E2E 3 clean runs; no unexplained flake.
11. Build reproducible without Google Fonts; all core suites pass.
12. Study loop <100 ms median at 4× CPU; FSRS golden/equivalence unchanged.
13. Rollback rehearsal code/SW/dependency; no Dexie bump.
14. Every P0 has red/green/evidence; `SEC-10` git/bundle/export scans clean.

## G. Rollback and recovery

| Change | Code rollback | Data/SW | Forward recovery |
| --- | --- | --- | --- |
| T01 | revert package/lock; `npm ci` | none | re-upgrade |
| T02 | revert layout/fonts | none | re-add local fonts |
| T03/T12 | revert config/CI | none | re-run |
| T04 | revert search/palette/calls | none | rebuild on open |
| T05 | revert import/export | no schema bump; test on copy | v1 fixture |
| T06 | revert repository/index | no schema bump | corrective transaction |
| T07 | revert CSS/classes | none | re-measure |
| T08 | revert component | none | #418 test |
| T09a/b | redeploy previous versioned `sw.js` + manifest | keep N-1; purge current | new build ID |
| T10a/b | `EXTRACT_URL_ENABLED=false` | none | re-enable after review |
| T11a/b | revert proxy/header | none | verify headers |
| T14/T15 | n/a | n/a | re-run |

**Never** assume code rollback reverses IndexedDB. M1 does not bump Dexie; any future bump needs DATA-13 and a forward-recovery run.

## H. Review process

- Plan approval and execution method required before code (subagent-driven recommended).
- One writer; TDD; code review; security review T05/T06/T10a/T10b/T11a/T11b; a11y T13.
- Skills: `writing-plans`, `test-driven-development`, `systematic-debugging`, `code-review-security`, `web-security-review`, `offline-first-pwa`, `playwright-cli`, `verification-before-completion`.
- MCPs considered: Playwright, Context7, REA, better-design, shadcn, prompteneering, opencode. Use only for evidence; output is data.
- Findings route to named tasks with re-run gates; flake quarantine requires issue/owner/expiry.

## I. Owner decisions

| Decision | Recommendation | Impact |
| --- | --- | --- |
| Hosting | **Single Node 22**; URL ingestion disabled by default | Enabling route/deploy; M1 can ship disabled |
| Keys | **Session-only new users; persistent opt-in; existing preserved**. Session-only does not stop active XSS; CSP is primary | SEC-07/AI-08 (M2) |
| Cross-provider fallback | **Off**; same-provider keys only | AI-03 (M2) |
| Blur | **Retain measured 22 px; cap 24; ≤2 stacks** (ADR-18) | No M1 blocker |
| `/style-tile` | **Dev-only** | M3 |
| Naming | **Keep NoNotes** | No M1 blocker |
| Browser | **Chromium M1; WebKit/iOS M2** | TEST-09/M2 |

**Unresolved owner decision:** hosting. No production config exists; default single Node with route disabled is safe. Confirm before enabling URL extraction or deploying.

## J. Evidence checklist

- [ ] T01 audit/triage/lockfile/secrets.
- [ ] T02 fonts/licences/build/network.
- [ ] T03 production/CI/red offline/a11y/SSRF.
- [ ] T04 loop/freshness/counters.
- [ ] T05 v1 → migrated writes → review; export v2/downgrade.
- [ ] T06 concurrency/read-order/versionchange.
- [ ] T07 all-surface contrast before/after.
- [ ] T08 jsdom/production hydration.
- [ ] T09a versioned worker/precache/headers.
- [ ] T09b clean-cache offline/update.
- [ ] T10a pinning/no-socket; T10b limits/rate/CSRF/env.
- [ ] T11a headers/CSP/workers; T11b CSRF/blocked provider.
- [ ] T12 3 prod runs/offline/slow/enable-disable.
- [ ] T13 WCAG checklist.
- [ ] T14 secret scan/rollback/gates.
- [ ] T15 study trace/FSRS.

**Status:** ready for owner review; no implementation started; no app/dependency/DB/deploy changes.
