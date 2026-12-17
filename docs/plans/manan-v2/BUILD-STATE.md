# Manan v2 — build state

**Status:** build complete, pending owner review and hosted credential/configuration checks (17 Dec 2026).
**Source of truth:** `docs/plans/manan-v2/SPEC.md` · review summary `SUMMARY.html`.
**Branch:** `manan/v1` · **nothing committed, pushed or deployed** · pre-existing dirty work preserved.

## Non-negotiables observed

- Pre-existing dirty v1 work preserved. No `reset`, `clean`, `stash`, commit, push, deploy or spend.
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
| 11 | NESA curriculum research/expansion + final landing video/media | **Not started (Phase 4, last)** | — |

## Acceptance evidence (commands actually run)

### Code and data gates

| Command | Result |
| --- | --- |
| `npm run typecheck` | **Pass** — exit 0, no output |
| `npm run lint` | **Pass** — exit 0, no output |
| `npm test` | **Pass** — **121 files, 873 tests passed** |
| `npm run test:coverage` | **Pass** — thresholds enforced (ratchet: lines 55, functions 47, branches 47, statements 54). Measured: statements **61.79%**, branches **53.48%**, functions **54.91%**, lines **63.35%** |
| `npm run check:contrast` | **Pass** — `OK — all pairings meet target.` (light-only identity `#FAF7F0`) |
| `npm run check:fonts` | **Pass** — 4 self-hosted OFL families, **106,772 B / 225,280 B** budget, no `next/font/google` |
| `npm run build` | **Pass** — Next.js 16.4.6 production build; 67 generated pages; postbuild generated `public/sw.js` with **100 precache entries** |
| `npm run test:e2e:prod` | **Pass** — **4/4** production E2E (CSP/security headers, cold-offline fallback shell, CSRF-refused URL extraction, private-URL refusal) |
| `npm run test:e2e` | **Chromium + Firefox pass; WebKit host-blocked.** **69 passed**, 1 skipped (evidence capture is Chromium-only; skipped on Firefox). All **35** WebKit cases failed at browser launch before running any test: host is missing `libicu74`, `libxml2`, `libflite1` (reported by Playwright). Not app failures; WebKit is **unrun** until `sudo npx playwright install-deps` (or `sudo apt-get install libicu74 libxml2 libflite1`). |
| `npm run test:marking` | **UNRUN (exit 2)** — no `DEEPSEEK_API_KEY`; runner prints honest unrun notice and makes no call. Synthetic self-test `node scripts/marking/run-calibration.mjs --recorded tests/marking/predictions.reference.json` → 100% (104/104 marks, 49/49 criteria, 24/24 questions) using reference predictions, **not** live model output. |
| `npx vitest run ...` targeted security suites | Pass during build (agent tools/confirm 49, billing/ai/stripe/uploads/storage 139, BYOK/AI/practice/tutor/settings/plan 31 files/214 tests, etc.) |

### Database / RLS

- `supabase/migrations/0001_init.sql`: all 37 SPEC §15 tables, RLS on every table, `(select auth.uid())` owner policies, catalogue public read, append-only `credit_ledger`, same-owner parent checks for 12 child FKs, SPEC syllabus provenance/status, per-course progress, SPEC plan block fields, closed question/error checks, answer estimate/audit fields, private `user-media` bucket (25 MB; PDF/PNG/JPEG only), service-role-only ledger RPCs (`credit_ledger_balance`, `credit_ledger_hold`, `credit_ledger_settle`, `credit_ledger_refund`, `credit_ledger_grant`).
- `supabase/tests/rls_test.sql`: **91 assertions** (table/RLS shape, anon denial, owner CRUD, stranger isolation, forged-parent inserts/updates, ledger append-only, raw response delete, RPC privilege checks, storage bucket limits).
- **UNRUN:** `supabase test db` — no Supabase CLI/psql/pgTAP runtime in this environment. SQL was verified by static review/count only; no hosted project was touched.

### Accessibility, QA and browser spot checks

- Independent QA audit: `/tmp/opencode/qa-audit.md` (62 axe scans; 93 route/viewport runs; 200% reflow; reduced motion; keyboard; screenshots under `/tmp/opencode/qa-shots/`). Baseline found 2 serious issues and design tells; all listed QA items in owned files were fixed and re-checked by the QA fix pass (0 axe violations on `/billing` at 1440/390/360, 0 on `/sign-up`, focus traps held for 20 Tabs forward/backward on mobile agent sheet and mobile marketing menu, Today tabs 44px and Arrow/Home/End working, Today Continue card stable across Note/Sources/Questions, 12px min labels).
- Lead final production spot check after fixes:
  - `/manifest.json` shortcuts `/today,/agent,/practice`; both manifest screenshots return **200 `image/png`** (`/screenshots/today-1280x720.png`, `/screenshots/landing-390x844.png`).
  - `/help/{getting-started,credits-billing,uploads-offline,integrity,account-privacy}` all **200** with expected h1.
  - Axe WCAG 2.2 A/AA at 390 on `/billing`, `/sign-up`, `/today`: **no serious/critical**.
  - Today tabs: `ArrowRight` from Note selects Sources; mobile agent sheet: 25 forward Tabs stayed inside `#agent-drawer`; **no console/page errors** across the check.
- Existing `a11y.spec.ts` (Chromium + Firefox), `keyboard-zoom.spec.ts`, `manan.spec.ts`, `evidence.spec.ts` and new `v2-*.spec.ts` (marketing 8, auth 6, workspace 8) pass on Chromium and Firefox.

### Performance (lab, production build, service worker blocked)

Independent perf audit (pre-QA-fix baseline): `/tmp/opencode/perf-audit.md`. Lead final-build route JS measurement (fresh prod server, gzip `encodedBodySize`):

| Route | Initial JS gzip | Budget | Status |
| --- | ---: | ---: | --- |
| `/` | **175.1 KiB** | ≤120 KiB (target) | **FAIL** — next/React shared runtime alone is ~128.7 KiB; marketing route-specific JS ~45.8 KiB (under 120 proxy) |
| `/pricing` | 178.7 KiB | ≤120 (target) | FAIL |
| `/today` | 318.7 KiB | ≤260 KiB | FAIL |
| `/settings` | 325.1 KiB | ≤260 KiB | FAIL |
| `/insights` | 316.6 KiB | ≤260 KiB | FAIL |
| `/plan` | 322.6 KiB | ≤260 KiB | FAIL |
| `/exams` | 355.1 KiB | ≤260 KiB | FAIL |
| `/practice` | 352.5 KiB | ≤260 KiB | FAIL |

Other measured results from the audit:
- **Pass:** fonts 104.3 KiB ≤ 220 KiB; CLS 0.000 on landing/Today; ECharts **0 requests** on `/`, Today, Insights list and initial metric detail (lazy-mounted only when a detail chart has enough data, adds ~389.6 KiB gzip on mount); 5,000-card Today warm render 151 ms median (≤300 ms); search 1,000 notes 1.47 ms median (≤100 ms); route change 28–35 ms warm (≤150 ms); landing LCP 88–104 ms unthrottled and 1,024 ms Slow4G (≤2.0 s).
- **Lab throttled Today (pre-fix baseline):** Fast4G interactive 1,763 ms (≤2.5 s, pass); Slow4G interactive 3,167 ms (fail) and LCP 3,556 ms (fail). QA fix removed the opacity-0 entrance from the proposal/Next Action cards (the prior LCP element); final throttled Core Web Vitals were **not re-measured** after that change.
- **UNRUN:** 40-page PDF extraction timing (no fixture/harness), first-AI-token timing (no live key), field RUM/p75 CWV (none by design).

### Security audit outcomes

Independent read-only audit: `/tmp/opencode/security-audit.md` (snapshot counts before fixes: 0 Critical, 4 High, 8 Medium, 8 Low). Fixes applied during build:

- **H1** agent tools/confirm: CSRF, 64 KB body caps, balance >0 entitlement (402 on zero), durable service-role `ai_tool_calls` audit (hash only), durable hashed one-time confirmation tokens in `audit_log` (TTL/args/user/tool binding), request signal passed. Remaining: real hosted tool services/state behind the allowlist are still demo adapters.
- **H2** BYOK: transport-level enforcement (`lib/ai/byok-client.ts`, `lib/ai/manan-ai.ts`) with UTC-day caps 20 basic chat / 5 single-item marking, denied features fail closed before key/network, minimal client tutor prompt, bulk generation/full-paper/plan suggestion paths locked with honest hosted-credits UI, connector-only presets filtered out.
- **H3** chat route: server-derived role from action only, per-action max-token ceilings (512–8192), CSRF, 1 MB real body cap, durable ledger when hosted.
- **H4** removed unused `@google/genai` production dependency (and its MCP SDK/ws/cross-spawn production chain). `npm audit --omit=dev`: **0 critical, 0 high, 1 moderate (`semver`)**; dev tree still has `@modelcontextprotocol/sdk` via `shadcn` only (not runtime).
- **M1/M3/M4/M5/M8** fixed: Stripe paid/AUD/canonical-amount validation + async payment success; AI/tools/confirm CSRF + body caps; same-owner RLS parent checks (12 FKs); upload magic-byte verification and purge; Gemini key header transport + PBKDF2-SHA-256 210k device-bound vault.
- **Secrets:** none found in source/fixtures/docs; no `.env` present (only empty `.env.example`). No provider key is `NEXT_PUBLIC_*`. No third-party analytics.

### Remaining open items (not silently claimed done)

1. **Hosted domain cutover:** workspace data still persists through v1 Dexie repositories in local/demo mode; full hosted repositories/RLS-backed workspace sync and offline review outbox are not wired. Hosted auth/billing/gateway/uploads/account routes exist and use real adapters when configured.
2. **Hosted AI durability/observability:** `ai_runs`/`ai_raw_responses` persistence, cross-instance chat idempotency, shared rate-limit store and real hosted tool services are not wired yet (ledger, `ai_tool_calls` audit and confirmation tokens are durable when hosted).
3. **Auth hardening pre-launch:** server-side Supabase Auth hook for age/guardian enforcement, captcha/Turnstile, disposable-domain block and sign-up/reset rate limits are not configured/tested against a hosted project. Legal pages are drafts requiring lawyer review; support contact is pre-launch.
4. **Monitoring:** Sentry/alerting not configured; `/api/health` exists.
5. **URL extractor limiter:** in-memory per-instance; trusted proxy/client-IP header configuration needs production review.
6. **External services unverified:** no live Supabase, Stripe or AI provider call was made; all hosted paths use injected/mocked clients in tests. Live commands: `supabase test db`, real Stripe test-mode checkout/webhook, `DEEPSEEK_API_KEY=... npm run test:marking`.
7. **Browsers/devices:** WebKit unrun due host libs (`sudo npx playwright install-deps`); real device/assistive-technology checks not performed.
8. **Performance budgets:** landing and workspace initial JS budgets fail as measured above; final throttled Today CWV not re-measured; PDF/first-token timings unrun.
9. **Phase 4 (last, not started):** NESA syllabus/curriculum research and expansion (interim v1 own-words catalogue remains), final curriculum seed/import, optional Remotion landing video and generated media. No NESA text was copied.
10. **Dependency audit:** one moderate `semver` advisory remains in the production tree; review before launch.

## Definition-of-done status

- [x] P0 surfaces built and unit/component/E2E covered on Chromium + Firefox.
- [x] Typecheck, lint, unit tests, coverage, contrast, fonts, build, production E2E pass (actual output above).
- [ ] RLS pgTAP run — unrun (no Supabase CLI/local stack).
- [ ] Live Stripe/Supabase/AI checks — unrun (no credentials).
- [x] Stripe webhook signature/idempotency and payment-validation contract tests pass with mocks.
- [x] BYOK policy enforced; no key in bundle/log/export/fixtures.
- [ ] Live marking calibration ≥80% — harness and 24 own-words cases exist; live run needs provider key.
- [x] Accessibility axe serious/critical: zero on all audited routes after fixes (Chromium; QA fix pass + lead spot check + a11y E2E on Chromium/Firefox).
- [ ] Performance budgets — JS budgets fail as measured; other budgets pass or unrun as listed.
- [ ] Owner review/approval of this build record.
