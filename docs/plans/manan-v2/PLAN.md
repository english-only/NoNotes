# Manan v2 — Build Plan

**Status:** approved SPEC; core build integrated pending owner review and final gate evidence (17 December 2026). Earlier commits through `6cc73d8`; latest code commits `31d92a6` (atomic writes RPCs) and `7bf592f` (hosted blobs, account export/import/delete-all, AI raw route); this documentation update is pending the lead's commit. Phase 4 (NESA research/expansion and optional landing video) has **not** started. No deployment has been performed or claimed.  
**Authority:** `SPEC.md` §21, §22, §29, §24. Owner review and explicit approval gate every release action.  
**Current state:** Phases 0–3 workstreams are integrated and the lead's latest gates are recorded in `BUILD-STATE.md` (see `TEST_PLAN.md` §2.1 for the summary and `ARCHITECTURE.md` §12 for open gaps). Verified this round: typecheck/lint/contrast/fonts pass; Vitest **142 files/1073 tests**; coverage thresholds pass (statements **65.36%**, branches **56.78%**, functions **59.86%**, lines **67.15%**); build pass (67 pages, postbuild service worker generated); dev E2E Chromium+Firefox 69 passed/1 skipped; WebKit via Playwright Docker (`npm run test:e2e:webkit`) 34 passed/1 skipped; prod E2E 4/4; SQL tests via Docker Postgres 16 + pgTAP 1.3.2 (`npm run test:rls`) **222/222 assertions** across migrations 0001–0004 (63 atomic_writes + 27 auth hook + 132 RLS/runtime, minimal auth/storage stubs). Hosted repository cutover is substantially wired: repository facade (`repositories.ts`) over unchanged Dexie (`local-repositories.ts`) for unconfigured mode, hosted dispatch via `active-backend.ts` when configured/signed in, `HostedAuthRequiredError` when hosted but signed out, `manan:data-changed` refresh, hosted repo extensions and direct-Dexie bypasses rewired, offline outbox cancel-on-undo. Hosted note-image blobs (`/api/uploads/sign|complete|download`; `src/lib/storage/browser.ts`; `src/lib/database/hosted/blobs.ts`; facade `addBlob`/`getBlob` dispatch), hosted account export v2 with base64 media (`/api/account/export`), import (`/api/account/import` + `src/lib/auth/account-import.ts`), delete-all study content/media (`/api/account/data/delete` + `src/lib/auth/account-data.ts`), hosted `saveAiRawResponse` (`/api/ai/raw` + `src/lib/database/hosted/ai-raw.ts`), settings hosted Data controls, and atomic SQL RPCs (`0004_atomic_writes.sql`; hosted `saveNote`/`addSource`/`deleteCourse`/`overrideAnswer`/`undoReviewGrade` call RPCs with no sequential write steps) are implemented. Workspace route JS budgets now pass (all ≤260 KiB: `/today` 253.9, `/settings` 259.6, `/insights` 251.8, `/plan` 254.7, `/exams` 245.8, `/practice` 250.2, `/review` 248.6, `/courses` 244.2, `/library` 246.1, `/agent` 242.5, `/billing` 245.1, `/account` 249.5); landing is 152.8 KiB vs 120 target because the Next/React shared runtime alone is ~128.7 KiB — owner decision required on the framework-baseline budget; earlier throttled Today LCP/readiness misses were not re-measured after the JS pass. **Still open:** hosted import/replace is not a single cross-storage transaction (deletes/storage/inserts sequential, cleanup best-effort); media upload is sign → PUT → complete with cleanup; hosted delete-all deletes tables sequentially; local demo helpers remain used in local mode; hosted `saveAiRawResponse` is service-role only via the route; `updated_at` remains trigger-controlled in live Postgres; no live Supabase smoke test; live Supabase/Stripe/AI provider calls and live marking calibration (`npm run test:marking` still unrun, no provider key); `supabase test db` via CLI; sign-up/reset server rate limits; hosted agent tool services; monitoring; real device/AT and legal review. Phase 4 workstreams remain deferred. This document describes the delivery plan and gates and does not itself claim gate results; evidence belongs in `BUILD-STATE.md` and the final report.

---

## 1 · Hard delivery constraints

- **One writer per file.** Parallel subagents never edit the same module. Worktrees and explicit path ownership are used for independent units.
- **Preserve pre-existing dirty v1 work.** Never `reset --hard`, `clean`, `restore`, `stash` or overwrite unrelated changes.
- **No commit, push, deploy, publish or spend without explicit owner approval.** No production deployment unless asked.
- **No secrets** in source, logs, errors, bundles, fixtures or docs. Hosted tools/MCPs are build-time only, never runtime dependencies.
- **No NESA research/content expansion and no generated landing video this phase.** Both are deferred to Phase 4 (last).
- **Honest evidence.** Every claim is verified by running the check and reading its output. Anything requiring external credentials/services is reported as unrun with the exact command.
- **No code weakening to get green.** Never lower coverage thresholds, skip assertions, add suppressions or delete tests to pass.

---

## 2 · Phases 0–4

### Phase 0 — Foundation

Goal: repository hygiene, hosted foundation, design tokens, auth skeleton and a static landing shell.

- Repo hygiene and feature-first boundaries; preserve v1 pure modules.
- Supabase local config, `supabase/migrations/0001_init.sql`, `supabase/seed` placeholder, `vercel.json` region `syd1`.
- Hosted adapters with local/demo fallback when env absent (`src/lib/auth/**`, `src/lib/database/hosted/**`, `src/lib/billing/**`, `src/app/api/**`).
- Deep Indigo tokens and fonts; light-only; contrast and font gates (`src/app/globals.css`, `scripts/checks/check-contrast.mjs`, `scripts/checks/check-fonts.mjs`).
- Base UI primitives; motion primitives in `src/lib/motion.ts`; marketing motion CSS.
- Route move: `/` public marketing, `/today` workspace; thin route files.
- Auth routes, age gate/guardian consent validation, demo-mode banner.
- Credit ledger skeleton and plan/action constants.
- Static landing skeleton without generated video.
- Test harness and existing unit/component tests kept green.
- **Curriculum rule:** use the existing v1 own-words catalogue as interim data (`src/features/courses/services/curriculum/**`). Do not start new NESA research/expansion or video generation.

**Phase 0 gate:** typecheck, lint, unit tests, contrast, fonts, build; local demo workspace loads at `/` and `/today`; no secrets in bundle.

### Phase 1 — Core surfaces

Goal: the daily workspace and the agent spine.

- Today (briefing, day proposal, one next action, material pane).
- Courses (shelf, add-course picker, cohort resolution, course workspace).
- Library (sources, notes, block editor, revisions, search).
- Sources/uploads (text, Markdown, PDF on-device parse, URL through SSRF-safe route; free trial vs paid quota rules).
- Notes (autosave, 10 block types, image downscale, maths, table, code, callout).
- Credits/BYOK UI and settings (limited BYOK policy; key never leaves browser or enters logs/exports).
- Persistent agent drawer (desktop right drawer 360–560 px, mobile bottom sheet 85dvh, `⌘J`/`Ctrl+J`, context chip, streaming Stop).
- Auth/session wiring for hosted mode; hosted data repositories with RLS and demo fallback.

**Phase 1 gate:** component and E2E coverage for core surfaces; no dead controls; loading/empty/error/offline states; responsive at 360 px and desktop.

### Phase 2 — Study loop and monetisation

Goal: the full loop from notes to marks to plan, plus paid path.

- Review: FSRS 5.4.1 pinned, injected clock, deterministic queue, keyboard 1–4, undo, leech prompt at 8 lapses, offline outbox.
- Practice: MC/short/extended question generation, sessions up to 20, AI marking with rubric/quoted answer/estimate label, self-marking same record shape, closed six error kinds, override audit trail.
- Exams: paper import (PDF/text/structure editor), timed attempt computed from `startedAt` + duration, reload-safe, auto-submit, one submission, results and comparison.
- Plan: week grid, 14-day forecast, spread control, skip destination, backlog, fit; plan never changes card due dates.
- Insights: exactly 13 metrics, windows/denominators, fewer than 5 points = not enough data, ECharts with table fallback, AI insights stored in `ai_runs`.
- Agent tools: server-side allowlist, zod validation, confirmation tokens, audit args hashes, tool limits (max 8 iterations, 20k output tokens, 60 s).
- Billing: Stripe Checkout for Pro monthly/annual and top-ups, Billing Portal, signed idempotent webhook, credit ledger hold/settle/refund, receipts, renewal reminder and two-click cancel copy.
- Settings tabs and account export/delete (typed confirmation, cascade, undo window in UI where specified).

**Phase 2 gate:** E2E for first run, note, review, self-mark, AI mark, exam reload/submit, tutor modes, export/restore, offline day, delete all, agent tool action, credits top-up, plan move, insights; Stripe webhook contract tests; RLS tests where local Supabase is available.

### Phase 3 — Hardening

Goal: prove quality, security, accessibility, performance and recovery.

- Accessibility: WCAG 2.2 AA, axe zero serious/critical, keyboard paths, focus rings, 44 px targets, 200% zoom, reduced motion, table fallbacks, live regions.
- Performance: measure against budgets in §5; optimise only measured bottlenecks.
- Security: RLS test suite per table; SSRF refusal; uploads MIME/magic bytes; prompt injection eval; no key in bundle/log/export; no PII or raw model text in logs; no arbitrary `fetch_url`; rate limits; CSP/CSRF headers.
- Marking calibration: 24-question corpus (Manan-written fixtures, no NESA text), ≥80% of criterion marks within ±1, per-question ≥50%; rerun on any model or prompt change.
- E2E across Chromium/Firefox/WebKit and production-mode E2E (CSP/CSRF/SW/headers).
- Docs accurate: SPEC, SUMMARY, ARCHITECTURE, DATA_MODEL, CURRICULUM, PLAN, DECISIONS, TEST_PLAN, PRIVACY, LANDING; `BUILD-STATE` evidence.
- Deployment prep only; no production deploy without approval.

**Phase 3 gate:** all commands in §5 pass and outputs are recorded; external-service checks explicitly marked run or unrun; no open P0 defects.

### Phase 4 — Last: NESA and video

**Not started.** **Do not start until Phase 3 gates pass and the owner gives the go-ahead.** The interim v1 catalogue and static landing remain shipped in the meantime.

- NESA syllabus/curriculum research, cohort matrix expansion, official source verification and final curriculum seed/import.
- Final landing media: Remotion hero video (optional) and generated/edited subject stills, posters and OG images.
- If Phase 4 slips, ship the core app with the interim v1 catalogue and static/SVG landing media. Never invent NESA data or block core delivery on video.

---

## 3 · Workstreams and ownership map

Disjoint paths per workstream; lead integrates and verifies. This map reflects `SPEC.md` §29.1 and `BUILD-STATE.md`:

| # | Workstream | Owner | Primary files | Gate |
| ---: | --- | --- | --- | --- |
| 1 | Foundation: routing move, tokens, motion, deps | lead | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(workspace)/today/**`, `src/lib/motion.ts`, `src/lib/theme.ts`, `scripts/checks/**`, `src/proxy.ts` | checks + build |
| 2 | Marketing site | marketing subagent | `src/app/(marketing)/**`, `src/features/marketing/components/**`, `public/og/**`, `src/app/sitemap.ts`, `src/app/robots.ts` | budgets, axe, copy rules |
| 3 | Hosted foundation: schema, auth, billing, Stripe, health | backend subagent | `src/lib/auth/**`, `src/lib/database/hosted/**`, `src/lib/billing/**`, `src/app/(auth)/**`, `src/app/auth/**`, `src/app/api/stripe/**`, `src/app/api/health/**`, `supabase/**`, `vercel.json` | schema/RLS tests, webhook tests |
| 4 | AI gateway + agent tools | ai subagent | `src/lib/ai/gateway.ts`, `src/lib/ai/models.ts`, `src/lib/ai/server-prompts.ts`, `src/lib/ai/byok-policy.ts`, `src/features/agent/services/**`, `src/app/api/ai/**`, tests | streaming, credits, injection, tool audit tests |
| 5 | Workspace shell, agent drawer, Today, billing/account/agent pages | workspace subagent | `src/components/layout/**`, `src/features/agent/components/**`, `src/features/agent/services/agent-client.ts`, `src/app/(workspace)/layout.tsx`, `src/app/(workspace)/today/**`, `agent/**`, `billing/**`, `account/**` | E2E |
| 6 | Insights/settings/billing UI polish | surfaces subagent | `src/app/(workspace)/insights/**`, `src/app/(workspace)/settings/**`, `src/features/insights/services/**` | component/E2E |
| 7 | QA, browser verification, docs completion | lead + QA | `tests/**`, `docs/plans/manan-v2/*.md`, `README.md` | all gates |
| 8 | Review/Practice/Exams | general subagent | route-local `_components` and pure libs | E2E |
| 9 | Plan/Insights | general subagent | route-local `_components` and pure libs | E2E |
| 10 | Design system | design subagent | `src/app/globals.css`, `src/components/ui/**`, marketing components | contrast + fonts |
| 11 | PWA/offline | lead | `public/sw.js`, build scripts, offline src/lib | offline E2E |
| 12 | Docs | lead | `docs/plans/manan-v2/**` | accuracy review |
| 15 | NESA curriculum research + verification — **last** | lead | `CURRICULUM.md`, final `supabase/seed` | official-source verification; tests; starts only after core gates |
| 16 | Remotion landing video + media — **last, optional** | design | `my-video/` → `public/` assets | size and performance budgets; starts only after core gates |

---

## 4 · Sequenced delivery

1. **Hour 0–1:** Foundation: schema, tokens, auth skeleton, routing move, static landing skeleton, interim v1 catalogue.
2. **Hour 1–3:** Static landing page + core surfaces.
3. **Hour 3–6:** Study loop (Review, Practice, Exams).
4. **Hour 6–8:** Agent tools + billing.
5. **Hour 8–10:** Plan, Insights, Settings.
6. **Hour 10–12:** Hardening: a11y, performance, security, tests.
7. **Hour 12–14:** Docs, summary review, evidence.
8. **Last, only after all gates pass:** Phase 4 NESA research/verification and Remotion landing video/generated media.

Integration rules:
- Tests run after each phase; re-run any checks affected by the latest edit.
- The lead reviews diffs, runs gates and verifies subagent claims. Subagent output is a draft, not evidence.
- Files shared across workstreams are sequenced, never concurrently edited.

---

## 5 · Required gates (exact commands)

Run, in order, and record real exit status and output:

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run check:contrast
npm run check:fonts
npm run build
npm run test:e2e
npm run test:e2e:prod
```

Additional local verification harnesses and external gates:

```bash
npm run test:rls         # Docker Postgres 16 + pgTAP 222 assertions across migrations 0001–0004 (local harness, minimal auth/storage stubs)
npm run test:e2e:webkit  # WebKit E2E in Playwright Docker container
supabase test db        # pgTAP RLS/migration tests via local Supabase CLI/Docker (unrun: CLI unavailable)
```

- `npm test` is Vitest; `npm run test:coverage` enforces the coverage ratchet over `src/lib/**` and `src/app/**/_components/**` (lines 55, functions 47, branches 47, statements 54). Never lower thresholds.
- `npm run test:e2e` runs Playwright on Chromium, Firefox and WebKit. `npm run test:e2e:prod` builds and checks production worker/CSP/CSRF/headers. `npm run test:rls` and `npm run test:e2e:webkit` are the local Docker harnesses used for SQL and WebKit evidence.
- `npm run check:contrast` and `npm run check:fonts` are design gates, not visual opinions.
- `supabase test db`, live Stripe webhook tests and live AI provider tests require external services/credentials. If not run, report them as unrun with the exact command; never invent results.
- Definition of done also requires: no key in bundle/log/export; no NESA text; no raw model text in logs; axe zero serious/critical; performance budgets met; docs match reality; owner approval recorded.

---

## 6 · Owner review, rollback and rollout constraints

- **Approval gates:** owner approved SPEC on 17 December 2026. Any commit, push, production deploy, live Stripe charge, Supabase project provisioning or spend needs explicit owner approval.
- **Review checkpoints:** Phase 0 foundation, Phase 2 study loop/billing, Phase 3 evidence pack, Phase 4 final curriculum/media. Owner reviews docs and app before launch.
- **Rollback:** feature flags can disable AI, uploads or billing independently; the AI route can be disabled; migrations carry a rollback plan; redeploy the previous version; never delete user data without explicit consent and export.
- **Rollout:** staging project first, Vercel preview against staging, migrations on `main` only, never deploy to production without approval. Previews protected with Vercel Authentication and synthetic data only.
- **Risk watchlist:** RLS mistakes, Stripe webhook failure, prompt injection, cost runaway, student privacy, landing performance, provider dependency, scope explosion, data migration, service worker leak, BYOK friction, marketing claims, legal compliance. Each risk has a test or review gate in `TEST_PLAN.md` and a mitigation in `ARCHITECTURE.md`.
