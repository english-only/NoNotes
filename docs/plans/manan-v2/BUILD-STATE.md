# Manan v2 — build state

**Status:** second hardening pass complete, pending owner review and hosted credential/configuration checks (17 Dec 2026).
**Source of truth:** `docs/plans/manan-v2/SPEC.md` · review summary `SUMMARY.html`.
**Branch:** `manan/v1` · committed locally in logical commits per owner instruction (`c11e3c5` → `c439b42`, plus follow-up perf/docs commits); **not pushed, not deployed, no spend**.

## Non-negotiables observed

- Pre-existing dirty v1 work was committed rather than reset or discarded; no `reset`, `clean`, `stash`, force-push, deploy or spend.
- Deep Indigo, light-only; no dark theme. No NESA research/content expansion and no generated landing video this phase (Phase 4, last).
- Hosted services have no credentials in this environment. Real Supabase/Stripe/AI adapters and SQL migrations were built, with a clearly labelled local/demo fallback. No live provider/Stripe/Supabase call was claimed.
- No secret was written to source, fixtures, docs, bundles or test output. `.env.example` contains names with empty values only.

## Workstreams delivered

| # | Workstream | Status | Main paths |
| --- | --- | --- | --- |
| 1 | Foundation: routing move (`/` public, `/today` workspace), Deep Indigo light-only tokens, motion primitives, dependencies | Done | `app/globals.css`, `app/layout.tsx`, `app/(workspace)/today/**`, `lib/motion.ts`, `lib/theme.ts`, `scripts/checks/**`, `proxy.ts` |
| 2 | Marketing site: landing, pricing, subjects, subject pages, legal drafts, help + 5 help guides, install, metadata/OG/sitemap/robots | Done | `app/(marketing)/**`, `components/marketing/**`, `app/sitemap.ts`, `app/robots.ts`, `app/opengraph-image.tsx` |
| 3 | Hosted foundation: Supabase schema/RLS migrations, auth adapter/forms, billing/credits, Stripe routes, health | Done (live unverified) | `lib/auth/**`, `lib/db/hosted/**`, `lib/billing/**`, `app/(auth)/**`, `app/auth/**`, `app/api/stripe/**`, `app/api/account/**`, `app/api/health/**`, `supabase/**`, `vercel.json` |
| 4 | AI gateway + agent tools: two-model registry, server prompts, credit preflight/streaming, allowlist, audit, confirmations | Done (live unverified) | `lib/ai/**`, `lib/agent/**`, `app/api/ai/**` |
| 5 | Workspace shell, persistent agent drawer, Today, `/agent`, `/billing`, `/account` | Done | `components/layout/**`, `components/agent/**`, `app/(workspace)/**` |
| 6 | Insights metric detail (lazy ECharts + table), settings light-only sections, billing/account UI | Done | `app/(workspace)/insights/**`, `app/(workspace)/settings/**`, `lib/insights/**` |
| 7 | Hosted durability + uploads: durable Supabase ledger RPCs, durable Stripe webhook store, signed uploads + magic bytes, Stripe payment validation, chat role/token/CSRF hardening | Done (live unverified) | `lib/billing/hosted-*.ts`, `lib/storage/**`, `app/api/uploads/**`, `app/api/ai/chat/**`, `app/api/stripe/webhook/**` |
| 8 | Security hardening: agent tool route credits/CSRF/audit/durable confirmations; RLS same-owner parent checks; BYOK enforcement/caps/minimal prompt; Gemini header key; PBKDF2 vault; removed unused `@google/genai` | Done (hosted paths mocked) | `lib/agent/**`, `lib/ai/**`, `lib/tutor/**`, `supabase/**`, `package.json`, call sites |
| 9 | QA fixes: mobile focus traps, `/billing` axe, auth error summary/skip link/headings, Today tabs/layout stability/LCP, Sparkles/checkmark/left-stripe removal, 12px minimum labels, touch targets | Done | auth, billing, today, marketing header, agent drawer, workspace surfaces, `app/globals.css` |
| 10 | Calibration harness (L10), v2 E2E specs, PWA manifest shortcuts/screenshots, docs sync | Done / live calibration unrun | `tests/marking/**`, `lib/practice/calibration.ts`, `scripts/marking/**`, `tests/e2e/v2-*.spec.ts`, `public/manifest.json`, `docs/plans/manan-v2/**` |
| 11 | Hosted workspace repositories + offline review outbox: `createHostedRepositories` with mappers and 27 mock-Supabase tests; IndexedDB outbox, idempotent review replay RPC client, online flush component, review grading wired to hosted/outbox path while Dexie remains local/demo | Done (live Supabase unverified; partial cutover) | `lib/db/hosted/repositories.ts`, `mappers.ts`, `lib/offline/**`, `components/offline-outbox-sync.tsx`, `app/(workspace)/review/_components/review-flow.tsx` |
| 12 | Durable AI runtime: `consume_rate_limit`, `reserve_ai_run`, `complete_ai_run` RPCs; hosted rate-limit and run adapters; chat idempotent replay/in-progress/completion/raw audit; tools/confirm durable limiters | Done (live Supabase unverified; tool handlers still demo adapters) | `supabase/migrations/0002_runtime_durability.sql`, `lib/ai/hosted-*.ts`, `app/api/ai/**` |
| 13 | Server auth hook + optional CAPTCHA: `before_user_created` enforces DOB/age/guardian consent and disposable-domain block; config hook enabled; optional Turnstile widget/token flow + CSP when site key configured | Done (SQL verified in Postgres+pgTAP; live hosted auth unverified) | `supabase/migrations/0003_auth_hooks.sql`, `supabase/config.toml`, `lib/auth/**`, `app/(auth)/**`, `proxy.ts` |
| 14 | Reproducible Docker verification for pgTAP and WebKit; ECharts named-import lazy renderer; local workspace lazy-import kept hosted repo out of local initial bundles | Done | `scripts/checks/run-rls-docker.sh`, `scripts/checks/pgtap/**`, `scripts/checks/run-e2e-webkit-docker.sh`, `app/(workspace)/insights/_components/echarts-renderer.ts`, `components/offline-outbox-sync.tsx` |
| 15 | NESA curriculum research/expansion + final landing video/media | **Not started (Phase 4, last)** | — |

## Acceptance evidence (commands actually run)

### Code and data gates

| Command | Result |
| --- | --- |
| `npm run typecheck` | **Pass** — exit 0, no output |
| `npm run lint` | **Pass** — exit 0, no output |
| `npm test` | **Pass** — **128 files, 956 tests passed** |
| `npm run test:coverage` | **Pass** — thresholds enforced (ratchet: lines 55, functions 47, branches 47, statements 54). Measured: statements **64.79%**, branches **55.25%**, functions **59.29%**, lines **66.75%** |
| `npm run check:contrast` | **Pass** — `OK — all pairings meet target.` (light-only identity `#FAF7F0`) |
| `npm run check:fonts` | **Pass** — 4 self-hosted OFL families, **106,772 B / 225,280 B** budget, no `next/font/google` |
| `npm run build` | **Pass** — Next.js 16.4.6 production build; 67 generated pages; postbuild generated `public/sw.js` (96 precache entries at latest build) |
| `npm run test:rls` | **Pass** — Docker Postgres 16 + pgTAP 1.3.2; migrations 0001–0003 applied; **159/159 assertions** pass (27 `auth_hooks_test.sql` + 132 `rls_test.sql`) |
| `npm run test:e2e:prod` | **Pass** — **4/4** production E2E (CSP/security headers, cold-offline fallback shell, CSRF-refused URL extraction, private-URL refusal) |
| `npx playwright test --project=chromium --project=firefox` | **Pass** — **69 passed, 1 skipped** (evidence capture is Chromium-only; skipped on Firefox) |
| `npm run test:e2e:webkit` | **Pass** — **34 passed, 1 skipped** in Playwright Noble Docker container (WebKit system libraries provided by container; no sudo needed) |
| `npm run test:marking` | **UNRUN (exit 2)** — no `DEEPSEEK_API_KEY`; runner prints honest unrun notice and makes no call. Synthetic self-test `node scripts/marking/run-calibration.mjs --recorded tests/marking/predictions.reference.json` → 100% (104/104 marks, 49/49 criteria, 24/24 questions) using reference predictions, **not** live model output. |

### Database / RLS — genuinely executed via Docker harness

- `supabase/migrations/0001_init.sql`: 37 application tables, RLS on every table, `(select auth.uid())` owner policies, catalogue public read, append-only `credit_ledger`, same-owner parent checks for 12 child-FK relationships across 11 tables, SPEC syllabus provenance/status, per-course progress, SPEC plan block fields, closed question/error checks, answer estimate/audit fields, private `user-media` bucket (25 MB; PDF/PNG/JPEG only), service-role ledger RPCs.
- `supabase/migrations/0002_runtime_durability.sql`: `apply_review_log_idempotent`, `consume_rate_limit`, `reserve_ai_run`, `complete_ai_run`, audit-log rate-limit index; grants/service-role-only execution and advisory locks.
- `supabase/migrations/0003_auth_hooks.sql`: `disposable_email_domains` lookup (38th public table, RLS locked) and `hook_before_user_created` auth hook (age/guardian/disposable-domain enforcement, granted only to `supabase_auth_admin`).
- `npm run test:rls` runs in a disposable `manan-pgtap:16` Docker image using `scripts/checks/pgtap/supabase-stubs.sql` (minimal auth/storage/role stubs) and applies all migrations. Real SQL failures were found and fixed by running it (invalid UUID fixture and nested data-modifying CTE). The Supabase CLI `supabase test db` is still unavailable; this harness is a local Postgres 16 + pgTAP proof, not a hosted-Supabase run.
- pgTAP coverage includes: all tables/RLS shape, anon denial, owner CRUD, stranger isolation, forged-parent insert/update probes, ledger append-only, raw response delete, storage bucket limits, RPC privilege/denial tests, review replay idempotency/no-overwrite/cross-user refusal, rate-limit allow/deny/window/buckets, AI run reserve/complete/replay/failed-retry. Auth-hook tests cover privileges, RLS on disposable table, adult/16/under-16 allow paths and DOB/disposable/guardian rejection paths.

### Accessibility, QA and browser spot checks

- Independent QA audit: `/tmp/opencode/qa-audit.md` (62 axe scans; 93 route/viewport runs; 200% reflow; reduced motion; keyboard; screenshots under `/tmp/opencode/qa-shots/`). Baseline found 2 serious issues and design tells; all listed QA items in owned files were fixed and re-checked by the QA fix pass (0 axe violations on `/billing` at 1440/390/360, 0 on `/sign-up`, focus traps held for 20 Tabs forward/backward on mobile agent sheet and mobile marketing menu, Today tabs 44px and Arrow/Home/End working, Today Continue card stable across Note/Sources/Questions, 12px min labels).
- Lead final production spot check after fixes:
  - `/manifest.json` shortcuts `/today,/agent,/practice`; both manifest screenshots return **200 `image/png`** (`/screenshots/today-1280x720.png`, `/screenshots/landing-390x844.png`).
  - `/help/{getting-started,credits-billing,uploads-offline,integrity,account-privacy}` all **200** with expected h1.
  - Axe WCAG 2.2 A/AA at 390 on `/billing`, `/sign-up`, `/today`: **no serious/critical**.
  - Today tabs: `ArrowRight` from Note selects Sources; mobile agent sheet: 25 forward Tabs stayed inside `#agent-drawer`; **no console/page errors** across the check.
- E2E across all three browser engines now passes: Chromium + Firefox on host (69 passed, 1 Chromium-only skip), WebKit in Docker (34 passed, same skip), production E2E 4/4.

### Performance (lab, production build, service worker blocked)

Independent perf audits: `/tmp/opencode/perf-audit.md` (baseline) and latest re-run `/tmp/opencode/perf-results.json` on final build. Final route JS (lead measurement, `encodedBodySize`/gzip, fresh production server, service worker blocked):

| Route | Initial JS gzip | Budget | Status |
| --- | ---: | ---: | --- |
| `/` | **175.1 KiB** | ≤120 KiB (target) | **FAIL** — Next/React shared runtime alone ~128.7 KiB; marketing route-specific ~45.8 KiB (under 120 proxy) |
| `/pricing` | 178.7 KiB | ≤120 (target) | FAIL |
| `/today` | 319.4 KiB | ≤260 KiB | FAIL (lazy OfflineOutboxSync fix removed ~83 KiB regression; baseline shell ~319) |
| `/settings` | 325.7 KiB | ≤260 KiB | FAIL |
| `/insights` | 317.3 KiB | ≤260 KiB | FAIL |
| `/plan` | 323.3 KiB | ≤260 KiB | FAIL |
| `/exams` | 355.8 KiB | ≤260 KiB | FAIL |
| `/practice` | 353.2 KiB | ≤260 KiB | FAIL |

Other measured results:
- **ECharts improvement:** named-import lazy renderer (`echarts-renderer.ts`) reduced metric-detail session JS from ~708.5 KiB gzip in the original audit to **~493.5 KiB script gzip (23 chunks)** in the latest perf run (~139 KiB reduction); ECharts is still **0 requests** on landing, Today, Insights list and initial detail HTML.
- **Pass:** fonts 104.3 KiB ≤ 220 KiB; CLS 0.000 on landing/Today (0.00068 on chart detail); 5k-card Today render data queries and search 1,000 notes ~1.5 ms (pure `searchLibrary` median from baseline audit); route change warm ~28–35 ms; landing unthrottled LCP 404–556 ms and Slow4G 1,252 ms (≤2.0 s in latest run).
- **Lab throttled Today:** latest run under higher host load (load average ~4): unthrottled LCP 608 ms / ready 572 ms; Fast4G ready 2,885 ms / LCP 2,960 ms; Slow4G ready 4,067 ms / LCP 4,140 ms; 5k-card warm ready 300–468 ms. The earlier quieter baseline audit had Fast4G interactive 1,763 ms (pass ≤2.5 s), Slow4G interactive 3,167 ms (fail), 5k-card warm median 151 ms and 5k data query 32.7 ms. Both conditions are recorded rather than cherry-picking; noise/CPU load is a live-lab limitation.
- **User-visible metric:** Today cards render without opacity-0 entrance (QA fix); no claim of budget pass.
- **UNRUN:** 40-page PDF extraction timing (no fixture/harness), first-AI-token timing (no live key), field RUM/p75 CWV (none by design).

### Security audit outcomes

Independent read-only audit: `/tmp/opencode/security-audit.md` (snapshot counts before fixes: 0 Critical, 4 High, 8 Medium, 8 Low). Fixes applied during build:

- **H1** agent tools/confirm: CSRF, 64 KB body caps, balance >0 entitlement (402 on zero), durable service-role `ai_tool_calls` audit (hash only), durable hashed one-time confirmation tokens in `audit_log` (TTL/args/user/tool binding), request signal passed, durable hosted rate limits in tools/confirm. Remaining: real hosted tool services/state behind the allowlist are still demo adapters.
- **H2** BYOK: transport-level enforcement (`lib/ai/byok-client.ts`, `lib/ai/manan-ai.ts`) with UTC-day caps 20 basic chat / 5 single-item marking, denied features fail closed before key/network, minimal client tutor prompt, bulk generation/full-paper/plan suggestion paths locked with honest hosted-credits UI, connector-only presets filtered out.
- **H3** chat route: server-derived role from action only, per-action max-token ceilings (512–8192), CSRF, 1 MB real body cap, durable ledger when hosted, durable run idempotency/replay/completion and hosted rate limiter.
- **H4** removed unused `@google/genai` production dependency (and its MCP SDK/ws/cross-spawn production chain). `npm audit --omit=dev`: **0 critical, 0 high, 1 moderate (`semver`)**; dev tree still has `@modelcontextprotocol/sdk` via `shadcn` only (not runtime).
- **M1/M3/M4/M5/M8** fixed: Stripe paid/AUD/canonical-amount validation + async payment success; AI/tools/confirm CSRF + body caps; same-owner RLS parent checks (12 FK checks) verified by pgTAP; upload magic-byte verification and purge; Gemini key header transport + PBKDF2-SHA-256 210k device-bound vault.
- **M2** hosted AI durability: `ai_runs`/`ai_raw_responses` persistence, cross-instance idempotency and durable rate limits wired via `0002_runtime_durability.sql` + adapters + mocks/RPC tests; real hosted tool services/state remain demo adapters and no live Supabase run exists.
- **M6** server-side auth: `hook_before_user_created` now enforces age/guardian/disposable-domain server-side (verified in Postgres/pgTAP with stubs); optional CAPTCHA wiring exists when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + Supabase captcha config are provided. Still open: hosted project hook/captcha live verification, provider secret, and server-side signup/reset rate-limit configuration.
- **Secrets:** none found in source/fixtures/docs; no `.env` present (only empty `.env.example`). No provider key is `NEXT_PUBLIC_*`. No third-party analytics.

### Remaining open items (not silently claimed done)

1. **Hosted workspace cutover is partial:** hosted repositories + review outbox are implemented and tested with mocked Supabase; review grading switches to hosted/outbox when Supabase is configured and signed in. Other workspace reads/writes still go through local Dexie repositories; undo stays local; full hosted sync/cutover and a hosted-mode global data switch remain.
2. **Hosted AI:** live Supabase RPC calls for `reserve_ai_run`/`complete_ai_run`/`consume_rate_limit` are unverified; agent tool handlers still use in-memory demo stores rather than real hosted services; cross-instance live chat replay only proven by SQL+mock tests.
3. **Hosted auth/CAPTCHA:** hook and CAPTCHA wiring are verified statically/local SQL only; no hosted Supabase project configured or called. Sign-up/reset server-side rate limits, Turnstile site/secret keys, SMTP and real guardian-consent delivery remain hosted configuration work. Legal pages are drafts requiring lawyer review.
4. **Monitoring:** Sentry/alerting not configured; `/api/health` exists.
5. **URL extractor limiter:** in-memory per-instance; trusted proxy/client-IP header configuration needs production review.
6. **External services unverified:** no live Supabase, Stripe or AI provider call was made; hosted paths use injected/mocked clients in tests. Live commands: real Stripe test-mode checkout/webhook, hosted Supabase RPC smoke, `DEEPSEEK_API_KEY=... npm run test:marking`.
7. **Browsers/devices:** Chromium, Firefox and WebKit E2E all pass (WebKit via Docker); real device/assistive-technology checks and manual PWA install/offline drills still unperformed.
8. **Performance budgets:** landing and workspace initial JS budgets fail as measured above; ECharts detail improved but still heavy; lab Today throttled timings vary with host load and miss 2.0 s/2.5 s under Slow4G; PDF/first-token timings unrun.
9. **Phase 4 (last, not started):** NESA syllabus/curriculum research and expansion (interim v1 own-words catalogue remains), final curriculum seed/import, optional Remotion landing video and generated media. No NESA text was copied.
10. **Dependency audit:** one moderate `semver` advisory remains in the production tree; review before launch.

## Definition-of-done status

- [x] P0 surfaces built and unit/component/E2E covered on Chromium, Firefox and WebKit.
- [x] Typecheck, lint, unit tests, coverage, contrast, fonts, build, production E2E pass (actual output above).
- [x] RLS pgTAP suite executed and passing **159/159** in local Docker Postgres 16 + pgTAP (Supabase CLI still unavailable; stubs for auth/storage used).
- [ ] Live Stripe/Supabase/AI checks — unrun (no credentials).
- [x] Stripe webhook signature/idempotency/payment validation contract tests pass with mocks.
- [x] BYOK policy enforced; no key in bundle/log/export/fixtures.
- [ ] Live marking calibration ≥80% — harness and 24 own-words cases exist; live run needs provider key.
- [x] Accessibility axe serious/critical: zero on all audited routes after fixes (Chromium; QA fix pass + lead spot check + a11y E2E on Chromium/Firefox/WebKit).
- [ ] Performance budgets — landing/workspace JS budgets fail as measured; ECharts detail reduced; other budgets pass or unrun as listed.
- [ ] Owner review/approval of this build record.
