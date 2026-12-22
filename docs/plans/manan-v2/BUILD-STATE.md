# Manan v2 — build state

**Status:** fourth hardening pass complete, pending owner review, hosted credentials, one landing performance-budget decision and Phase 4 start (17 Dec 2026).
**Source of truth:** `docs/plans/manan-v2/SPEC.md` · review summary `SUMMARY.html`.
**Branch:** `manan/v1` · commits through `7bf592f` (hosted facade, bundle cuts, atomic writes, hosted blobs/account APIs) · **not pushed, not deployed, no spend**.

## Documentation maintenance (19 Dec 2026)

The repository was restructured so that all application source lives under `src/`: routes in
`src/app/`, per-domain modules in `src/features/<domain>/{components,services}` (17 modules),
shared primitives in `src/components/{ui,layout,shared,system}`, infrastructure in `src/lib/**`,
plus `src/hooks`, `src/utils` and `src/styles`. `components/ui/` moved to `src/components/ui/`,
`lib/db/` to `src/lib/database/`, and the eight shadcn primitives became source-owned Base UI
primitives with no registry, CLI or `shadcn/tailwind.css` layer.

Every path reference in this folder was repointed to match. The gate results below were
recorded before that move and were re-verified afterwards: typecheck 0 errors, lint 0,
**142 files / 1,074 tests**, build success (60 routes, 128 precache entries), production E2E
4/4. Nothing about the product changed — only file locations and import paths.

## Non-negotiables observed

- Pre-existing dirty v1 work was committed rather than reset or discarded; no `reset`, `clean`, `stash`, force-push, deploy or spend.
- Deep Indigo, light-only; no dark theme. No NESA research/content expansion and no generated landing video this phase (Phase 4, last).
- Hosted services have no credentials in this environment. Real Supabase/Stripe/AI adapters and SQL migrations exist, with a clearly labelled local/demo fallback. No live provider/Stripe/Supabase call was claimed.
- No secret was written to source, fixtures, docs, bundles or test output. `.env.example` contains names with empty values only.

## Workstreams delivered

| # | Workstream | Status | Main paths |
| --- | --- | --- | --- |
| 1 | Foundation: routing move (`/` public, `/today` workspace), Deep Indigo light-only tokens, motion primitives, dependencies | Done | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(workspace)/today/**`, `src/lib/motion.ts`, `src/lib/theme.ts`, `scripts/checks/**`, `src/proxy.ts` |
| 2 | Marketing site + auth: landing, pricing, subjects, legal, help + guides, install, metadata/OG/sitemap/robots, auth forms, optional Turnstile, native portal mobile menu | Done | `src/app/(marketing)/**`, `src/features/marketing/components/**`, `src/app/(auth)/**`, `src/lib/auth/**` |
| 3 | Hosted foundation: Supabase schema/RLS + runtime/auth-hook migrations, billing/credits, Stripe, uploads, account, health | Done (live unverified) | `supabase/**`, `src/lib/billing/**`, `src/lib/storage/**`, `src/app/api/stripe/**`, `src/app/api/uploads/**`, `src/app/api/account/**`, `src/app/api/health/**` |
| 4 | AI gateway + agent tools: two-model registry, server prompts, credit preflight/streaming, durable runs/rate limits, allowlist, audit, confirmations, BYOK policy | Done (live unverified) | `src/lib/ai/**`, `src/features/agent/services/**`, `src/app/api/ai/**` |
| 5 | Workspace: Today, Courses, Library, Review, Practice, Exams, Agent drawer, Plan, Insights, Settings, Billing, Account, Welcome | Done | `src/app/(workspace)/**`, `src/components/**`, `src/lib/domain|exams|library|plan|practice|review|insights|tutor/**` |
| 6 | Hosted repository layer + offline review outbox: `createHostedRepositories`/mappers, active-backend resolver, facade over Dexie local implementation, hosted topics/undo/attempt helpers, outbox queue and idempotent replay; workspace + undo/exam/plan/review-source paths wired through facade; duplicate/non-atomic hosted write paths replaced by `0004_atomic_writes.sql` RPCs (note save/revisions, source+chunks, course delete fan-out, answer override, undo) | Done (live Supabase unverified) | `src/lib/database/hosted/**`, `supabase/migrations/0004_atomic_writes.sql`, `src/lib/database/manan/repositories.ts` facade + `local-repositories.ts`, `src/lib/database/active-backend.ts`, `src/lib/offline/**`, `src/features/exams/services/store.ts`, `src/features/plan/services/store.ts`, `src/features/review/services/undo.ts`, `src/features/review/services/sources.ts` |
| 6b | Hosted media/account gaps: browser blob upload/download, `/api/uploads/download`, hosted export with media base64, hosted v2 import (strict safe-table allowlist, user_id forcing, referential validation, media magic bytes/cleanup), hosted delete-all study content (keeps account/billing), hosted `saveAiRawResponse` route; Data settings wires hosted endpoints with local fallback | Done (live Supabase unverified; import/replace not one cross-storage transaction) | `src/lib/storage/browser.ts`, `src/app/api/uploads/download/**`, `src/lib/database/hosted/{blobs,ai-raw,account-data}.ts`, `src/lib/auth/{account,account-import,account-data}.ts`, `src/app/api/account/{export,import,data/delete}/**`, `src/app/api/ai/raw/**`, `src/lib/database/manan/repositories.ts` facade, `src/features/settings/components/data-*.tsx` |
| 7 | Server auth hooks + optional CAPTCHA: `0003_auth_hooks.sql` age/guardian/disposable-domain hook; config enabled; Turnstile widget/token flow + CSP when configured | Done (SQL verified in Postgres+pgTAP; live hosted auth unverified) | `supabase/migrations/0003_auth_hooks.sql`, `supabase/config.toml`, `src/lib/auth/captcha.ts`, `src/app/(auth)/**`, `src/proxy.ts` |
| 8 | QA fixes: focus traps, `/billing` axe, auth error summary/skip link/headings, Today tabs/layout stability/LCP, Sparkles/checkmark/left-stripe removal, 12px labels, touch targets | Done | auth, billing, today, agent drawer, workspace surfaces, `src/app/globals.css` |
| 9 | Performance pass: all workspace routes ≤260 KiB gzip; landing reduced to 152.8 KiB; CSS motion replacing initial Framer; lazy drawers/palette/dialogs; ECharts named imports on detail | Done | `src/app/(workspace)/**`, `src/components/layout/**`, `src/components/ui/toast.tsx`, `src/components/shared/search/**`, `src/features/marketing/components/site-header.tsx`, `src/app/globals.css` |
| 10 | Verification harnesses + tests: pgTAP Docker, WebKit Docker, calibration harness (live unrun), v2 E2E, PWA manifest shortcuts/screenshots, docs | Done / live calibration unrun | `scripts/checks/**`, `tests/**`, `public/**`, `docs/plans/manan-v2/**` |
| 11 | NESA curriculum research/expansion + final landing video/media | **Not started (Phase 4, last)** | — |

## Acceptance evidence (commands actually run)

### Code and data gates

| Command | Result |
| --- | --- |
| `npm run typecheck` | **Pass** — exit 0 |
| `npm run lint` | **Pass** — exit 0 |
| `npm test` | **Pass** — **142 files, 1073 tests passed** |
| `npm run test:coverage` | **Pass** — ratchet enforced (lines 55, functions 47, branches 47, statements 54). Measured: statements **65.36%**, branches **56.78%**, functions **59.86%**, lines **67.15%** |
| `npm run check:contrast` | **Pass** — `OK — all pairings meet target.` |
| `npm run check:fonts` | **Pass** — 4 self-hosted OFL families, **106,772 B / 225,280 B** budget |
| `npm run build` | **Pass** — Next.js 16.4.6; 67 generated pages; postbuild service worker generated (125 precache assets at latest measured build) |
| `npm run test:rls` | **Pass** — Docker Postgres 16 + pgTAP 1.3.2; migrations 0001–0004 applied; **222/222 assertions** pass (63 atomic-writes + 27 auth-hooks + 132 RLS/runtime) |
| `npm run test:e2e:prod` | **Pass** — **4/4** production security/worker/URL tests |
| `npx playwright test --project=chromium --project=firefox` | **Pass** — **69 passed, 1 skipped** (evidence capture is Chromium-only) |
| `npm run test:e2e:webkit` | **Pass** — **34 passed, 1 skipped** in Playwright Noble Docker container |
| `npm run test:marking` | **UNRUN (exit 2)** — no `DEEPSEEK_API_KEY`; synthetic recorded self-test 100% (reference predictions only, not live model output) |

### Database / RLS — executed via Docker harness

- `0001_init.sql`: 37 application tables, RLS on every table, `(select auth.uid())` owner policies, catalogue public read, append-only `credit_ledger`, same-owner parent checks for 12 child-FK relationships, SPEC syllabus/plan/question/answer fields, private `user-media` (25 MB; PDF/PNG/JPEG), service-role ledger RPCs.
- `0002_runtime_durability.sql`: `apply_review_log_idempotent`, `consume_rate_limit`, `reserve_ai_run`, `complete_ai_run`, rate-limit audit index.
- `0003_auth_hooks.sql`: `disposable_email_domains` lookup (38th public table, RLS locked; 13 domains) and `hook_before_user_created` (DOB/age/guardian/disposable-domain enforcement, granted only to `supabase_auth_admin`).
- `0004_atomic_writes.sql`: `save_note_atomic`, `add_source_atomic`, `delete_course_atomic`, `override_answer_atomic`, `undo_review_log_atomic` (security definer, auth.uid/service_role guard, advisory locks, atomic revision prune, source duplicate + chunks rollback, course delete counts, override + audit rollback, latest-log undo guard/restore). `atomic_writes_test.sql` adds 63 assertions including rollback checks.
- `npm run test:rls` builds `manan-pgtap:16` and runs migrations + both pgTAP files against `scripts/checks/pgtap/supabase-stubs.sql`. Real SQL failures were found and fixed by running it (invalid UUID fixture, nested data-modifying CTE, pgtap privileges for service_role). `supabase test db` CLI remains unavailable; this is local Postgres+pgTAP, not hosted Supabase.

### Accessibility, QA and browser checks

- Independent QA audit (`/tmp/opencode/qa-audit.md`) and QA fix pass: 0 serious/critical axe violations after fixes; focus traps retained; Today tabs 44px + complete ARIA/keyboard; Continue card stable across Note/Sources/Questions; 12px minimum labels; native marketing mobile menu retains portal focus trap, Escape and focus return (lead checked).
- Lead production spot check: manifest shortcuts/screenshots 200; all 5 help topics 200; axe 390 `/billing`, `/sign-up`, `/today` no serious/critical; no console/page errors.
- E2E passes on Chromium, Firefox and WebKit; prod E2E 4/4. One initial WebKit Settings failure was a smooth-scroll race after the About anchor; the test now resets scroll instantly, and the full WebKit rerun passed 34/1 skipped.

### Performance (lab, production build, service worker blocked)

Final measured initial JS gzip (`encodedBodySize`, fresh context per route, seed via `/welcome`):

| Route | Latest | Budget | Status |
| --- | ---: | ---: | --- |
| `/` | **152.8 KiB** | ≤120 KiB (target) | **FAIL** — Next/React shared runtime alone ~128.7 KiB; native mobile menu removed Base UI (~22 KiB saved). Needs owner decision on framework-baseline budget |
| `/pricing` | 156.7 KiB | ≤120 target | FAIL (framework baseline) |
| `/subjects` | 155.9 KiB | ≤120 target | FAIL (framework baseline) |
| `/today` | **253.9 KiB** | ≤260 KiB | **PASS** |
| `/settings` | **259.6 KiB** | ≤260 KiB | **PASS** (tightest; hosted data helpers lazy-loaded) |
| `/insights` | **251.8 KiB** | ≤260 KiB | **PASS** |
| `/plan` | **254.7 KiB** | ≤260 KiB | **PASS** |
| `/exams` | **245.8 KiB** | ≤260 KiB | **PASS** |
| `/practice` | **250.2 KiB** | ≤260 KiB | **PASS** |
| `/review` | **248.6 KiB** | ≤260 KiB | **PASS** |
| `/courses` | **244.2 KiB** | ≤260 KiB | **PASS** |
| `/library` | **246.1 KiB** | ≤260 KiB | **PASS** |
| `/agent` | **242.5 KiB** | ≤260 KiB | **PASS** |
| `/billing` | **245.1 KiB** | ≤260 KiB | **PASS** |
| `/account` | **249.5 KiB** | ≤260 KiB | **PASS** |

- Changes that achieved this: removed Framer Motion from workspace layout/Today/Toasts/review/plan/exams/practice-runner (CSS motion with reduced-motion guards); lazy-loaded AgentDrawer, command palette dialog, mobile More sheet, and all open-only plan/exam/practice/course/library/settings dialogs; route-local pure helpers avoid zod-heavy src/lib imports; PDF parsing imported on file selection; settings About moved server-side; marketing mobile menu replaced Base UI Sheet/Button with a native portal dialog.
- ECharts named-import renderer cut metric-detail session JS from ~708.5 KiB baseline to ~493.5 KiB script gzip; ECharts remains 0 requests on initial routes.
- Fonts/CLS/ECharts-off-landing/search/pass from earlier audits; latest full lab run (under higher host load) recorded in `/tmp/opencode/perf-results.json`: landing LCP 404–556 ms unthrottled / 1252 ms Slow4G; Today unthrottled LCP 608 ms; earlier quieter audit had Fast4G ready 1763 ms / Slow4G 3167 ms and 5k-card warm 151 ms — throttled CWV varies with host load and was not re-measured after final bundle cuts.
- PDF 40-page, first-AI-token and field RUM remain unrun/unavailable.

### Security outcomes

- Security audit (`/tmp/opencode/security-audit.md`, baseline 0 Critical / 4 High / 8 Medium / 8 Low): H1–H4 fixed (tools credits/CSRF/durable audit/confirmations, BYOK enforcement, chat role/token/CSRF/durable runs, removed `@google/genai`); M1/M3/M4/M5/M8 fixed (Stripe paid/AUD/amount + async, CSRF/body caps, same-owner RLS parent checks, upload magic bytes, Gemini header/PBKDF2 vault); M2 durable AI runs/rate limits wired (tool handlers still demo adapters); M6 server auth hook + optional CAPTCHA wiring added (live hosted project still unverified; signup/reset server rate limits unconfigured); M7 URL limiter remains per-instance in-memory.
- `npm audit --omit=dev`: **0 critical, 0 high, 1 moderate (`semver`)**; `shadcn` was removed on 19 Dec 2026, so the MCP SDK is no longer in the tree at all; the remaining moderate is `semver` via `sharp`.
- No secrets found in source/fixtures/docs; no `.env` present (only empty `.env.example`).

### Remaining open items / owner decisions

1. **Landing performance budget decision:** initial JS is 152.8 KiB vs 120 KiB target; Next 16 + React shared root runtime is ~128.7 KiB before any app code. Options: accept the framework baseline / change the landing target to route-specific ≤120 KiB (currently ~24 KiB), or move landing to a separate static architecture. Owner decision required.
2. **Hosted cutover residual gaps:** facade routes all workspace repository reads/writes, undo, exams store, plan store, review source lookup, hosted blobs and `saveAiRawResponse` when configured; hosted export includes media base64, hosted import/delete-all study-content routes exist, and the five multi-step write paths use atomic RPCs. Residual: hosted import/replace is not one cross-storage transaction (sequential row deletes + storage operations + inserts; cleanup best-effort); media sign + upload + complete remains two requests; local demo helpers remain for offline/local mode; no live Supabase smoke test yet.
3. **Live external services and calibration:** no live Supabase/Stripe/AI/CAPTCHA calls (no credentials); `DEEPSEEK_API_KEY` absent so live marking calibration unrun; captcha keys/SMTP/hosted auth rate limits need hosted project configuration.
4. **Monitoring/ops:** Sentry/alerting not configured; `/api/health` exists; URL extractor limiter per-instance and proxy IP header config needs production review.
5. **Phase 4 (last, not started):** NESA syllabus research/expansion, final curriculum seed/import, optional Remotion landing video/media; interim v1 own-words catalogue remains; no NESA text copied.
6. Real-device/assistive-technology checks, manual PWA install/offline drill and lawyer legal review remain outstanding. One moderate `semver` advisory remains.

## Definition-of-done status

- [x] P0 surfaces built and unit/component/E2E covered on Chromium, Firefox and WebKit.
- [x] Typecheck, lint, unit tests, coverage, contrast, fonts, build, production E2E pass.
- [x] RLS pgTAP suite executed and passing **222/222** in local Docker Postgres 16 + pgTAP (migrations 0001–0004).
- [ ] Live Stripe/Supabase/AI/CAPTCHA checks — unrun (no credentials).
- [x] BYOK policy enforced; no key in bundle/log/export/fixtures.
- [ ] Live marking calibration ≥80% — harness exists; live run needs provider key.
- [x] Accessibility axe serious/critical zero after fixes.
- [x] All workspace initial JS ≤260 KiB gzip; landing 152.8 KiB vs 120 KiB framework-baseline decision open.
- [ ] Owner review/approval of this build record.
