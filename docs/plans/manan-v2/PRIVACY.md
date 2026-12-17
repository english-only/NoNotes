# Manan v2 — Privacy and Children's Online Privacy Posture

**Status:** engineering/privacy posture for the integrated build (17 December 2026); gate evidence is in `BUILD-STATE.md`. Public legal pages exist as drafts in `app/(marketing)/legal/**`; they require legal review before launch or charging. This document is an engineering/privacy posture, not legal advice. Open items are listed in §8 and `DECISIONS.md`.  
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
- **Age gate:** sign-up collects date of birth. Under-16 accounts require a parent or guardian email and explicit guardian consent. Client-side validation is implemented in `lib/auth/validation.ts`; the profile schema records `guardian_consent` and `guardian_email`.
- **Before production (open):** enforce the age gate and guardian consent server-side via a Supabase Auth hook (or server action), block disposable domains, add bot protection (Turnstile/hCaptcha) on sign-up, rate-limit sign-up/reset, and verify the guardian consent flow with a real email to the guardian. These server-side controls are **not configured or tested yet**; client validation alone is not an authorisation boundary.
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
| AI records | Target: `ai_runs` metadata (model, tokens, credits, latency, status), `ai_tool_calls` args hashes (not raw args), `ai_raw_responses` raw model output, prompts/context sent for a call. Current build persists `ai_tool_calls` audit via service role when hosted; `ai_runs`/`ai_raw_responses` persistence is **not wired yet** (open item). | Correctness, credits, audit, calibration; user can delete raw responses | Raw output never logged in runtime logs. Do not claim raw responses are retained in DB until persistence is wired. |
| Credits and billing | Plan, subscription status, customer ids, purchases, invoices, credit ledger | Provide paid service, receipts, tax/accounting, fraud prevention | Stripe handles card data; Manan does not store card numbers. Service-role write only; owner read. When Supabase service role is configured, `hosted-ledger.ts`/`hosted-store.ts` persist ledger entries, verified Stripe events, purchases and subscription state durably; in-memory demo fallback applies only unhosted/tests. |
| Security/audit | Audit log, rate-limit counters, session metadata, error events (PII scrubbed) | Security, abuse prevention, reliability | No third-party analytics. Hosted confirmation-token hashes stored in `audit_log` metadata with TTL; tool args hashed in `ai_tool_calls`. |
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
- **DeepSeek** and **Particle AI** for hosted AI inference. Prompts/context are sent only for the specific request through the server gateway. Target retention keeps raw output in `ai_raw_responses` for audit/subject to user deletion, but that persistence is **not wired yet** in this build. Verify provider retention/ZDR and data-processing terms before launch; Particle-1 synchronous inference is documented as ZDR by default, but confirm contractually and do not assume file uploads are ZDR.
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
5. Streaming output returns to the browser. When Supabase service role is configured, credits use the durable hosted ledger RPCs (in-memory demo ledger otherwise). `ai_runs`/`ai_raw_responses` persistence is **not wired yet**; target design keeps metadata and raw output there for audit/calibration where the user can delete it. Runtime logs contain no raw prompt/model output and no PII.
6. The AI provider must not use student data for training; contractual terms and ZDR settings must be verified before launch.

### BYOK (client-direct)

- The key and the request go directly from the browser to the user's chosen provider (OpenAI-compatible or Gemini; connector-only providers such as Anthropic are filtered out of browser-direct selection with explanatory copy).
- Manan's server never sees the key or the provider request. Gemini requests carry the key in the `x-goog-api-key` header, never in the URL.
- Transport-level policy enforcement (`lib/ai/manan-ai.ts`, `lib/ai/byok-client.ts`) keeps daily counters in localStorage (20 basic chat / 5 single-item basic marking per UTC day) and throws `locked` for denied features before reading the key or making a network call. Denied features include agent tools, bulk generation, full-paper generation, the hosted Manan persona, cross-feature actions and agent workflows; generation/plan-suggestion flows show honest hosted-credits UI.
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

- Private Supabase Storage bucket `user-media`; path `{user_id}/{asset_id}/{filename}`; RLS policies restrict objects to the owning user's folder; signed URLs for access; never serve user HTML/SVG inline; force `Content-Disposition: attachment`.
- Uploads API (`POST /api/uploads/sign`, `POST /api/uploads/complete`) requires auth, CSRF and an active Pro subscription, allows only 25 MB PDF/PNG/JPEG, verifies magic bytes by downloading the object on completion, removes the object on MIME/size mismatch, and records `media_assets` with actual size. Tests mock the storage boundary; live Supabase Storage upload is unverified.
- Uploaded files are stored per user and never redistributed. Free trial PDFs remain on-device app-level: max 5 MB, only up to 3,000 characters stored, original discarded; paid uploads store the original within quota.
- Database RLS on all 37 tables including same-owner parent checks on child foreign keys; service-role only server-side; secrets never in client bundles; CSP/CSRF/security headers; SSRF-safe URL extraction stores no URL/body/IP in logs and never caches. `supabase/tests/rls_test.sql` has 91 assertions but `supabase test db` has **not** been run (no pgTAP/Supabase CLI).
- Billing: Stripe webhooks verify raw-body signatures, require paid status, `aud` currency, canonical `amount_total` and agreeing metadata, grant idempotently, and persist through the hosted ledger/webhook store when service-role is configured (in-memory fallback otherwise). Live Stripe calls are unverified.
- **Retention:**
  - Active account content: retained until the user deletes it or the account.
  - Soft-deleted user content: hidden from live views; purged on account deletion or documented retention schedule.
  - Account deletion: hard-deletes user rows via auth cascade and removes user storage objects; backups expire according to the Supabase backup window (Pro 7-day backups) and legal retention obligations.
  - Billing/tax records: retained as required by Australian law even after account closure; Privacy Policy names this exception.
  - Support/security logs: retained only as long as needed for security, then deleted or de-identified.
- **Data location:** Sydney hosting is the default; any subprocessor overseas processing must be disclosed and assessed under APP 8.
- **Breach response:** assess and notify affected individuals and the OAIC as required by the Notifiable Data Breaches scheme; keep an incident record.

---

## 7 · Access, correction, export and deletion (APP 12/13 and portability)

- **Export:** `GET/POST /api/account/export` exports the user's rows in a documented JSON envelope (`manan-export/v2`) and offers media export; includes settings and optionally AI raw responses; never includes BYO keys, secrets or other users' data. Local demo mode can export the Dexie workspace as one JSON file.
- **Correction:** profile, cohort, settings, notes and study content are user-editable in the workspace; support route for corrections.
- **Deletion:** `/account` and `POST /api/account/delete` require sign-in, CSRF and typed confirmation; offer export first; service-role path deletes storage objects and auth user with cascade. Show an undo/confirmation window where specified (SPEC §13.2 SET-11) and never silently delete.
- **Access request:** provide a support contact and verify identity/guardian authority before disclosing data.
- **Complaints:** Privacy Policy gives an OAIC complaint path and our contact.

Current implementation state: export/delete routes exist and fail closed when hosted credentials are absent; deletion requires `SUPABASE_SERVICE_ROLE_KEY` server-side. Workspace data still lives in local Dexie repositories in local/demo mode because hosted repositories/RLS-backed workspace sync are not wired yet; hosted auth, billing/ledger, gateway, uploads and account routes exist. None of these hosted paths has been exercised against live Supabase/Stripe/AI services in this phase.

---

## 8 · Legal and compliance checklist before launch

| Item | Status / action |
| --- | --- |
| Privacy Policy (APPs, collection notice, subprocessors, overseas disclosure, retention, complaints) | Draft pages exist in `app/(marketing)/legal/**`; lawyer review required. Contact details are pre-launch. |
| Children's Online Privacy Code readiness (effective 10 Dec 2027) | Client-side age gate + guardian consent validation in place; server-side Auth hook, captcha, sign-up/reset rate limits, verified guardian flow and best-interests review remain **not configured/tested** (open). |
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
| Live-service and legal verification (open) | Live Supabase/Stripe/AI provider calls, pgTAP (`supabase test db`), WebKit E2E (host missing system libs), real device/AT testing and lawyer review remain unrun/unverified; see `BUILD-STATE.md` and `TEST_PLAN.md`. |

This document must be updated whenever a subprocessor, AI flow, storage location or retention rule changes.
