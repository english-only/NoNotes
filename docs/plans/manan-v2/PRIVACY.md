# Manan v2 — Privacy and Children's Online Privacy Posture

**Status:** engineering/privacy posture for the integrated build (17 December 2026); gate evidence is in `BUILD-STATE.md`. Public legal pages exist as drafts in `src/app/(marketing)/legal/**`; they require legal review before launch or charging. This document is an engineering/privacy posture, not legal advice. Open items are listed in §8 and `DECISIONS.md`.  
**Authority:** `SPEC.md` §2.2, §3, §14, §16, §17.7, §19; `PRIVACY.md` records the engineering commitments and open legal items.

> **Important dates.**
> - **Privacy Act 1988 (Cth) and Australian Privacy Principles (APPs)** apply now.
> - **Children's Online Privacy Code:** registered **10 December 2026**, enforceable **10 December 2027**, covering educational apps and AI chatbots. Manan must be designed to meet it before enforcement, and before any public launch with minors.
> - **Unfair trading practices regime** begins 1 July 2027; subscription disclosure and easy-cancellation duties apply.
> - Legal counsel must review Terms, Privacy Policy, Collection Notice, AI Notice, Acceptable Use, Refunds and Parent/Guardian information before charging or production launch.

---

## 1 · Principles and commitments

1. **Student data is hosted in Sydney, not sold, and not used to train AI models.**
2. **No third-party analytics, no ads, no tracking pixels, no social pixels.** First-party `analytics_events` only if used, under our own control.
3. **Data minimisation.** Collect only what the study workspace needs: account email and name, date of birth/age gate and guardian details when under 16, cohort year, courses, study content and billing identifiers.
4. **No school/teacher accounts in v2**, no social feeds, no public profiles, no native app.
5. **Privacy by design and default:** private storage bucket, RLS on all tables, server-only secrets, no raw model output in logs.
6. **Honest choices:** export and delete are real; no dark patterns, no unblocked nagging, no shame about money.
7. **Own words and copyright:** no NESA text is shipped, stored in catalogue seeds, used as marking fixtures or reproduced in marketing. Manan links to official NESA/NSW pages.

---

## 2 · Children's Online Privacy Code and age gate

- Manan targets HSC students, many of whom are under 18 and some under 16.
- **Age gate:** sign-up collects date of birth. Under-16 accounts require a parent or guardian email and explicit guardian consent. Client-side validation is implemented in `src/lib/auth/validation.ts`; the profile schema records `guardian_consent` and `guardian_email`. Server-side enforcement exists in `supabase/migrations/0003_auth_hooks.sql`: `public.hook_before_user_created(event jsonb)` (security definer, executable only by `supabase_auth_admin`) requires a valid non-future DOB with age 0–120, blocks 13 seeded disposable email domains (`public.disposable_email_domains`), and requires guardian email + `guardian_consent` for under-16, returning GoTrue error objects or `{}`; `supabase/config.toml` enables the hook.
- **Bot protection:** optional Cloudflare Turnstile CAPTCHA (`src/lib/auth/captcha.ts`, `src/features/auth/components/captcha-field.tsx`) loads only when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set; auth helpers pass an optional `captchaToken` and forms require the human check when configured; CSP allows `challenges.cloudflare.com`. Disabled/no-op when the env var is absent; Supabase CAPTCHA config is still commented in `supabase/config.toml`.
- **Before production (open):** live hosted Auth hook/CAPTCHA execution is unverified (no hosted project/keys); sign-up/reset server rate limits are not configured in Supabase config; verify the guardian consent flow with a real email to the guardian and configure custom SMTP. Server hook SQL is covered by 27 pgTAP assertions run via the Docker harness (minimal stubs, not hosted Auth). Client validation alone is not an authorisation boundary.
- **Best interests of the child:** default to private, minimal data, no behavioural advertising, no profiling for marketing, no sale, no training on student content, no public sharing in v2.
- **Plain-language notices:** Terms, Privacy Policy, Collection Notice, AI Notice, Acceptable Use, Refunds and Parent/Guardian info must explain what is collected, why, who it is shared with (subprocessors), how AI works, and how to access/correct/export/delete data or complain.
- **Parent/guardian requests:** provide a contact route to access, correct or delete a minor's data, and verify the requester's authority before acting.
- **Data retention:** keep personal data only while the account is active or as required by law (for example tax/billing records). Account deletion removes user rows and storage objects, subject to legal retention exceptions stated in the Privacy Policy.

---

## 3 · What data Manan holds

| Category | Examples | Purpose | Notes |
| --- | --- | --- | --- |
| Account identity | Email, name, auth metadata, date of birth/age-gate result, guardian email/consent for under 16 | Login, age gate, guardian consent, support | Never sold; RLS owner-only; Auth user cascade on deletion. |
| Study profile | Cohort year, courses, study settings, study window, daily goal, reading/appearance preferences | Cohort-correct syllabus resolution and workspace personalisation | Hosted in Postgres. |
| Student content | Notes, blocks, revisions, sources, uploaded files/chunks, cards, FSRS state, questions, answers, marks, error tags, exam attempts, plan blocks, study sessions, tutor messages | Core study workspace | Owned by the student. Uploads stored per user in private bucket; never redistributed. |
| AI records | `ai_runs` metadata (model, tokens, credits, latency, status, internal provider cost), `ai_tool_calls` args hashes (not raw args), `ai_raw_responses` raw model output, prompts/context sent for a call. When service-role is configured, `src/lib/ai/hosted-runs.ts` persists runs via `reserve_ai_run`/`complete_ai_run` and stores raw output in `ai_raw_responses` only on completed runs (failed/cancelled runs store no raw output); `ai_tool_calls` audit persists via service role. Browser-originated hosted `saveAiRawResponse` posts to `/api/ai/raw` (CSRF, auth, in-memory rate limit, 256 KB cap), which inserts `user_id`/`kind`/`raw_output` via service role; direct browser table writes are forbidden. SQL + mock tested; live Supabase RPC unverified; in-memory fallback when unconfigured/tests. | Correctness, credits, audit, calibration; user can delete raw responses | Raw output never logged in runtime logs. Raw-response persistence is wired for hosted mode (including the `/api/ai/raw` route) but not yet verified against a live Supabase project. |
| Credits and billing | Plan, subscription status, customer ids, purchases, invoices, credit ledger | Provide paid service, receipts, tax/accounting, fraud prevention | Stripe handles card data; Manan does not store card numbers. Service-role write only; owner read. When Supabase service role is configured, `hosted-ledger.ts`/`hosted-store.ts` persist ledger entries, verified Stripe events, purchases and subscription state durably; in-memory demo fallback applies only unhosted/tests. |
| Security/audit | Audit log, rate-limit counters, session metadata, error events (PII scrubbed) | Security, abuse prevention, reliability | No third-party analytics. Hosted confirmation-token hashes stored in `audit_log` metadata with TTL; hosted rate-limit counters stored as `audit_log` rows via `consume_rate_limit` when configured; tool args hashed in `ai_tool_calls`. Disposable email domain lookup table is reference data only, RLS locked to `service_role` read. Hosted account import rejects financial, credit, AI-audit and analytics tables, forces `user_id`, validates referential integrity and checks media magic bytes; delete-all keeps auth user, profile, billing/credit/audit rows. |
| BYOK keys | User's own provider API key | Optional client-direct AI calls | **Never sent to Manan servers**, never in DB, logs, URLs, exports, analytics or fixtures. Session-only by default. Optional encrypted remember is device-bound: PBKDF2-SHA-256 (≥210,000 iterations) with random salt and a random device secret in IndexedDB derives the AES-GCM-256 key; random 12-byte IV; ciphertext only in local storage. It is not passphrase-protected — clearing IndexedDB/forgetting discards the key. Gemini sends the key in `x-goog-api-key`, never in a URL. |

Do not collect: precise location, contacts, camera/microphone, advertising identifiers, biometric data, or unnecessary identity documents. Do not use uploaded content for model training.

---

## 4 · Hosting and subprocessors

Primary hosting is Sydney, Australia:

- **Supabase Pro** database, Auth and Storage in **`ap-southeast-2` Sydney** (region immutable at creation).
- **Vercel Pro** functions in **`syd1` Sydney** via `vercel.json`; static/marketing assets may be served from a global CDN.
- **Stripe AU** for payments. Card data is handled by Stripe; Manan receives customer/subscription/payment metadata and invoices.
- **Resend or Brevo** for transactional email (verification, magic links, password reset, renewal reminders, guardian consent if used). Custom SMTP from day one.
- **Sentry** (planned; **not configured** in this build) for error monitoring with PII scrubbed before send. Verify data-processing terms and region before enabling.
- **DeepSeek** and **Particle AI** for hosted AI inference. Prompts/context are sent only for the specific request through the server gateway. When Supabase service-role is configured, completed raw output is stored in `ai_raw_responses` for audit, subject to user deletion (failed/cancelled runs store no raw output); persistence is wired and mock/SQL tested but not yet verified against live Supabase. Verify provider retention/ZDR and data-processing terms before launch; Particle-1 synchronous inference is documented as ZDR by default, but confirm contractually and do not assume file uploads are ZDR.
- **Cloudflare R2** (optional later) for overflow/backups; not used for primary storage in this phase.

Subprocessor rules:
- Maintain a current list in the Privacy Policy with purpose and location; notify users of material changes.
- Use contractual safeguards and disclosure for any overseas processing; do not send personal information to a provider that trains on it or resells it.
- No third-party analytics providers. No Google Fonts (fonts self-hosted), reducing third-party requests.
- Live provider calls, Stripe live mode and Supabase provisioning require owner approval; none are proven in this environment.

---

## 5 · AI data flow and notices

### Hosted gateway (subscription credits)

1. The user sends a prompt with selected workspace context (notes, sources, questions, rubric, course/syllabus scope).
2. `/api/ai/chat` requires CSRF, authenticates the user, enforces a 1 MB body cap, checks rate limit and credits, holds credits and builds a server-only prompt. Model and prompt role come from the server-side action only (client `promptRole` is dropped), with per-action token ceilings.
3. Untrusted student content is fenced as data; prompt injection must not redirect tools or reveal prompts.
4. The request is sent to the selected model provider (DeepSeek V4.1 Flash or Particle-1) through the server gateway. The AI Notice must state that content needed for the request is processed by the AI provider.
5. Streaming output returns to the browser. When Supabase service role is configured, credits use the durable hosted ledger RPCs (in-memory demo ledger otherwise), rate limits use `consume_rate_limit`, and chat reserves/completes an `ai_runs` row via `reserve_ai_run`/`complete_ai_run`, storing raw output in `ai_raw_responses` on completion only; `ai_tool_calls` audit stores args hashes. Browser-side hosted marking/generation/tutor flows that save raw output do so through `POST /api/ai/raw` (CSRF, auth, in-memory rate limit, 256 KB cap; service-role insert of `user_id`/`kind`/`raw_output`). These are SQL + mock tested, not yet verified against live Supabase; in-memory fallback applies when unconfigured/tests. Runtime logs contain no raw prompt/model output and no PII.
6. The AI provider must not use student data for training; contractual terms and ZDR settings must be verified before launch.

### BYOK (client-direct)

- The key and the request go directly from the browser to the user's chosen provider (OpenAI-compatible or Gemini; connector-only providers such as Anthropic are filtered out of browser-direct selection with explanatory copy).
- Manan's server never sees the key or the provider request. Gemini requests carry the key in the `x-goog-api-key` header, never in the URL.
- Transport-level policy enforcement (`src/lib/ai/manan-ai.ts`, `src/lib/ai/byok-client.ts`) keeps daily counters in localStorage (20 basic chat / 5 single-item basic marking per UTC day) and throws `locked` for denied features before reading the key or making a network call. Denied features include agent tools, bulk generation, full-paper generation, the hosted Manan persona, cross-feature actions and agent workflows; generation/plan-suggestion flows show honest hosted-credits UI.
- BYOK gets only the minimal basic BYOK prompt (never the hosted Manan tutor/socratic prompt or tools). Remembered keys are device-bound encrypted locally (PBKDF2-SHA-256 210,000 iterations + random salt/device secret, AES-GCM-256 random IV) and never leave the device.
- The user's provider's own privacy terms apply to that direct call; the AI Notice must say this plainly.

### AI notice requirements

- State which features use hosted credits and which can use a BYO key.
- State what content is sent, to whom, and why.
- State that AI marks are estimates, not official marks, and that NESA/school rules for assessed work always apply.
- State that model output is not used to train Manan's models and student content is not sold.
- Provide a way to use non-AI paths (manual notes, self-marking, manual review) without any AI call.

---

## 6 · Storage, security and retention

- Private Supabase Storage bucket `user-media`; path `{user_id}/{asset_id}/{filename}`; RLS policies restrict objects to the owning user's folder; signed URLs for access; never serve user HTML/SVG inline; PDFs force `Content-Disposition: attachment` and images `inline` with `nosniff` and `Cache-Control: private, no-store`.
- Uploads API (`POST /api/uploads/sign`, `POST /api/uploads/complete`) requires auth, CSRF and an active Pro subscription, allows only 25 MB PDF/PNG/JPEG, verifies magic bytes by downloading the object on completion, removes the object on MIME/size mismatch, and records `media_assets` with actual size. Browser note-image helper `src/lib/storage/browser.ts` validates PNG/JPEG and 25 MB before CSRF sign → PUT signedUrl → complete and uses typed errors. `GET /api/uploads/download?assetId=` requires auth (demo rejected), rate-limits 60/min per user in memory, looks up `media_assets` by asset id and authenticated `user_id` with service role, downloads from the private bucket, enforces allowlisted MIME and the 25 MB cap, and returns safe headers plus created/width/height metadata headers. Upload is multi-step with cleanup (not one transaction). Tests mock the storage boundary; live Supabase Storage upload/download are unverified.
- Uploaded files are stored per user and never redistributed. Free trial PDFs remain on-device app-level: max 5 MB, only up to 3,000 characters stored, original discarded; paid uploads store the original within quota.
- Database RLS on all 38 public tables (37 application tables + `disposable_email_domains` auth-hook lookup, RLS locked to `service_role` select) including same-owner parent checks on child foreign keys; `0004_atomic_writes.sql` adds five `security definer` atomic workspace RPCs with `search_path = ''`, `auth.uid() = p_user_id OR auth.role() = 'service_role'` guard, advisory locks and grants limited to `authenticated`/`service_role` (execute revoked from `public`/`anon`); service-role only server-side; secrets never in client bundles; CSP/CSRF/security headers; SSRF-safe URL extraction stores no URL/body/IP in logs and never caches. pgTAP runs against real Postgres 16 + pgTAP 1.3.2 via Docker harness `npm run test:rls` (`scripts/checks/run-rls-docker.sh`, minimal auth/storage stubs): **222/222 assertions pass** across migrations 0001–0004 (63 `atomic_writes_test.sql` + 27 `auth_hooks_test.sql` + 132 `rls_test.sql`); `supabase test db` via the Supabase CLI and any hosted apply remain unrun.
- Billing: Stripe webhooks verify raw-body signatures, require paid status, `aud` currency, canonical `amount_total` and agreeing metadata, grant idempotently, and persist through the hosted ledger/webhook store when service-role is configured (in-memory fallback otherwise). Live Stripe calls are unverified.
- **Retention:**
  - Active account content: retained until the user deletes it or the account.
  - Soft-deleted user content: hidden from live views; purged on account deletion or documented retention schedule.
  - Delete-all study data (`POST /api/account/data/delete` with `{ confirm: "DELETE" }`): removes media storage under the user prefix, then deletes the user's study content and settings tables sequentially; keeps auth user, `profiles`, subscriptions/purchases/credit ledger/audit/analytics. Not one transaction; a failure returns an error rather than reporting success.
  - Account deletion: `/api/account/delete` hard-deletes the auth user and storage objects via service role; auth cascade removes remaining user rows; backups expire according to the Supabase backup window (Pro 7-day backups) and legal retention obligations.
  - Billing/tax records: retained as required by Australian law even after account closure; Privacy Policy names this exception.
  - Support/security logs: retained only as long as needed for security, then deleted or de-identified.
- **Data location:** Sydney hosting is the default; any subprocessor overseas processing must be disclosed and assessed under APP 8.
- **Breach response:** assess and notify affected individuals and the OAIC as required by the Notifiable Data Breaches scheme; keep an incident record.

---

## 7 · Access, correction, export and deletion (APP 12/13 and portability)

- **Export:** `GET /api/account/export` exports the user's rows in a documented JSON envelope (`manan-export/v2`) with `media` base64 entries downloaded through service-role admin storage (fails explicitly with no partial export if media rows exist without admin credentials); includes settings and user-scoped records; never includes BYO keys, secrets or other users' data. Local demo mode can export the Dexie workspace as one JSON file (`manan-export`).
- **Import:** `POST /api/account/import` requires sign-in, CSRF, a 50 MB body cap and a zod `manan-export/v2` schema. A strict allowlist of 22 safe content tables rejects billing, credit, AI-audit and analytics tables; every row's `user_id` is forced to the authenticated account; referential integrity is checked; merge skips conflicting existing/foreign ids; replace clears the user's safe content rows and storage under the user prefix before writing; embedded media base64 is validated by magic bytes, uploaded to private `${userId}/${assetId}/${safeName}` and cleaned up best-effort on failure; the response returns structured counts. It is **not a single cross-storage transaction** (deletes, storage removal, row inserts and media uploads run sequentially; cleanup is best-effort).
- **Correction:** profile, cohort, settings, notes and study content are user-editable in the workspace; support route for corrections.
- **Deletion:** `/account` and Settings Data expose delete-all study data (`POST /api/account/data/delete`, CSRF, auth, `{ confirm: "DELETE" }`): media storage is removed first, then study content/settings rows sequentially; auth user, `profiles`, billing/credit/audit/analytics are kept. Full account deletion (`POST /api/account/delete`) requires CSRF and typed confirmation and deletes storage objects and the auth user with service role/cascade. Offer export first; never silently delete.
- **Access request:** provide a support contact and verify identity/guardian authority before disclosing data.
- **Complaints:** Privacy Policy gives an OAIC complaint path and our contact.

Current implementation state: hosted export/import/delete-all and account-delete routes exist and fail closed when hosted credentials are absent; service-role operations require `SUPABASE_SERVICE_ROLE_KEY` server-side. The repository facade (`src/lib/database/manan/repositories.ts`) dispatches workspace reads/writes to hosted repositories (`src/lib/database/hosted/repositories.ts` + `mappers.ts`) when Supabase is configured and signed in, uses the unchanged Dexie local/demo implementation only when Supabase is unconfigured, and throws `HostedAuthRequiredError` when configured but signed out (no silent mixing). Hosted writes emit `manan:data-changed`; the offline review outbox queues and flushes hosted grades and cancels queued grades on hosted undo. Hosted note-image blobs (`addBlob`/`getBlob` via `/api/uploads/sign|complete|download`), hosted `saveAiRawResponse` (`/api/ai/raw`, service-role only via route) and atomic RPCs (`0004_atomic_writes.sql` for `saveNote`/`addSource`/`deleteCourse`/`overrideAnswer`/`undoReviewGrade`) are implemented. Residual gaps: hosted import/replace is not a single cross-storage transaction (deletes/storage/inserts sequential, cleanup best-effort); media upload is sign+PUT+complete with cleanup; hosted delete-all deletes tables sequentially; local demo helpers (`blobFromRow`, `exportDatabase`/`importDatabase`/`deleteAllData`, storage estimates/counts/metaRows, pure helpers) remain used in local mode; `updated_at` remains trigger-controlled in live Postgres. Hosted auth/billing/ledger, gateway runtime durability, uploads and account routes exist. None of these hosted paths has been exercised against live Supabase/Stripe/AI services in this phase.

---

## 8 · Legal and compliance checklist before launch

| Item | Status / action |
| --- | --- |
| Privacy Policy (APPs, collection notice, subprocessors, overseas disclosure, retention, complaints) | Draft pages exist in `src/app/(marketing)/legal/**`; lawyer review required. Contact details are pre-launch. |
| Children's Online Privacy Code readiness (effective 10 Dec 2027) | Client-side age gate + guardian consent validation and server Auth hook (`0003_auth_hooks.sql`, disposable domains, under-16 guardian email/consent) in place and SQL-tested via Docker pgTAP (27 assertions); optional Turnstile CAPTCHA client wired (no-op absent env). Live hosted Auth hook/CAPTCHA unverified; sign-up/reset server rate limits, verified guardian flow and best-interests review remain **open**. |
| Error monitoring and alerts | Sentry/monitoring/alerts **not configured**; `/api/health` exists. |
| Terms of Service | Draft exists; must cover consumer guarantees, subscriptions, acceptable use, AI estimates, NESA copyright. |
| AI Notice | Draft exists; must match actual hosted/BYOK data flows and model list (DeepSeek V4.1 Flash + Particle-1 only). |
| Refunds and cancellation | Draft exists; ACCC consumer guarantees, two-click cancel, no "all sales final", no card surcharge. |
| Acceptable use / academic integrity | Draft exists; follow school/NESA assessment rules, no cheating facilitation. |
| Unfair trading practices regime (1 Jul 2027) | Subscription disclosure, pricing honesty, easy cancellation, no dark patterns. |
| Spam Act (renewal reminders/emails) | Consent and unsubscribe rules for non-transactional email. |
| NESA copyright | Own words only, official links out, no syllabus PDFs or text, no NESA fixtures; legal review before Phase 4 content expansion. |
| GST / ATO | GST-inclusive display if registered, tax treatment stated at checkout, Stripe Tax optional; not yet registered. |
| Direct marketing | No sale, no rental, no third-party marketing lists. |
| Live-service and legal verification (open) | pgTAP passes via Docker harness (**222/222 assertions** across migrations 0001–0004: 63 atomic_writes + 27 auth_hooks + 132 RLS/runtime); WebKit E2E via Playwright Docker (34 passed/1 skipped); Chromium+Firefox dev E2E 69 passed/1 skipped; prod E2E 4/4; Vitest **142 files/1073 tests** with coverage thresholds passing (statements 65.36%, branches 56.78%, functions 59.86%, lines 67.15%); build 67 pages with service worker generated. Live Supabase/Stripe/AI provider calls, live marking calibration (`npm run test:marking`), `supabase test db` via CLI, real device/AT testing and lawyer review remain unrun/unverified; see `BUILD-STATE.md` and `TEST_PLAN.md`. |

This document must be updated whenever a subprocessor, AI flow, storage location or retention rule changes.
