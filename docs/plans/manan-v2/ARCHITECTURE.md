# Manan v2 — Architecture

**Status:** build complete pending owner review (17 December 2026); final gate evidence is recorded in `BUILD-STATE.md`.  
**Authority:** `SPEC.md` §14–§16, §33 is the source of truth. This document records the target architecture and the current implementation state where it differs.  
**Scope:** hosted stack, route map, boundaries, fallback mode, auth/RLS, AI gateway, credits, narrow offline, observability and security controls.

> **Current-state note.** Hosted services have no credentials in this environment. The repository contains real Supabase migrations (`0001_init.sql`, `0002_runtime_durability.sql`, `0003_auth_hooks.sql`, `0004_atomic_writes.sql`) and server-only adapters, the hosted repository layer and offline review outbox, plus a clearly labelled local/demo fallback so the app and tests run without secrets. The hosted repository cutover is substantially wired through a facade (§1, §12 row 1): `src/lib/database/manan/repositories.ts` delegates to Dexie (`local-repositories.ts`) when Supabase is unconfigured and to hosted repositories when configured and signed in. Hosted note-image blobs (`addBlob`/`getBlob` via `/api/uploads/sign|complete|download`), hosted account export/import/delete-all (`/api/account/*`), hosted `saveAiRawResponse` (`/api/ai/raw`) and atomic multi-step writes (`0004_atomic_writes.sql` RPCs for `saveNote`, `addSource`, `deleteCourse`, `overrideAnswer`, `undoReviewGrade`) are now implemented. Residual gaps are documented honestly in §12: hosted import/replace is not a single cross-storage transaction, media upload is sign → PUT → complete with cleanup, local demo helpers remain for local mode, hosted `saveAiRawResponse` is service-role only via the route, and live services are unverified. SQL tests have been run against real Postgres 16 + pgTAP 1.3.2 via a Docker harness (`npm run test:rls`, **222 assertions passed** across migrations 0001–0004: 63 atomic_writes + 27 auth_hooks + 132 RLS/runtime), and WebKit E2E ran in a Playwright Docker container; these use minimal stubs/containers, not hosted services. Nothing in this document proves a deployment, a Stripe payment, a live AI call or a Supabase project. Any such check must be run and reported separately. Where implementation is partial, §12 lists the open gaps honestly; do not read target behaviour as shipped behaviour.

---

## 1 · Hosted stack and environments

| Layer | Choice | Notes |
| --- | --- | --- |
| Web runtime | **Vercel Pro**, Next.js 16 App Router, React 19 | Commercial-legal plan. Vercel Hobby is non-commercial and may use content for AI training. |
| Functions region | **Sydney `syd1`** | `vercel.json` sets `"regions": ["syd1"]`. Per-function region config is Vercel project configuration, not deprecated Next `preferredRegion`. Marketing/static pages may be global. |
| Database, Auth, Storage | **Supabase Pro**, Sydney **`ap-southeast-2`** | Region is immutable at project creation. Pro adds 8 GB disk, 250 GB egress, 100 GB storage and 7-day backups. |
| Server code | **Next.js route handlers**, Node runtime | Used for AI streaming, Stripe webhooks, uploads, account export/delete and `/api/health`. Not Supabase Edge Functions. One runtime, one server secret store. |
| Scheduled jobs | `pg_cron` if needed | Not required for the first build. |
| Payments | Stripe AU | Checkout for plans/top-ups; Billing Portal for card, invoices and cancellation; signed webhooks. |
| Transactional email | Resend or Brevo via custom SMTP | Built-in Supabase SMTP is capped at 2 emails/hour. |
| Error monitoring | Sentry (planned) | Client and server errors, PII scrubbed before send. |
| Optional overflow storage | Cloudflare R2 | Later for overflow/backups, not the primary bucket. |

### Environments

| Environment | Supabase | Notes |
| --- | --- | --- |
| Production | Pro, Sydney | Real students. Migrations applied from `main` only. |
| Staging | Free | Previews and synthetic data only. Preview deployments point at staging, never production. |
| Local | Supabase CLI + Docker | `supabase start` for SQL/RLS tests and local development. |

Rules:
- Never run `supabase db push` from a preview deployment.
- Separate Vercel environment variables per environment.
- Protect preview URLs with Vercel Authentication; never use real student data.
- Never deploy to production or spend money without explicit owner approval.

### Local/demo fallback (no secrets required)

When hosted environment variables are absent, the app must still build, test and render a usable local workspace in a clearly labelled demo mode:

| Capability | Behaviour without hosted credentials | Source |
| --- | --- | --- |
| Supabase browser/server clients | Return `null`; `isSupabaseConfigured()` is `false`. | `src/lib/auth/config.ts`, `src/lib/database/hosted/client.ts`, `src/lib/database/hosted/server.ts` |
| Server identity | Returns the explicit demo identity (`demo-user`, `isDemo: true`). Hosted-only routes refuse demo purchase/delete. | `src/lib/auth/session.ts` |
| Auth forms | Show a demo-mode banner; no credentials sent or stored; "Continue in demo mode" opens the local workspace. | `src/features/auth/components/demo-mode-banner.tsx`, `src/lib/auth/client.ts` |
| Local workspace data | `src/lib/database/manan/repositories.ts` is a facade: with Supabase unconfigured it calls the unchanged Dexie implementation (`src/lib/database/manan/local-repositories.ts`) synchronously so Dexie liveQuery and `useMananQuery` work; with Supabase configured and signed in it dispatches to hosted repositories (`src/lib/database/hosted/repositories.ts`) via `src/lib/database/active-backend.ts`, and `addBlob`/`getBlob`/`saveAiRawResponse` dispatch to hosted adapters (`src/lib/database/hosted/blobs.ts`, `src/lib/database/hosted/ai-raw.ts`); with Supabase configured but signed out it throws `HostedAuthRequiredError` rather than silently mixing Dexie. Hosted writes emit `manan:data-changed` and `useMananQuery` reruns. Hosted review grading queues through the offline outbox; `DbInitializer` skips Dexie open/seed in hosted mode. Supported hosted repository methods `saveNote`, `addSource`, `deleteCourse`, `overrideAnswer` and `undoReviewGrade` call `0004` atomic RPCs. Residual gaps are listed in §12 row 1. | `src/lib/database/manan/**`, `src/lib/database/active-backend.ts`, `src/lib/database/hosted/repositories.ts`, `src/lib/database/hosted/blobs.ts`, `src/lib/database/hosted/ai-raw.ts`, `src/lib/offline/outbox.ts`, `src/components/system/db-initializer.tsx`, `src/components/system/offline-outbox-sync.tsx` |
| Hosted AI | Gateway reports `not-configured` when provider env keys are absent; no fake model reply. Non-AI paths remain available. | `src/lib/ai/gateway.ts`, `src/lib/ai/models.ts` |
| Billing and webhooks | Routes return `503 billing_not_configured`; no credits are minted. Chat/tools use the in-memory demo ledger (`serverLedger`) when the hosted ledger is unconfigured. | `src/app/api/stripe/**`, `src/lib/billing/stripe.ts`, `src/lib/billing/ledger.ts`, `src/lib/billing/hosted-ledger.ts` |
| Hosted ledger and webhook persistence | When Supabase service-role credentials are configured, `hosted-ledger.ts` uses service-role-only RPCs (balance/hold/settle/refund/grant) against `credit_ledger`, and `hosted-store.ts` persists verified Stripe events, purchases, subscription state and grants. Tests and unconfigured mode fall back to the in-memory ledger/store. | `src/lib/billing/hosted-ledger.ts`, `src/lib/billing/hosted-store.ts` |
| Uploads API | Sign/complete/download routes exist; sign/complete require auth, CSRF, Pro subscription and configured Supabase service role; download requires auth and configured service role; all fail closed (403/503) when unconfigured or in demo mode. Browser helpers in `src/lib/storage/browser.ts` validate image MIME/25 MB and speak CSRF to the routes. | `src/app/api/uploads/sign/route.ts`, `src/app/api/uploads/complete/route.ts`, `src/app/api/uploads/download/route.ts`, `src/lib/storage/uploads.ts`, `src/lib/storage/browser.ts`, `src/lib/database/hosted/blobs.ts` |
| Account export/import/delete-all | Hosted paths require configured Supabase service role and fail closed with a clear message. Export v2 embeds media as base64 via service-role admin; import restricts tables to safe content, validates media magic bytes and forces `user_id`; delete-all clears study content/settings/media but keeps auth user, profile, billing/credit/audit. Settings Data section uses these endpoints in hosted mode. | `src/app/api/account/**`, `src/lib/auth/account.ts`, `src/lib/auth/account-import.ts`, `src/lib/auth/account-data.ts`, `src/lib/database/hosted/account-data.ts`, `src/features/settings/components/data-*.tsx` |
| Hosted AI raw response save | Browser `saveAiRawResponse` posts to `/api/ai/raw` (CSRF, auth, rate limit, 256 KB cap); the route inserts `user_id`/`kind`/`raw_output` via service role. Direct browser table writes remain forbidden. | `src/app/api/ai/raw/route.ts`, `src/lib/database/hosted/ai-raw.ts`, `src/lib/database/manan/repositories.ts` |

Fallback rules:
- Demo mode is a local development/test path, **not** a production authorisation boundary.
- Never print, log, commit or return environment values. Only public `NEXT_PUBLIC_SUPABASE_URL` / anon key are exposed to the browser by design; service-role and provider keys stay server-side.
- A missing credential must produce an honest state, never an invented success or model answer.

---

## 2 · Target route map

Route files stay thin. They compose route-local `_components` or feature modules; business logic lives in `features/` or `src/lib/`.

### 2.1 Public marketing (`src/app/(marketing)`)

| Route | Purpose |
| --- | --- |
| `/` | Public landing page; static RSC shell with client motion islands. |
| `/pricing` | Plans, credits, top-ups, annual and trial; GST treatment stated at checkout. |
| `/subjects` | Subject catalogue and demo index (24 identities, 23 selectable). |
| `/subjects/[slug]` | Subject-specific demo and stuck-moment page. |
| `/legal/terms` | Terms of Service. |
| `/legal/privacy` | Privacy Policy (APP posture). |
| `/legal/ai` | AI notice: what is sent where. |
| `/legal/refunds` | Refunds and cancellation. |
| `/legal/acceptable-use` | Academic integrity and acceptable use. |
| `/help` | Help centre and FAQ. |
| `/help/[topic]` | Static help guides: `getting-started`, `credits-billing`, `uploads-offline`, `integrity`, `account-privacy`. Included in `src/app/sitemap.ts`. |
| `/install` | PWA install helper. |
| `/opengraph-image` | Generated Open Graph/Twitter preview image (`src/app/opengraph-image.tsx`), referenced by marketing metadata. `src/app/robots.ts` and `src/app/sitemap.ts` exist. |

### 2.2 Auth (`src/app/(auth)`, `src/app/auth`)

| Route | Purpose |
| --- | --- |
| `/sign-in` | Email/password, magic link and Google OAuth. |
| `/sign-up` | Account creation with age gate and guardian consent under 16. |
| `/forgot-password` | Password reset request. |
| `/reset-password` | Password reset form. |
| `/verify-email` | Email confirmation and resend. |
| `/auth/callback` | OAuth/OTP callback route handler. |

### 2.3 Workspace (`src/app/(workspace)`)

| Route | Purpose | Primary data |
| --- | --- | --- |
| `/today` | Briefing, one next action, material pane, agent drawer. | `user_course_context`, `cards`, `review_logs`, `exam_dates`, `plan_blocks`, `notes`, `ai_runs` |
| `/courses` | Course shelf and catalogue picker. | catalogue, `user_course_context`, `progress` |
| `/courses/[courseId]` | Course workspace tabs: Overview, Notes, Cards, Practice, Exams. | `user_course_context`, `notes`, `cards`, `questions`, `exam_dates` |
| `/library` | Notes and sources list with URL-backed filters. | `notes`, `sources`, `chunks` |
| `/library/[sourceId]` | Source workspace, chunk viewer and citations. | `sources`, `chunks`, `media_assets` |
| `/library/note/new` | New note draft. | `notes` |
| `/library/note/[noteId]` | Block editor, autosave, revisions. | `notes`, `note_revisions` |
| `/review` | Review flow; not a navigation destination. | `cards`, `review_logs` |
| `/practice` | Practice hub with URL filters. | `questions`, `practice_sessions` |
| `/practice/[sessionId]` | Practice runner, marking and error mix. | `questions`, `answers`, `ai_runs` |
| `/exams` | Exam hub, countdown, papers, attempts. | `papers`, `exam_dates`, `exam_attempts` |
| `/exams/[attemptId]` | Timed attempt, reload-safe, auto-submit, results. | `exam_attempts`, `questions`, `answers` |
| `/agent` | Agent thread list and focused chat. | `tutor_threads`, `tutor_messages` |
| `/tutor`, `/tutor/[threadId]` | Tutor hub and focused thread routes still present in the tree alongside the agent. | `tutor_threads`, `tutor_messages` |
| `/plan` | Week grid, fit, forecast, backlog. | `plan_blocks`, `exam_dates` |
| `/insights` | 13 metrics with chart and table fallback. | user workspace data |
| `/insights/[metricId]` | Metric detail, history and export. | user workspace data |
| `/settings` | Tabs: profile, appearance, study, ai, data, billing, about (tab in URL). | `profiles`, `user_settings`, keys, billing |
| `/billing` | Plan, credits, invoices, top-ups, Stripe portal. | `subscriptions`, `purchases`, `credit_ledger` |
| `/account` | Export all data; delete account with typed confirmation. | all user-scoped tables |
| `/offline` | Offline shell. | static |

Review is a flow reached from Today, a course, a topic or a due badge. Practice and Exams are separate destinations. The agent is both a destination and a persistent drawer available on every workspace route.

### 2.4 API route handlers (`src/app/api`)

| Route | Method | Responsibility |
| --- | --- | --- |
| `/api/ai/chat` | POST | SSE streaming AI gateway: CSRF, auth, 1 MB body cap, server-derived model/prompt role by action, per-action token ceilings, durable hosted rate limit and AI-run reserve/replay/complete when service-role configured (in-memory fallback otherwise), credit preflight/hold/settle/refund via hosted ledger when configured (demo ledger otherwise), prompt fencing, usage events. |
| `/api/ai/tools` | POST | CSRF, 64 KB body cap, auth, balance > 0 check (`402 insufficient_credits`), allowlisted agent tool execution with zod args, hosted durable rate limit when configured, durable hosted `ai_tool_calls` audit (args hash only) when configured, confirmation token for high-risk tools. |
| `/api/ai/confirm` | POST | CSRF, 64 KB body cap, auth, balance > 0 check, hosted durable rate limit when configured, issue/verify one-time confirmation tokens; hosted durable token hashes in `audit_log` metadata (one-time, TTL, args/user/tool bound) when configured, in-memory fallback otherwise. |
| `/api/uploads/sign` | POST | Auth + CSRF + Pro-only; validates MIME pdf/png/jpeg and 25 MB cap; returns signed upload URL and private path for `user-media`. |
| `/api/uploads/complete` | POST | Auth + CSRF + Pro-only; downloads object, verifies size ≤25 MB and magic-byte MIME match, removes object on mismatch, inserts `media_assets` with actual size. |
| `/api/uploads/download` | GET | Query `assetId`; auth (demo rejected), in-memory rate limit (60/min per user), service-role `media_assets` ownership lookup, private-bucket download, allowlisted MIME, 25 MB cap, safe headers (`nosniff`, `private, no-store`, PDF `attachment` / image `inline`) plus metadata headers. |
| `/api/stripe/checkout` | POST | Create Stripe Checkout session for Pro or a top-up; CSRF, auth, canonical amount. |
| `/api/stripe/portal` | POST | Create Stripe Billing Portal session. |
| `/api/stripe/webhook` | POST | Verify raw-body signature; strict payment validation (paid status, `aud` currency, canonical `amount_total` = pack AUD×100, matching metadata); idempotent grants; durable hosted persistence when service-role configured, in-memory store otherwise. |
| `/api/account/export` | GET | Export user-scoped rows (`manan-export/v2`) and `media` base64 entries downloaded via service-role admin; fails explicitly when media rows exist without admin/storage (no partial export). |
| `/api/account/import` | POST | CSRF + auth + 50 MB body cap + zod v2 schema; strict safe content-table allowlist rejects billing/credit/AI-audit/analytics tables; forces `user_id`; referential validation; merge or replace; replace clears user safe content and storage under the user prefix; media base64 checked by magic bytes, uploaded to `${userId}/${assetId}/${safeName}` with best-effort cleanup; structured counts. Not a single cross-storage transaction. |
| `/api/account/data/delete` | POST/DELETE | CSRF + auth + `{ confirm: "DELETE" }`; deletes hosted study content/settings rows and media storage under the user prefix, keeping auth user, `profiles`, billing/credit/audit/analytics rows; removes storage first then deletes tables sequentially. |
| `/api/account/delete` | POST | Hard-delete the auth user and storage objects with service role after confirmation/CSRF (full account deletion). |
| `/api/ai/raw` | POST | CSRF + auth (demo rejected) + in-memory rate limit (30/min) + 256 KB cap + zod `kind`/`model`/`text`; service-role insert of `user_id`/`kind`/`raw_output` into `ai_raw_responses` for browser `saveAiRawResponse`; never logs raw output. |
| `/api/extract-url` | POST | SSRF-safe URL text extraction; no storage, no learner data, no cache. |
| `/api/health` | GET | Uptime probe, returns `{ ok, service, version }` with no secrets. |

Billing, webhook persistence, uploads (including download and browser media helpers), durable runtime adapters, hosted blobs (`src/lib/database/hosted/blobs.ts`), hosted account export/import/delete-all, hosted AI raw-response saving and chat/tools/confirm hardening are implemented as above. Hosted repository mappers, the repository facade and an offline review outbox are implemented: when Supabase is configured and signed in, workspace reads and writes dispatch to hosted repositories (with the direct Dexie bypasses in exams, plan, review sources/undo and insights refresh rewired through the facade/outbox), `addBlob`/`getBlob` dispatch to hosted media storage, `saveAiRawResponse` posts to `/api/ai/raw`, and `saveNote`/`addSource`/`deleteCourse`/`overrideAnswer`/`undoReviewGrade` call the `0004` atomic RPCs with no sequential write steps; when unconfigured the same facade calls Dexie locally. Local demo helpers (`blobFromRow`, `exportDatabase`/`importDatabase`/`deleteAllData`, storage estimates/counts/metaRows, pure helpers) remain used in local mode. Residual gaps (hosted import/replace not one cross-storage transaction, media upload sign+PUT+complete cleanup, hosted `saveAiRawResponse` service-role only via route) are listed in §12 row 1, and real hosted agent tool services are not yet wired. Verify each path against the tree before assuming a live hosted integration works; hosted services remain unverified live.

---

## 3 · Target repository structure and boundaries

Feature-first, thin routes, pure domain logic, one database boundary (SPEC §33):

```text
src/app/                 routes only: pages, layouts, handlers, metadata
  (marketing)/           public pages, legal, help, install
  (auth)/                sign-in, sign-up, reset, verify
  (workspace)/           shell + the nine areas
  api/                   ai, uploads, stripe, account, extract-url, health
src/features/            one module per capability, each with
  <domain>/              components/ + services/
                         account agent auth billing courses exams insights
                         library marketing plan practice review settings
                         study today tutor welcome
src/components/
  ui/                    Base UI primitives, CVA, cn() (source-owned, no registry)
  layout/                shell, rail, mobile nav, page frame
  shared/                cross-feature pieces (command palette)
  system/                Dexie init, service worker, theme sync, outbox
src/lib/                 infrastructure, never React:
  ai/ auth/ billing/ database/ domain/ fsrs/ offline/ security/ storage/
src/hooks/               cross-feature React hooks
src/utils/               cn.ts dates.ts ids.ts clock.ts
src/styles/              ui-variants.css (Base UI state variants)
supabase/                migrations/ seed/ tests/
public/                  icons/ images/ manifest.json sw.js
tests/                   fixtures/ marking/ e2e/
scripts/                 build/ checks/ docs/ marking/ research/
```

Repository notes (as built, after the 19 December 2026 `src/` restructure):
- All application TypeScript/TSX lives under `src/`. Feature UI and feature services are colocated per domain under `src/features/<domain>/` with Vitest tests beside them; no `_components/` folders remain inside routes.
- Infrastructure that is shared across features stays in `src/lib/**` (AI gateway, auth/session, billing, Dexie + hosted repositories, security, storage, offline, FSRS, shared domain types).
- Framework entry points stay where Next requires them: `src/app/**` for routes, `src/proxy.ts` for the proxy, `public/` for static assets, and root-level config files.
- **Rules:** route files are thin and only compose features; `src/lib/` never imports React; `src/components/ui/` holds primitives only; one feature must not import an unrelated feature; no barrel files; one writer per file; no new dependency without a decision record and licence check; `src/app/globals.css` is the only token source.
- The target removes Dexie domain tables at final hosted cutover; until then `src/lib/database/manan/local-repositories.ts` remains the local/demo implementation behind the facade in `src/lib/database/manan/repositories.ts` (see `DATA_MODEL.md`).

---

## 4 · Auth, session and RLS posture

- **Supabase Auth:** email/password, magic link/OTP and Google OAuth. Email confirmation is on.
- **Custom SMTP from day one** (Resend or Brevo) with branded templates.
- **Age gate:** sign-up collects date of birth; under-16 accounts require a parent/guardian email and explicit guardian consent. Client-side validation lives in `src/lib/auth/validation.ts`; `supabase/migrations/0003_auth_hooks.sql` adds `public.hook_before_user_created(event jsonb)` (security definer, executable only by `supabase_auth_admin`) requiring a valid non-future DOB with age 0–120, blocking 13 seeded disposable domains in `public.disposable_email_domains`, and requiring guardian email + `guardian_consent` under 16, returning GoTrue error objects or `{}`. `supabase/config.toml` enables `[auth.hook.before_user_created]` via pg-functions URI and documents a commented `[auth.captcha]` block. The hook is covered by 27 pgTAP assertions run through Docker; live hosted Auth hook execution is unverified (no hosted project).
- **Session handling:** `@supabase/ssr` with Next 16 `src/proxy.ts`. Server identity uses `supabase.auth.getClaims()`; `getSession()` is never trusted server-side.
- **Entitlement:** plan, credits and limits are read from the database, not trusted from a JWT claim or client input.
- **Protection:** Optional Cloudflare Turnstile CAPTCHA (`src/lib/auth/captcha.ts`, `src/features/auth/components/captcha-field.tsx`) loads when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set; client auth helpers pass an optional `captchaToken`; forms require the human check when configured; CSP allows `https://challenges.cloudflare.com` script/frame origins; disabled/no-op when the env var is absent. Server-side Supabase Auth captcha config is still commented in `supabase/config.toml`, and sign-up/reset server rate limits are **not configured**; live hosted captcha is unverified.
- **Sign-out:** clears Supabase session, demo marker and browser caches.

### RLS posture

- Row Level Security is enabled on **every** table in `supabase/migrations/0001_init.sql` and on `public.disposable_email_domains` added by `0003_auth_hooks.sql` (RLS locked; `service_role` select only; 13 domains seeded). Public table count is now **38** (37 application tables + the auth-hook lookup table).
- User-scoped tables: owner CRUD using policies scoped to `to authenticated` and `(select auth.uid()) = user_id`.
- Catalogue tables: public read (`anon`, `authenticated`), writes only by `service_role`.
- Money, credits, AI, audit and event tables: owner read only; writes only by `service_role` through server routes/webhooks.
- `credit_ledger` is append-only: no authenticated update/delete grant; `service_role` can select/insert only; a trigger rejects UPDATE.
- Service-role functions never exposed to `anon`/`authenticated`; service-role key never reaches a client bundle.
- Storage bucket `user-media` is private with owner-folder policies keyed on the first path segment equal to the authenticated user id; bucket limit 25 MB, MIME pdf/png/jpeg.
- Parent-ownership hardening: authenticated insert/update policies on user-scoped child tables require referenced user-owned parent rows to belong to the same caller (12 child-foreign-key checks across 11 tables; catalogue parents need no owner check).
- `0001_init.sql` matches the SPEC §15 fields (syllabus provenance/status, course metadata, per-course progress, plan blocks, closed question/error checks, answer estimate/audit fields, service-role-only ledger RPCs).
- `0004_atomic_writes.sql` adds five `security definer` RPCs (`save_note_atomic`, `add_source_atomic`, `delete_course_atomic`, `override_answer_atomic`, `undo_review_log_atomic`) with `search_path = ''`, an `auth.uid() = p_user_id OR auth.role() = 'service_role'` guard (`42501` on mismatch), per-aggregate advisory transaction locks and explicit revoke/grant (`execute` revoked from `public`/`anon`; granted to `authenticated` and `service_role`). They replace sequential multi-request writes for note save + revision prune, duplicate-checked source + chunks, course delete fan-out, answer override + error override audit, and undo latest review log + card restore. `updated_at` remains trigger-controlled (`private.set_updated_at()` sets `now()`) in live Postgres.
- `supabase/tests/rls_test.sql` has 132 assertions (anon denied, owner CRUD, stranger denied, row intact, parent ownership, ledger append-only, runtime RPCs), `supabase/tests/auth_hooks_test.sql` has 27 assertions and `supabase/tests/atomic_writes_test.sql` has 63 assertions (grants/auth guard, advisory serialisation, atomic rollback and happy/refusal paths for the five RPCs). **`npm run test:rls` runs all three against real Postgres 16 + pgTAP 1.3.2 via a Docker harness** (`scripts/checks/run-rls-docker.sh`, `scripts/checks/pgtap`) using minimal auth/storage stubs: **222/222 assertions pass** across migrations 0001–0004. `supabase test db` via the Supabase CLI remains unrun/unavailable, and no hosted project has applied the migrations. See `DATA_MODEL.md` and `TEST_PLAN.md`.

---

## 5 · AI system

### 5.1 Two-model lineup (no Opus, no third model)

| Role | Model | Responsibility |
| --- | --- | --- |
| Orchestrator / structured / vision / marking | **DeepSeek V4.1 Flash** | Intent classification, tool planning, routing, structured JSON, vision and first-pass rubric marking. Peak list price used for conservative estimates: $0.30/M input, $1.20/M output. |
| Agent tools / bulk generation / tutor | **Particle-1** | High-token agent, tutor, socratic mode, bulk notes/cards/questions. Budget conservatively at $0.25/M input, $1.00/M output; verify at signup. |
| Deep marking | DeepSeek Flash + Particle-1 | Two-pass rubric marking using the same two models only. |

- Registry: `src/lib/ai/models.ts` maps logical ids `deepseek-v4.1-flash` and `particle-1` to env-driven base URLs, model ids and server-only API keys. It never reads `NEXT_PUBLIC_*` variables.
- If neither model can serve a request safely, the feature degrades to deterministic/non-AI behaviour; it never adds a hidden fallback model.
- Model or prompt changes require a marking calibration rerun.

### 5.2 Gateway (`src/app/api/ai/chat`, `src/lib/ai/gateway.ts`)

- Runs in Node runtime on Vercel (`maxDuration = 60` for chat).
- Requires CSRF, authenticates the user, validates body with zod, enforces a 1 MB body cap and rate limit.
- Model and prompt role are derived server-side from the `action` field only; a client-supplied `promptRole` is dropped. Per-action `maxTokens` ceilings are enforced: tutorHint 512, explanation 1024, shortMark 1024, extendedMark 2048, sourceGeneration 4096, fullPaper 8192, agentStep 2048.
- Pre-flights balance, estimates credits, holds, streams, then settles or refunds on abort/error. When Supabase service-role is configured, balance/hold/settle/refund use the durable hosted ledger RPCs (`src/lib/billing/hosted-ledger.ts`); otherwise the in-memory demo ledger.
- Own SSE protocol encoded as `event:` frames: `delta`, `usage`, `done`, `error`.
- Abort propagates to the upstream request and triggers a hold refund.
- Limits enforced in code: max 20,000 output tokens, default 60s timeout, sliding-window rate limit, request body caps; agent max 8 tool iterations and 60s wall clock. `0002_runtime_durability.sql` adds `consume_rate_limit`, `reserve_ai_run` and `complete_ai_run`; `src/lib/ai/hosted-rate-limit.ts` and `src/lib/ai/hosted-runs.ts` wire durable hosted rate limits into chat/tools/confirm and durable run reserve/replay/complete into chat when service-role is configured, with in-memory fallback when unconfigured or deps are injected. Chat replay of a completed run is idempotent, an in-progress duplicate returns 409, completed raw output is stored in `ai_raw_responses` (failed/cancelled runs never store raw output), and internal provider cost is recorded. These paths are covered by SQL + mock tests; live Supabase RPC execution is unverified.
- Hosted browser `saveAiRawResponse` (marking/generation/tutor) posts to `POST /api/ai/raw` (`src/app/api/ai/raw/route.ts`, `src/lib/database/hosted/ai-raw.ts`): CSRF, auth (demo rejected), in-memory 30/min rate limit, 256 KB body cap and zod validation; the route inserts `user_id`/`kind`/`raw_output` into `ai_raw_responses` with the service role. Direct browser writes to `ai_raw_responses` remain forbidden; the hosted repository refuses them unless service-role writes are explicitly enabled, and the facade dispatches to the route.
- Never logs raw model output, provider payloads or keys; usage records store tokens, model, credits, latency, status and internal provider cost for margin checks only.
- BYOK is client-direct to OpenAI-compatible or Gemini endpoints, never through this gateway, and feature-limited (see §6).

### 5.3 Prompts and injection defence

- Server-only prompt module `src/lib/ai/server-prompts.ts` owns versioned prompts for roles: `orchestrator`, `agent`, `marking`, `notes`, `syllabus`, `tutor`, `socratic`.
- The crafted Manan tutor/socratic persona, learning adaptation and agent system prompt stay server-side and are never shipped to BYOK clients.
- Untrusted sources, notes, questions, model output and tool results are fenced with a randomized delimiter nonce and treated as data.
- Tool allowlist only; no arbitrary `fetch_url` inside the agent (only the dedicated SSRF-safe `extract_url` path).
- High-risk/destructive tools require a one-time confirmation token; tool calls record an args hash, not raw args.
- Model Markdown is sanitised; no raw HTML from the model; KaTeX with `trust: false` when maths rendering is added.

### 5.4 Agent tools (`src/features/agent/services`)

The agent is the spine. Tools in `src/features/agent/services/tools.ts` cover profile/course context, library search, due cards, notes, cards, questions, practice/review/exam actions, marking, plan blocks, exam dates, source import, URL extraction, explanations, quizzes and next-action recommendation.

- Typed zod input/output schemas; allowlist checked server-side. Routes require CSRF, 64 KB body caps and a positive credit balance (`402 insufficient_credits`).
- Read tools and write/action tools separated; high-risk tools require confirmation. When hosted Supabase service role is configured, confirmation tokens are stored as hashes in `audit_log` metadata with one-time conditional update, TTL and args/user/tool binding; an in-memory fallback serves unhosted/demo mode.
- Tool calls are audited to durable `ai_tool_calls` rows via service role when configured (args hash only); `src/features/agent/services/audit.ts` owns audit helpers, with in-memory fallback when unhosted.
- Tools/confirm routes use hosted durable rate limits when configured; in-memory fallback otherwise.
- A demo workspace store backs local demo tool execution; real hosted tool services/state are not wired yet, and production execution must use the authenticated user's data through RLS or service-role server functions (§12).

---

## 6 · Credits and BYOK

### 6.1 Credits ledger flow

1. Client submits action (e.g. tutor hint, marking, generation).
2. Server authenticates, validates, rate-limits and checks idempotency.
3. Server estimates the action's credit cost from `ACTION_CREDITS` in `src/lib/billing/plans.ts`.
4. Server checks balance and appends a **hold** entry to the append-only `credit_ledger` (hosted RPC when service role configured; in-memory demo ledger otherwise).
5. Server streams the response and emits `usage` / `done`.
6. Server appends a **settle** or **refund** correcting entry; repeated settle/refund calls are idempotent no-ops.
7. Balance is always the sum of ledger entries. No client can mint credits.

Concrete implementation values (`src/lib/billing/plans.ts`): tutor hint 1, explanation 2, short mark 3, extended mark 5, source generation 8, full paper 25, agent step 10. These sit inside the SPEC §14.6 schedule and are calibrated before launch.

Pricing and budget:
- Free: A$0, 30 credits/month.
- Pro: A$20/month or A$199/year, 2,000 credits/month.
- Top-ups: A$1→100, A$5→500, A$10→1,000, A$20→2,000, A$50→5,000, A$100→10,000; never expire.
- 14-day no-card trial: 500 credits total, one per account (optional launch item per SPEC §17.3).
- **Revenue rule:** A$20 carries a **A$5 AUD (25%) hard-ceiling variable AI/provider budget**; the other A$15 covers payment fees, hosting, support, development and margin.
- Heavy benchmark ≈169 credits/day and A$0.35–0.40/day provider cost, so 2,000 credits and A$5 both last roughly 12–14 days of heavy use.
- Spend order: subscription credits first, then top-ups (verify ledger enforcement at hosted cutover).
- Credits are service units, not cash or a provider-cost pass-through. Receipts show credits, model and status, never raw provider cost.
- Stripe webhooks verify the signature over the raw body and apply strict validation: top-up grants require `payment_status === "paid"`, `currency === "aud"`, canonical `amount_total === pack AUD × 100` and agreeing metadata; `checkout.session.async_payment_succeeded` grants idempotently with the same grant key; subscription checkout accepts `paid`/`no_payment_required`; unpaid, wrong-currency or mismatched-amount events are ignored with no grant.
- When Supabase service-role credentials are configured, `src/app/api/stripe/webhook` persists events/purchases/subscription state and grants through `src/lib/billing/hosted-store.ts` (append-only `credit_ledger` grant RPC); tests and unhosted mode use the in-memory store. Live Stripe sandbox verification remains open (§12).

### 6.2 BYOK limits

- Optional, client-direct; the server never sees the key. Session-only by default. Optional encrypted remember (`src/lib/ai/manan-ai.ts` vault) derives a key with PBKDF2-SHA-256 at 210,000 iterations (random salt plus a random device secret stored in IndexedDB) and encrypts with AES-GCM-256 using a random 12-byte IV. It is **device-bound, not passphrase-protected**: forgetting the vault or clearing IndexedDB discards the key. Encrypted `@google/genai` was removed; Gemini requests send the key in the `x-goog-api-key` header, never in a URL.
- Allowed on Free with a deliberately limited feature set:
  - Allowed: basic chat/explain and single-item basic marking, with a daily cap.
  - Denied: agent tools, bulk generation, full paper generation, the hosted Manan tutor/socratic prompt, learning-pattern adaptation, cross-feature actions and agent workflows.
- Enforcement lives in the transport (`src/lib/ai/manan-ai.ts` + `src/lib/ai/byok-client.ts`): localStorage daily counters (20 basic chat / 5 single-item markings per UTC day) and denied features throw `locked` before any key read or network request. Constants in `src/lib/ai/byok-policy.ts` (the cap is an implementation judgement call within SPEC §14.5/§14.7, recorded in `DECISIONS.md`).
- The BYOK client sends only the minimal basic BYOK prompt, never the hosted Manan persona (hosted prompts remain in `src/lib/ai/server-prompts.ts`). Generation/full-paper/plan-suggestion BYOK flows are locked with honest hosted-credits UI; practice single-item marking and basic chat work within caps. `src/features/practice/services/prompts.ts` still holds legacy prompt constants used by tests/legacy callers, but owned callers no longer send `MARKING_SYSTEM` and bulk generation is locked before fetch (cleanup candidate). BYOK gating remains product gating, not DRM; direct provider calls are not a server-side security boundary.
- Connector-only providers (for example Anthropic) remain filtered out of browser-direct selection with explanatory copy.
- Keys never enter logs, URLs, database, exports, analytics or fixtures.

---

## 7 · PWA and narrow offline contract

Hosted-first with a deliberately narrow offline promise (no full sync):

| Contract | Behaviour |
| --- | --- |
| Precache | App shell, static chunks, fonts, icons, offline page. Never cache authenticated HTML/RSC or private API responses. |
| Cache naming | `manan-<BUILD_ID>`; keep at most one previous generation. A failed precache must not activate a half-filled cache. |
| Updates | Show an update banner; never auto-reload mid-answer. |
| Read cache | Last-read pages held in IndexedDB/React Query for offline viewing. |
| Drafts | Note autosave locally and report unsaved state honestly. |
| Review outbox | Implemented in `src/lib/offline/outbox.ts` (raw IndexedDB durable queue) and `src/lib/offline/review-outbox.ts` (`gradeCardWithOutbox`, client-generated `logId`, replays through `apply_review_log_idempotent`, plus `cancelQueuedReviewGrade(logId)`). Wired into `src/features/review/components/review-flow.tsx` and `src/features/review/services/undo.ts`; `src/components/system/offline-outbox-sync.tsx` is mounted in the workspace layout and flushes on online/initial load when Supabase is configured. Hosted undo cancels a queued offline grade and restores through the hosted repository (`undoReviewGrade`); local/demo grading and undo still use the unchanged Dexie path. The hosted repository module is dynamically imported only after a synchronous `isSupabaseConfigured()` check (keeps it out of local demo initial JS). |
| Not supported offline | Full sync, creating courses/cards, uploads, AI calls, billing. Show honest states. |
| Sign-out | Clear caches and demo markers so private data is not left on a shared device. |
| Service worker | `public/sw.js` generated by `npm run build` (`postbuild`), manifest in `public/sw-manifest.json`; never hand-edit generated output. |

Manifest: `start_url: "/today"`, `scope: "/"`, `theme_color`/`background_color` `#FAF7F0`, light-only, `lang: "en-AU"`, PWA shortcuts (Today, Ask/`/agent`, Practice) and screenshots (`public/screenshots/today-1280x720.png`, `landing-390x844.png`). Service worker remains public-only caching.

---

## 8 · Observability

| Signal | Tool / destination | Rule |
| --- | --- | --- |
| Client/server exceptions | Sentry (planned) | Scrub emails, student text, keys and raw prompts; use synthetic test events before launch. |
| Runtime logs | Vercel | No PII, no raw model text, no provider payloads, no keys. |
| Database/Auth/Storage logs | Supabase | Restrict access; do not paste student content into tickets. |
| Business metrics | Internal dashboard from ledger + AI runs | Credits granted/consumed, spend vs A$5 ceiling, margin, active subscriptions, error rates. |
| Uptime | `/api/health` | Returns `{ ok: true, service: "manan", version: "2.0.0" }`; no env values. |
| Alerts (planned) | Error rate, latency, AI spend, webhook failures, failed ingestion | Alert thresholds recorded before production launch. |

Current state: `/api/health` exists. Durable AI run/raw-response persistence and shared rate-limit RPCs exist in `0002_runtime_durability.sql` with adapters wired into chat/tools/confirm when service-role is configured (SQL + mock tested; live Supabase RPC unverified; in-memory fallback otherwise). Sentry, monitoring, the business dashboard, alerting and the URL-extractor shared rate limit are **not configured** in this environment. Treat them as planned until verified.

---

## 9 · Security controls checklist

| Control | Implementation |
| --- | --- |
| RLS | Deny-by-default on all 38 public tables (37 app + `disposable_email_domains`); pgTAP tests in 222/222 assertions across migrations 0001–0004 (63 atomic_writes + 132 RLS/runtime + 27 auth-hook) pass via Docker Postgres 16 + pgTAP 1.3.2 with minimal stubs; `supabase test db` CLI and hosted project apply remain unverified. Service-role writes server-side only. Atomic RPCs in `0004` guard `auth.uid() = p_user_id OR auth.role() = 'service_role'` and use advisory locks. |
| CSP | Per-request nonce in `src/proxy.ts`, `script-src 'self' 'nonce-…' 'strict-dynamic'`; no `unsafe-eval` in production; `frame-ancestors 'none'`. |
| Security headers | `next.config.ts`: `nosniff`, `X-Frame-Options: DENY`, referrer policy, permissions policy, HSTS, COOP; `poweredByHeader: false`. |
| CSRF | Double-submit cookie set by `src/proxy.ts`; state-changing API routes validate it. |
| SSRF | `/api/extract-url`: only `http`/`https`, ports 80/443, no cookies/Authorization, public-address checks, 2 MB cap, 15 s timeout, max 3 redirects, no cache, no URL/body/IP logs. |
| Uploads | `POST /api/uploads/sign` and `/complete` (auth, CSRF, Pro-only) and `GET /api/uploads/download?assetId=` (auth, demo rejected, 60/min rate limit): MIME allowlist pdf/png/jpeg, 25 MB cap, signed URLs, private bucket, path `{user_id}/{asset_id}/{filename}`, magic-byte verification on complete by downloading the object, object removed on mismatch, `media_assets` inserted with actual size; download does service-role ownership lookup (`user_id`), private storage download, allowlisted MIME check, `nosniff`, `Cache-Control: private, no-store`, PDF `Content-Disposition: attachment` / image `inline`, and created/width/height metadata headers. Browser helper `src/lib/storage/browser.ts` (note images PNG/JPEG, 25 MB, CSRF sign → PUT signedUrl → complete; typed `HostedUploadError`; `downloadHostedMedia`). `addBlob`/`getBlob` dispatch to `src/lib/database/hosted/blobs.ts` when hosted. Upload is multi-step with cleanup (not one transaction). Free trial remains on-device 5 MB / 3,000-char excerpt at app level. |
| Secrets | Provider, service-role and Stripe secrets server-only; no `NEXT_PUBLIC_*` secrets; no key in bundle, logs, exports or fixtures. Gemini BYOK key travels in `x-goog-api-key`, never in a URL. |
| AI safety | Server-only prompts, server-derived role from action, per-action token ceilings, fenced untrusted content, zod-validated tool args, allowlist, 64 KB tool/confirm caps, hosted confirmation tokens, output sanitisation, credit holds with balance check, per-user rate limits (durable hosted `consume_rate_limit` when configured), durable run reserve/complete with `ai_raw_responses`, hosted audit (args hash only). |
| Billing | Raw-body Stripe signature verification, idempotency, canonical `amount_total`/`aud`/paid-status validation, metadata agreement, hosted durable ledger/webhook persistence when configured, no client-minted credits. |
| Supply chain | npm lockfile only; unused `@google/genai` removed from production dependencies; production audit 0 critical / 0 high / 1 moderate (semver). `@modelcontextprotocol/sdk` is no longer anywhere in the tree: the `shadcn` package was removed on 19 Dec 2026 and `npm ls @modelcontextprotocol/sdk` is empty. Audit re-run after removal: 0 critical, 0 high, 1 moderate (`semver` 7.x via `sharp`). Node `engines` `>=22 <23` in repo (audit host ran Node 26 — environment mismatch noted). |
| Data deletion | Typed confirmation, CSRF; `/api/account/data/delete` requires `{ confirm: "DELETE" }`, removes media storage under the user prefix then deletes study content/settings rows sequentially, keeping auth user, `profiles`, billing/credit/audit/analytics; `/api/account/delete` hard-deletes the auth user and storage objects via service role; export offered first. |
| Hosted account import | `POST /api/account/import`: CSRF, auth, 50 MB cap, zod v2 schema; strict allowlist of 22 safe content tables rejects billing/credit/AI-audit/analytics tables; forces `user_id`; referential validation; merge/replace; replace clears user safe content + storage under user prefix; media base64 verified by magic bytes and uploaded to private `{userId}/{assetId}/{safeName}` with best-effort cleanup; structured counts. Not a single cross-storage transaction. |
| Supply chain | npm lockfile only; new dependency requires decision entry, licence and maintenance check; build-time MCPs never shipped (INV-14). |
| Privacy | No third-party analytics; no ads; no sale or model training on student data. |

---

## 10 · Data flow (text diagram)

```text
Browser (Next.js App Router)
  ├─ Marketing RSC ──────────────► static HTML/CSS + small client motion islands
  ├─ Auth forms ─────────────────► Supabase Auth (Sydney) ──► custom SMTP (Resend/Brevo)
  ├─ Workspace UI ───────────────► repository facade (`src/lib/database/manan/repositories.ts`)
  │                                  ├─ Supabase configured + signed in → hosted repositories (RLS as user; atomic RPCs for saveNote/addSource/deleteCourse/overrideAnswer/undoReviewGrade; note images via `/api/uploads/*`; AI raw save via `/api/ai/raw`; `manan:data-changed` after writes; review outbox for offline grades)
  │                                  ├─ Supabase configured + signed out → `HostedAuthRequiredError` (no silent Dexie mixing)
  │                                  └─ Supabase unconfigured → local Dexie fallback (`src/lib/database/manan/local-repositories.ts`, unchanged)
  ├─ Agent drawer / AI actions ──► POST /api/ai/chat (Vercel syd1)
  │                                  ├─ verify user + durable hosted rate limit
  │                                  ├─ reserve/replay AI run (idempotent)
  │                                  ├─ check credits → ledger hold
  │                                  ├─ server-only prompt + fenced untrusted context
  │                                  ├─ DeepSeek V4.1 Flash (orchestrator/marking)
  │                                  │    or Particle-1 (agent/tutor/bulk)
  │                                  ├─ SSE delta/usage/done/error
  │                                  └─ complete_ai_run (raw output on completion) + ledger settle/refund + ai_tool_calls
  ├─ Agent tools ────────────────► POST /api/ai/tools ──► allowlist + zod + audit
  │                                  └─ confirmation token for high-risk actions
  ├─ URL import ─────────────────► POST /api/extract-url (SSRF-safe, no storage)
  ├─ Sources/uploads ────────────► /api/uploads/sign → Supabase Storage (private bucket)
  │                                  ├─ PUT signedUrl → /api/uploads/complete (magic-byte verify, media_assets)
  │                                  └─ GET /api/uploads/download?assetId= (ownership lookup, private download)
  ├─ Billing ────────────────────► /api/stripe/checkout|portal → Stripe Checkout/Portal
  │                                  └─ Stripe webhook → verify → ledger grant (service role)
  ├─ Account ────────────────────► /api/account/export (v2 + media base64) | import (safe tables, merge/replace, media) | data/delete (study content + media, keep account) | delete (full account) → Supabase (RLS/service role)
  ├─ Hosted AI audit ────────────► POST /api/ai/raw → service-role insert ai_raw_responses
  ├─ BYOK (optional) ────────────► browser directly to user-configured provider; key never sent to server
  └─ Service worker ─────────────► shell/fonts/icons cache; narrow read cache + review outbox
```

---

## 11 · Rollback and failure posture

- Feature flags can disable AI, uploads or billing routes without redeploying data changes.
- Migrations are additive and reversible; never edit remote schema directly; a rollback plan accompanies destructive-looking changes.
- Redeploy the previous version if a release regresses.
- Never delete user data without explicit consent and an export path.
- Errors use honest states: unavailable, not configured, insufficient credits, offline or retry. No silent failure and no fabricated success.

---

## 12 · Current implementation vs target (open gaps)

These are known gaps in the integrated build, not closed items. Gate evidence lives in `BUILD-STATE.md`.

| # | Gap | Current state | Target / next step |
| ---: | --- | --- | --- |
| 1 | Hosted domain data layer cutover | Repository facade + cutover wired. `src/lib/database/manan/local-repositories.ts` holds the unchanged Dexie implementation; `src/lib/database/manan/repositories.ts` is a facade: synchronous local Dexie fallback when Supabase unconfigured (so Dexie liveQuery works), hosted dispatch when configured and signed in, typed `HostedAuthRequiredError` when configured but signed out (never silently mixes Dexie). Hosted writes emit `manan:data-changed`; `src/lib/database/manan/client.ts` `useMananQuery` listens and reruns. `src/lib/database/active-backend.ts` caches the hosted repo, invalidates on Supabase auth changes and dynamically imports hosted client/repository only after a synchronous `isSupabaseConfigured()` check (no static hosted/Supabase import in the facade/active backend; local initial JS preserved). `src/lib/database/hosted/repositories.ts` + `mappers.ts` cover settings/profile, courses/context/topics/syllabus/progress, notes + revisions, sources/chunks, papers/questions/answers, practice/exam sessions/dates, cards/review logs/study sessions, tutor threads/messages and plan blocks, with `user_id` filters/inserts, batch inserts, soft deletes and mapped JSON metadata for gaps (e.g. `suspendedAt` in `cards.content`), plus `findCourseByCode`, get/create/update/archive/restore topic (custom topics/overrides persisted in `user_settings.settings` JSON since there is no `user_topics` table), `undoReviewGrade`, `getChunk`, `createAttemptAnswers`, `writeAnswerMarking`, `finishAttemptOnce`; tests against an in-memory fake Supabase client. Direct Dexie bypasses are wired through hosted/outbox: `src/features/exams/services/store.ts`, `src/features/plan/services/store.ts`, `src/features/review/services/sources.ts`, `src/features/review/services/undo.ts`, insights refresh no-op removed, and `DbInitializer` skips Dexie seed/open in hosted mode. Offline outbox (`src/lib/offline/outbox.ts`, `src/lib/offline/review-outbox.ts`, flushed by `src/components/system/offline-outbox-sync.tsx`) adds `cancelQueuedReviewGrade(logId)`; hosted undo cancels queued offline grades and restores via the hosted repo; local undo unchanged. **Completed this round:** hosted media/blobs (`src/lib/storage/browser.ts` upload/download helpers + typed errors; `GET /api/uploads/download`; `src/lib/database/hosted/blobs.ts`; facade dispatch for `addBlob`/`getBlob`); hosted account export v2 with base64 media (`/api/account/export`), import (`/api/account/import` + `src/lib/auth/account-import.ts`), delete-all study content/media (`/api/account/data/delete` + `src/lib/auth/account-data.ts`) and settings hosted Data section; hosted `saveAiRawResponse` (`/api/ai/raw` + `src/lib/database/hosted/ai-raw.ts`); atomic writes in `0004_atomic_writes.sql` with hosted `saveNote`/`addSource`/`deleteCourse`/`overrideAnswer`/`undoReviewGrade` calling RPCs (no sequential write steps in those methods; `runRpc` gained `allowNull`; `updated_at` remains trigger-controlled in live Postgres). **Residual gaps:** hosted import/replace is not a single cross-storage transaction (deletes/storage/inserts sequential, media cleanup best-effort); media upload is sign → PUT → complete with cleanup (not one transaction); hosted delete-all deletes tables sequentially after storage removal; local demo helpers (`blobFromRow`, `exportDatabase`/`importDatabase`/`deleteAllData`, storage estimates/counts/metaRows, pure helpers) remain used in local mode; hosted `saveAiRawResponse` is service-role only via the route; no live Supabase smoke test yet. | Verify hosted flows against live Supabase; decide whether import/delete-all need a cross-storage transaction strategy; finish remaining local-only helpers if full Dexie removal is pursued (SPEC transition state). |
| 2 | Hosted AI observability and idempotency | `0002_runtime_durability.sql` adds `apply_review_log_idempotent`, `consume_rate_limit`, `reserve_ai_run`, `complete_ai_run` + audit index; `src/lib/ai/hosted-rate-limit.ts` and `src/lib/ai/hosted-runs.ts` wire durable rate limits into chat/tools/confirm and run reserve/replay/complete into chat (idempotent completed replay, 409 in-progress, raw output stored on completion, failed/cancelled completion, internal cost) with in-memory fallback when unconfigured/injected. `POST /api/ai/raw` + `src/lib/database/hosted/ai-raw.ts` now save hosted browser-originated raw AI responses through a service-role insert (CSRF, auth, rate limit, 256 KB cap). **Not done:** live Supabase RPC unverified; agent tool handlers remain demo/in-memory adapters; no live hosted tool services; cross-instance live run verified only by SQL + mock tests. | Verify RPCs against hosted Supabase; implement hosted agent tool services/state. |
| 3 | Auth production controls | Server hook implemented in `0003_auth_hooks.sql` (valid DOB age 0–120 non-future, 13 disposable domains, under-16 guardian email + `guardian_consent`) and enabled in `supabase/config.toml`; covered by 27 pgTAP assertions run via Docker harness. Optional Turnstile CAPTCHA client (`src/lib/auth/captcha.ts`, `captcha-field.tsx`) wired with commented Supabase config and CSP allowances; no-op when env absent. **Not done:** live hosted Auth hook/CAPTCHA unverified (no hosted project/keys); sign-up/reset server rate limits not configured in Supabase config; custom SMTP/verified guardian flow. | Configure and verify hosted Auth hook, CAPTCHA and sign-up/reset rate limits, custom SMTP before launch. |
| 4 | Monitoring and alerts | `/api/health` exists. Sentry, monitoring and alerts are not configured. | Configure Sentry with PII scrubbing, uptime, alerts and business dashboard before launch. |
| 5 | URL extractor production posture | Rate limiter remains per-instance in-memory; trusted proxy/header deployment config needs review. | Shared rate limit and documented proxy/header configuration before production. |
| 6 | Performance budgets | Final verified build (fresh prod build, service workers blocked, sum JS `encodedBodySize`; lead-measured, recorded in `BUILD-STATE.md`): `/` **152.8 KiB gzip** (down from 175.1; marketing mobile Sheet/Base UI replaced by native portal dialog; still over 120 target because the Next/React shared runtime alone is ~128.7 KiB — **owner decision required on the framework-baseline budget**); `/pricing` 156.7, `/subjects` 155.9; workspace routes **all ≤260**: `/today` 253.9, `/settings` 259.6, `/insights` 251.8, `/plan` 254.7, `/exams` 245.8, `/practice` 250.2, `/review` 248.6, `/courses` 244.2, `/library` 246.1, `/agent` 242.5, `/billing` 245.1, `/account` 249.5 KiB gzip — **PASS** against the 260 workspace target. Changes: workspace layout no longer imports MotionConfig/framer; toast/Today/review/plan/exams/practice-runner converted to CSS motion with reduced-motion support; AgentDrawer, CommandPalette dialog, mobile More sheet and plan/exams/practice/courses/library/settings dialogs lazy-loaded on open; exam-results/session-model route-local pure helpers avoid zod-heavy src/lib imports; PDF import dynamically imports `readPdf`; settings About moved to a server component; settings hosted export/import/delete helpers lazy-loaded so `/settings` stays under 260; marketing SiteHeader native portal menu removes Base UI Sheet/Button (landing −22 KiB). ECharts lazy detail optimisation from earlier remains (~493.5 KiB script gzip on retention detail vs ~708.5 baseline; still heavy but lazy; 0 ECharts on initial routes). Fonts 106,772 B pass; CLS 0. Earlier LCP/readiness runs (recorded before this JS pass, higher host load): landing LCP 404–556 ms unthrottled, 1252 ms Slow4G; Today unthrottled LCP 608 ms/ready 572 ms; Fast4G ready 2885 ms/LCP 2960 ms; Slow4G ready 4067 ms/LCP 4140 ms; 5k-card warm ready 300–468 ms; PDF 40-page/first AI token unrun; field RUM none; throttled timings not re-measured after the JS pass. | Landing target still fails; owner decision on the framework-baseline budget, then re-measure throttled Today if needed. Workspace JS budget now passes. |
| 7 | External/live verification | Live Supabase/Stripe/AI provider calls unrun; live `DEEPSEEK_API_KEY` calibration unrun (`npm run test:marking` still unrun, no provider key); real device/AT testing unrun; legal review pending; NESA research/expansion (Phase 4 last) and landing video (Phase 4 last/optional) not started. **Verified this round:** typecheck/lint/contrast/fonts pass; `npm test` **142 files/1073 tests**; `npm run test:coverage` thresholds pass (statements **65.36%**, branches **56.78%**, functions **59.86%**, lines **67.15%**); `npm run test:rls` **222/222 assertions** across migrations 0001–0004 (63 atomic_writes + 27 auth_hooks + 132 RLS/runtime; Docker Postgres 16 + pgTAP 1.3.2, minimal auth/storage stubs); `npm run build` pass (67 pages, postbuild service worker generated); `npm run test:e2e:prod` 4/4; Chromium+Firefox dev E2E 69 passed/1 skipped; `npm run test:e2e:webkit` 34 passed/1 skipped. `supabase test db` via CLI still unavailable/unrun. | Run live checks with the exact commands in `TEST_PLAN.md`; do not claim passed. |
| 8 | Legal and contact details | Legal pages are drafts pending lawyer review; payment/tool/live calls are mocked in tests; contact details are pre-launch. | Lawyer review and final contact details before charging or launch. |

See `DATA_MODEL.md`, `DECISIONS.md`, `TEST_PLAN.md`, `PRIVACY.md` and `PLAN.md` for detail.
