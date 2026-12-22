# Manan v2 — Data Model

**Status:** build integrated pending owner review (17 December 2026)  
**Authority:** `SPEC.md` §15 is the contract. This document maps that contract to the current Postgres/Supabase migration and notes the local/demo adapter and migration process.  
**SQL of record today:** `supabase/migrations/0001_init.sql` + `supabase/migrations/0002_runtime_durability.sql` + `supabase/migrations/0003_auth_hooks.sql` + `supabase/migrations/0004_atomic_writes.sql`  
**Hand-written row types:** `src/lib/database/hosted/types.ts` (replace with generated types once linked via `supabase gen types typescript --linked`).

> **Current-state note.** `0001_init.sql` is a migration with no deployed database, so the §8 schema gaps were closed by editing it in place rather than adding a new migration. `0002_runtime_durability.sql` adds the offline review replay, rate-limit and AI-run reservation/completion RPCs (§2.5) plus the `audit_log_user_action_created_idx` index. `0003_auth_hooks.sql` adds the auth-hook lookup table `public.disposable_email_domains` and `public.hook_before_user_created(event jsonb)` (§2.6); public table count is now **38** (37 application tables + 1 auth-hook lookup table). `0004_atomic_writes.sql` adds five `security definer` atomic workspace-write RPCs (§2.7) and adds no tables. None of these migrations has been applied to a hosted project in this environment and no hosted credentials were used. **SQL tests now run via `npm run test:rls` against real Postgres 16 + pgTAP 1.3.2 in a Docker harness** (`scripts/checks/run-rls-docker.sh`, `scripts/checks/pgtap`, minimal auth/storage stubs): **222/222 assertions pass** across migrations 0001–0004 (63 `atomic_writes_test.sql` + 27 `auth_hooks_test.sql` + 132 `rls_test.sql`). `supabase test db` via the Supabase CLI and any hosted project apply remain unrun. Remaining non-schema gaps are recorded in §8.

---

## 1 · Conventions

| Rule | Implementation |
| --- | --- |
| Keys | `uuid primary key default gen_random_uuid()`. Offline-created rows use client-generated UUIDv7 (fallback v4) so review outbox replay is idempotent. Never reuse ids. |
| Time | `timestamptz` everywhere, not epoch milliseconds. Local plan dates use a local `YYYY-MM-DD` string per SPEC §11. |
| Ownership | Every user-scoped table has `user_id uuid not null default auth.uid() references auth.users(id) on delete cascade`. |
| Soft delete | User content tables carry `deleted_at timestamptz`. Live queries filter `deleted_at is null`. Catalogue rows are versioned, not soft-deleted. |
| Hard delete | Account deletion hard-deletes user rows (auth.users cascade) and storage objects. |
| JSONB | Document-shaped values: note blocks, settings, AI payloads, rubric criteria arrays, exam structure, FSRS state, plan metadata, source metadata. Typed columns for anything queried or filtered. |
| Validation | Server routes and repositories validate with zod at the boundary; DB constraints/checks enforce invariants. |
| Updated time | `updated_at` maintained by `private.set_updated_at()` trigger on mutable tables. |
| Search | Generated `tsvector` columns on `notes.title` and `chunks.content`, plus `pg_trgm` GIN indexes; all searches filter by `user_id`. |
| Ordering | Explicit sort columns (`sort_order`) then `created_at`, then `id`. |

---

## 2 · Tables (37 application tables from SPEC §15, `blobs` represented as `media_assets`, plus 1 auth-hook lookup table = 38 public tables)

`0001_init.sql` creates exactly 37 application tables covering every table named in SPEC §15; `blobs` is represented as `media_assets`. `0003_auth_hooks.sql` adds the 38th public table, `disposable_email_domains`, which is auth-hook reference data rather than application data; the existing RLS test still asserts the 37 application tables, and the 27 auth-hook assertions cover the new table/function.

### 2.1 Catalogue (public read, service-role write)

| Table | Purpose | Key columns in `0001_init.sql` |
| --- | --- | --- |
| `courses` | Course catalogue. 24 identities, 23 selectable; stable Manan slug, never the NESA code as slug. | `id`, `slug` unique, `title`, `description`, `nesa_code`, `preliminary_code`, `kla` (default `''`), `selectable` (default true), `colour`, `sort_order` (default 0), `is_active`, timestamps |
| `syllabus_versions` | One row per NESA syllabus document, shared across courses without forking. | `id`, `code` unique, `title`, `course_slugs text[]` (default `'{}'`), `year`, `implementation_year`, `implementation_note`, `first_hsc_year`, `last_hsc_year`, `status` check (`current`/`future`/`superseded`), `source_url` not null, `checked_at date` not null, `is_derived` (default false), timestamps; checks `last_hsc_year is null or last_hsc_year >= first_hsc_year` and `first_hsc_year >= implementation_year` |
| `course_syllabus` | Many-to-many course ↔ document join; shared documents (English Extension 1/2, Mathematics Standard 1/2). | `id`, `course_id`, `syllabus_version_id` (`on delete restrict`), `is_primary`, `unique(course_id, syllabus_version_id)` |
| `syllabus_modules` | Module tree under a syllabus version. | `id`, `syllabus_version_id`, `code`, `title`, `sort_order` |
| `topics` | Topic tree under a module. | `id`, `syllabus_module_id`, `code`, `title`, `sort_order` |
| `content_points` | Own-words outcomes/summaries under a topic. Never NESA text. | `id`, `topic_id`, `code`, `statement`, `sort_order` |

### 2.2 User workspace (owner CRUD via RLS)

| Table | Purpose | Key columns |
| --- | --- | --- |
| `profiles` | Display name, cohort year, guardian consent flag/email. | `user_id` PK, `display_name`, `cohort`, `guardian_consent`, `guardian_email` |
| `user_settings` | Theme/appearance/study window/daily goal/reading size/density/key preference flags (never key material). In the hosted adapter, custom course topics/overrides are also persisted here in `settings` JSON because there is no `user_topics` table. | `user_id` PK, `settings jsonb` |
| `user_course_context` | Enrolment for a user, resolved syllabus version and cohort. | `id`, `user_id`, `course_id`, `syllabus_version_id`, `cohort`, `settings jsonb`, `unique(user_id, course_id)` |
| `progress` | Per-user, per-course, per-content-point coverage/mastery. Scoped by `course_id` so shared documents never share progress across courses (SPEC §6.2/§6.7). | `id`, `user_id`, `course_id` (`on delete cascade`), `content_point_id`, `state`, `mastery`, `last_reviewed_at`, `unique(user_id, course_id, content_point_id)` |
| `notes` | Note with block JSON, course/topic tags, FTS. | `id`, `user_id`, `course_id`, `topic_id`, `title`, `blocks jsonb`, `search_vector`, `deleted_at` |
| `note_revisions` | Immutable snapshots, up to 20 per note; pruning in same transaction as note update. | `id`, `note_id`, `user_id`, `title`, `blocks jsonb`, `created_at` |
| `media_assets` | Per-user file metadata for private storage. | `id`, `user_id`, `storage_path` unique, `mime_type`, `size_bytes`, `width`, `height`, `sha256`, `metadata`, `deleted_at` |
| `sources` | Imported text/PDF/URL/image sources. | `id`, `user_id`, `course_id`, `topic_id`, `kind` (`pdf`/`url`/`text`/`image`), `title`, `url`, `storage_path`, `metadata`, `deleted_at` |
| `chunks` | Searchable source chunks with citations and FTS. | `id`, `user_id`, `source_id`, `content`, `chunk_index`, `token_count`, `metadata`, `search_vector` |
| `papers` | Practice/exam paper structure and duration. | `id`, `user_id`, `course_id`, `source_id`, `kind`, `title`, `structure jsonb`, `duration_minutes`, `deleted_at` |
| `questions` | Generated/imported questions with criteria and marks. | `id`, `user_id`, `paper_id`, `topic_id`, `kind` check (`mc`/`short`/`extended`, default `short`), `origin` check (`generated`/`imported`, default `generated`), `prompt`, `model_answer`, `criteria jsonb`, `marks` check `>= 0`, `sort_order`, `deleted_at` |
| `answers` | Student answer, self/AI marks, criterion scores, error kinds, quote + next step, AI audit link. AI marks remain estimates (`is_estimate`) and are never presented as official. | `id`, `user_id`, `question_id`, `response`, `marks_awarded`, `mark_total` check `null or >= 0`, `ai_mark`, `is_estimate` (default false), `criteria_scores jsonb`, `error_kinds text[]` check subset of the six-kind closed list, `quoted_answer`, `next_step`, `feedback`, `ai_raw_response_id` (`on delete set null`), `deleted_at` |
| `error_overrides` | Additive manual override of an AI/self error tag with audit trail. | `id`, `user_id`, `answer_id`, `error_kind` check in closed list (`missing-cause`/`no-evidence`/`term-misuse`/`structure`/`unsupported-claim`/`unfinished`), `note` |
| `practice_sessions` | Practice session state and timing. | `id`, `user_id`, `paper_id`, `mode`, `state jsonb`, `started_at`, `completed_at` |
| `exam_attempts` | Reload-safe timed attempt state; one submission per attempt enforced in the database layer. | `id`, `user_id`, `paper_id`, `state jsonb`, `started_at`, `submitted_at`, `time_spent_seconds` |
| `exam_dates` | Real exam date rows, not `meta`. | `id`, `user_id`, `course_id`, `title`, `exam_at`, `deleted_at` |
| `cards` | FSRS cards. `fsrs` JSONB holds pinned `ts-fsrs` 5.4.1 state; `due` indexed. | `id`, `user_id`, `note_id`, `topic_id`, `content jsonb`, `fsrs jsonb`, `due`, `deleted_at` |
| `review_logs` | Immutable review history; one row per rating. | `id`, `user_id`, `card_id`, `rating` 1–4 check, `duration_ms`, `review jsonb`, `created_at` |
| `study_sessions` | Time-studied sessions with single definition (120 s idle, 3 h cap, never Settings/Insights/Library list). | `id`, `user_id`, `course_id`, `source`, `started_at`, `ended_at`, `duration_seconds` |
| `tutor_threads` | Agent/tutor conversation threads. | `id`, `user_id`, `course_id`, `title`, `deleted_at` |
| `tutor_messages` | Thread messages with role and metadata; context scope recorded. | `id`, `user_id`, `thread_id`, `role`, `content`, `metadata` |
| `plan_blocks` | Proposed study blocks; moving never touches cards/review_logs/answers. | `id`, `user_id`, `course_id` nullable, `title`, `date date not null` (local `YYYY-MM-DD`), `kind` check (`review`/`study`/`practice`/`paper`), `minutes` check `> 0`, `state` check (`planned`/`done`/`skipped`, default `planned`), `moved_from date`, `order_index` (default 0), `reason`, `metadata`, `deleted_at` |

### 2.3 AI, money, credits, audit and internal events (owner read, service-role write)

| Table | Purpose | Key columns |
| --- | --- | --- |
| `ai_runs` | Every gateway run: model, status, credits, token usage, internal provider cost, latency, idempotency key, error code. No raw prompt/output. | `id`, `user_id`, `kind`, `model`, `status`, `credits`, `input_tokens`, `output_tokens`, `provider_cost_aud`, `latency_ms`, `idempotency_key`, `error_code` |
| `ai_tool_calls` | Audit of agent tool calls with args hash, not raw args. | `id`, `user_id`, `ai_run_id`, `tool_name`, `args_hash`, `status` |
| `ai_raw_responses` | Raw model output kept for audit/calibration; user may read and delete own rows. | `id`, `user_id`, `ai_run_id`, `kind`, `raw_output` |
| `credit_ledger` | Append-only ledger of grants, holds, settles, refunds and purchases. Balance = sum of entries. Trigger blocks UPDATE; only select/insert for service role. Service-role RPCs in §2.4 perform atomic hold/settle/refund/grant. | `id`, `user_id`, `kind` check, `credits`, `ref`, `hold_id`, `idempotency_key`, `created_at` |
| `subscriptions` | Stripe subscription state. | `id`, `user_id`, `stripe_customer_id`, `stripe_subscription_id`, `plan` (`free`/`pro`), `status`, `interval`, period dates, `cancel_at_period_end` |
| `purchases` | Stripe top-up purchases and granted credits. | `id`, `user_id`, `stripe_checkout_session_id` unique, `amount_aud`, `credits`, `status` |
| `subscriptions_events` | Processed Stripe events for idempotency. | `id`, `stripe_event_id` unique, `user_id`, `type`, `processed_at` |
| `audit_log` | Security/product audit events. | `id`, `user_id`, `action`, `entity_type`, `entity_id`, `metadata` |
| `analytics_events` | First-party product analytics events only; no third-party analytics. | `id`, `user_id`, `event_name`, `properties`, `created_at` |

Rights:
- User-scoped workspace tables: select, insert, update, delete (subject to RLS ownership).
- AI/money/audit tables: authenticated select own only; writes via service-role server routes. Exception: `ai_raw_responses` also grants owner delete (SPEC §14.8).
- `credit_ledger`: authenticated select own; service-role select/insert; no update/delete grant; `private.prevent_credit_ledger_update()` trigger enforces append-only.
- Catalogue: anon + authenticated select; service-role all.
- Billing RPCs (§2.4): execute revoked from `public`, `anon`, `authenticated`; granted only to `service_role`.
- Runtime RPCs (§2.5): `apply_review_log_idempotent` execute granted to `authenticated` (own `user_id` only, or `auth.role() = 'service_role'`) and `service_role`, revoked from `public`/`anon`; `consume_rate_limit`, `reserve_ai_run` and `complete_ai_run` execute revoked from `public`, `anon`, `authenticated` and granted only to `service_role`.
- Auth-hook objects (§2.6): `disposable_email_domains` RLS enabled, all privileges revoked from `public`/`anon`/`authenticated`, `select` granted to `service_role` only; `hook_before_user_created` security definer with `search_path = ''`, execute revoked from `public`/`anon`/`authenticated` and granted only to `supabase_auth_admin`.
- Atomic workspace RPCs (§2.7): `save_note_atomic`, `add_source_atomic`, `delete_course_atomic`, `override_answer_atomic`, `undo_review_log_atomic` execute revoked from `public`/`anon` and granted to `authenticated` and `service_role`; each checks `auth.uid() = p_user_id OR auth.role() = 'service_role'` (`42501` on mismatch).

### 2.4 Service-role billing RPCs

All functions are `language plpgsql`, `security definer`, `set search_path = ''`, fully qualify `public.*` tables, and have `execute` revoked from `public`, `anon`, `authenticated` with `grant execute ... to service_role` only. They are in `public` so the server-side service-role Supabase client can call them via `.rpc(...)`. `credit_ledger` holds remain serialised per user with `pg_advisory_xact_lock(hashtext(p_user_id::text))`.

| Function | Returns | Contract |
| --- | --- | --- |
| `public.credit_ledger_balance(p_user_id uuid)` | `integer` | Sum of `credits` for the user (`0` when no rows). |
| `public.credit_ledger_hold(p_user_id uuid, p_credits integer, p_ref text default null)` | `jsonb` | Validates `p_credits > 0`. Under the per-user advisory lock, returns `{"error":"insufficient","balance":<n>}` if balance < `p_credits`; otherwise inserts a `hold` row (`id = hold_id = gen_random_uuid()`, `credits = -p_credits`, `ref = p_ref`) and returns `{"holdId":"<uuid>"}`. |
| `public.credit_ledger_settle(p_user_id uuid, p_hold_id uuid, p_actual_credits integer default null)` | `void` | Validates the hold exists and belongs to the user; no-op (returns) if a `settle` or `refund` row already exists for `hold_id`. Validates `actual >= 0` (defaults to held amount). Inserts `settle` row with `credits = held - actual`, `hold_id`, `idempotency_key = 'settle:' || p_hold_id`, `ref` copied from hold. |
| `public.credit_ledger_refund(p_user_id uuid, p_hold_id uuid)` | `void` | Same ownership check and no-op if already resolved. Inserts `refund` row with `credits = -hold.credits` (positive), `hold_id`, `idempotency_key = 'refund:' || p_hold_id`, `ref` copied from hold. |
| `public.credit_ledger_grant(p_user_id uuid, p_credits integer, p_kind text, p_ref text, p_idempotency_key text)` | `boolean` | Validates `p_credits > 0`, `p_kind in ('grant','purchase')`, non-empty idempotency key. Inserts with `on conflict (idempotency_key) where idempotency_key is not null do nothing`; returns `true` when a row was inserted and `false` on duplicate. |

The user is not passed from client input: server routes derive `p_user_id` from the verified auth session before calling these RPCs with the service-role client. Error cases raise SQLSTATE (`22023` invalid argument, `P0002` missing/foreign hold) rather than returning silent success.

### 2.5 Runtime durability RPCs (`0002_runtime_durability.sql`)

All functions are `language plpgsql`, `security definer`, `set search_path = ''`, fully qualify `public.*` tables and use explicit grants. `apply_review_log_idempotent` is callable by an authenticated browser client for its own `user_id` (or by `service_role` for any user); the other three are `service_role` only. They live in `public` so Supabase clients can call them via `.rpc(...)`.

| Function | Returns | Grants | Contract |
| --- | --- | --- | --- |
| `public.apply_review_log_idempotent(p_user_id uuid, p_card_id uuid, p_log_id uuid, p_rating integer, p_duration_ms integer, p_review jsonb, p_fsrs jsonb, p_due timestamptz)` | `jsonb` | `authenticated`, `service_role` (revoked from `public`, `anon`) | Authorizes when `auth.uid() = p_user_id` or `auth.role() = 'service_role'` (else `42501` `not authorized`). Validates non-null ids, `p_rating` 1–4, `p_duration_ms` null or `>= 0`. Takes `pg_advisory_xact_lock(hashtext(p_user_id::text || ':' || p_card_id::text))`. Requires a live card owned by `p_user_id` (else `P0002` `card not found`). Inserts into `review_logs` with `on conflict (id) do nothing`. On first insert updates `cards.fsrs = coalesce(p_fsrs, fsrs)`, `cards.due = coalesce(p_due, due)`, `updated_at = now()` and returns `{"applied":true,"duplicate":false,"log_id","card_id"}`. On replay returns `{"applied":false,"duplicate":true,"log_id","card_id"}` without touching the card; a conflicting id owned by another user/card raises `23505` `review log conflict`. |
| `public.consume_rate_limit(p_user_id uuid, p_bucket text, p_window_ms integer, p_max integer)` | `jsonb` | `service_role` only | Validates non-null user, bucket 1–80 chars, `window_ms > 0`, `max > 0`. Serialises per user+bucket with an advisory xact lock. Counts `audit_log` rows where `action = 'rate_limit:' || p_bucket` inside the sliding window (`created_at > now() - window_ms * interval '1 millisecond'`, served by `audit_log_user_action_created_idx`). When count `>= p_max` returns `{"allowed":false,"remaining":0,"retryAfterSeconds":<int >= 1>}` computed from the oldest row in the window. Otherwise inserts an `audit_log` row (`action = 'rate_limit:' || bucket`, `entity_type = 'rate_limit'`, metadata bucket/window) and returns `{"allowed":true,"remaining": p_max - count - 1}`. |
| `public.reserve_ai_run(p_user_id uuid, p_kind text, p_model text, p_idempotency_key text)` | `jsonb` | `service_role` only | Validates non-null user, non-empty kind, optional model, idempotency key empty/null or `<= 128` chars. With no key inserts a new pending `ai_runs` row and returns `{"state":"reserved","run_id","status":"pending"}`. With a key takes an advisory xact lock (`user_id:ai_run:<key>`) and inserts with `on conflict (user_id, idempotency_key) where idempotency_key is not null do nothing`. If inserted returns `reserved`. Otherwise reads the existing row: `completed` returns `{"state":"completed","run_id","status":"completed","model","credits","input_tokens","output_tokens","raw_output","raw_kind"}` from the latest `ai_raw_responses` row for that run; `pending`/`streaming` updated within 15 minutes returns `{"state":"in_progress","run_id","status"}`; `failed`/`cancelled` or stale pending/streaming is reset to `pending` with `error_code = null`, `updated_at = now()` and returns `{"state":"reserved","status":"pending","run_id","retried":true}`. |
| `public.complete_ai_run(p_run_id uuid, p_user_id uuid, p_status text, p_credits integer, p_input_tokens integer, p_output_tokens integer, p_provider_cost_aud numeric, p_latency_ms integer, p_error_code text, p_raw_output text, p_raw_kind text)` | `void` | `service_role` only | Validates `p_status in ('completed','failed','cancelled')` (else `22023`) and that the run exists for `p_user_id` (else `P0002` `ai run not found`). Updates `ai_runs` (`status`, `credits = greatest(coalesce(p_credits,0),0)`, tokens, provider cost, latency, error code, `updated_at`). Only when `p_status = 'completed'` and `p_raw_output` is non-null/non-empty inserts `ai_raw_responses` with `kind = coalesce(nullif(p_raw_kind,''),'raw')`. Failed/cancelled runs never insert raw output. |

`0002_runtime_durability.sql` also creates `audit_log_user_action_created_idx` on `public.audit_log (user_id, action, created_at desc)` to serve the rate-limit window query. `0002` does not add a Supabase Auth hook; the auth hook is added separately in `0003_auth_hooks.sql` (§2.6).

### 2.6 Auth hook table and function (`0003_auth_hooks.sql`)

| Object | Kind | Contract |
| --- | --- | --- |
| `public.disposable_email_domains` | table | `domain text primary key`, `created_at timestamptz not null default now()`. RLS enabled; revoked from `public`/`anon`/`authenticated`; `select` granted to `service_role` only with a `service_role` select policy. Seed inserts 13 domains (`mailinator.com`, `yopmail.com`, `guerrillamail.com`, `10minutemail.com`, `tempmail.com`, `throwawaymail.com`, `sharklasers.com`, `dispostable.com`, `fakeinbox.com`, `trashmail.com`, `temp-mail.org`, `getnada.com`, `maildrop.cc`) with `on conflict do nothing`. |
| `public.hook_before_user_created(event jsonb)` | function → `jsonb` | `language plpgsql`, `security definer`, `set search_path = ''`. Executable only by `supabase_auth_admin` (revoked from `public`/`anon`/`authenticated`). Reads `event -> 'user' -> 'raw_user_meta_data'` (fallback `user_metadata`). Rejects disposable email domains; requires `date_of_birth` matching `YYYY-MM-DD`, a real calendar date, not in the future, age 0–120; under 16 requires a non-empty guardian email and `guardian_consent = true`. Returns a GoTrue-compatible `{"error":{"message":...,"http_code":400}}` object on rejection, otherwise `{}`. |

`supabase/config.toml` enables the hook via `[auth.hook.before_user_created]` with `uri = "pg-functions://postgres/public/hook_before_user_created"` and documents a commented `[auth.captcha]` block for optional Turnstile/hCaptcha. The hook is covered by `supabase/tests/auth_hooks_test.sql` (27 assertions), run via the Docker pgTAP harness; live hosted Auth hook execution is unverified.

### 2.7 Atomic workspace-write RPCs (`0004_atomic_writes.sql`)

All five functions are `language plpgsql`, `security definer`, `set search_path = ''`, fully qualify `public.*` tables, and reject callers unless `(select auth.uid()) = p_user_id` or `(select auth.role()) = 'service_role'` (else `42501`). Execute is revoked from `public` and `anon`, granted to `authenticated` and `service_role`. Each takes a per-aggregate `pg_advisory_xact_lock` so concurrent duplicate checks, revision pruning, course fan-out or undo guards serialise. Hosted repository methods call these RPCs instead of sequential multi-request writes. **`updated_at` remains trigger-controlled in live Postgres:** `private.set_updated_at()` sets `new.updated_at = now()` on mutable tables, so explicit `p_now` values for `updated_at` are overridden there; `p_now` still drives soft-delete timestamps and inserted revision/log dates.

| Function | Returns | Contract |
| --- | --- | --- |
| `public.save_note_atomic(p_user_id uuid, p_note_id uuid, p_title text, p_blocks jsonb, p_revision jsonb, p_now timestamptz, p_limit integer default 20)` | `jsonb` | Validates ids/limit 1–100/`p_now`/title/blocks array/revision object (id/title/blocks); locks per user+note; updates the caller's live note (returns `null` when missing/foreign/soft-deleted, matching `saveNote`); inserts the prior-content revision snapshot and prunes to the `p_limit` newest revisions by `created_at desc, id desc` in the same transaction; returns the updated note row. |
| `public.add_source_atomic(p_user_id uuid, p_source jsonb, p_chunks jsonb)` | `jsonb` | Validates source id/course id/kind (`pdf`/`url`/`text`/`image`)/title/metadata object, optional chunks array (each object with id/content/chunk_index/token_count). Locks per user+content hash (or source id); checks duplicate live source by `metadata->>'contentHash'`: duplicate returns `{"duplicate":true,"source","chunks"}` with the existing live source and its live chunks in `chunk_index` order without inserting; otherwise inserts source and all chunks atomically and returns `{"duplicate":false,"source","chunks"}`; any chunk error rolls back source + chunks. |
| `public.delete_course_atomic(p_user_id uuid, p_course_id uuid, p_keep_library boolean, p_now timestamptz)` | `jsonb` | Locks per user+course; deletes `user_course_context` for the course; unless `p_keep_library`, soft-deletes (`deleted_at = p_now`) the user's live notes, sources, papers, questions (via papers) and cards whose `content->>'courseId'` matches; returns deletion counts (`contextsDeleted`, `notes`, `sources`, `papers`, `questions`, `cards`). |
| `public.override_answer_atomic(p_user_id uuid, p_answer_id uuid, p_patch jsonb, p_override jsonb)` | `void` (SQL null) | Validates patch object and closed error kinds; locks per answer/aggregate; updates the caller's answer (`marks_awarded`, `error_kinds`, criteria extras, `ai_mark` for AI marks) and inserts any `error_overrides` audit rows in one transaction; a bad override row rolls back the answer update, and a no-op patch writes no override. |
| `public.undo_review_log_atomic(p_user_id uuid, p_card_id uuid, p_log_id uuid, p_prior_content jsonb, p_prior_fsrs jsonb, p_prior_due timestamptz, p_now timestamptz)` | `jsonb` | Locks per user+card; returns `{"status":"missing"}` if the log is not the caller's, `{"status":"refused"}` if the log belongs to another card or is not the newest log for that card (`created_at desc, id desc`); otherwise deletes the log and restores the card's prior content/fsrs/due (`status` `restored` with card, or `log-only` when card is missing/soft-deleted). |

`supabase/tests/atomic_writes_test.sql` has 63 assertions covering grants, auth mismatch, validation errors, advisory/duplicate behaviour, rollback and happy/refusal paths for all five functions.

---

## 3 · RLS policy patterns

Every policy names `to authenticated` (or `to anon, authenticated` for public catalogue reads) and uses `(select auth.uid())`, not raw `auth.uid()`.

```sql
alter table public.notes enable row level security;
revoke all on table public.notes from public, anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;
grant all on table public.notes to service_role;

create policy notes_select_own on public.notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy notes_insert_own on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy notes_update_own on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy notes_delete_own on public.notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);
```

Child tables with a user-owned parent FK also require the parent row to be
owned by the caller in insert/update `WITH CHECK` (nullable parents allow
`null`; update `USING` stays owner-only):

```sql
-- Example: cards.note_id -> notes (nullable parent)
create policy cards_insert_own on public.cards
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      cards.note_id is null
      or exists (
        select 1 from public.notes p
        where p.id = cards.note_id
          and p.user_id = (select auth.uid())
      )
    )
  );
```

Patterns by table class:

| Class | anon | authenticated | service_role |
| --- | --- | --- | --- |
| Catalogue (`courses`, `syllabus_versions`, `course_syllabus`, `syllabus_modules`, `topics`, `content_points`) | select only | select only | all |
| Workspace (22 tables in §2.2) | none | select/insert/update/delete where `user_id = (select auth.uid())`; child inserts/updates also require the user-owned parent to match | all, bypasses RLS |
| AI/audit/internal (`ai_runs`, `ai_tool_calls`, `subscriptions`, `purchases`, `subscriptions_events`, `audit_log`, `analytics_events`) | none | select own | all |
| `ai_raw_responses` | none | select own, delete own | all |
| `credit_ledger` | none | select own only | select, insert only (trigger blocks update) |

Same-owner parent checks (audit M4) cover every user-scoped child FK:

| Child | Parent FK | Nullable |
| --- | --- | --- |
| `note_revisions` | `note_id` → `notes` | no |
| `chunks` | `source_id` → `sources` | no |
| `papers` | `source_id` → `sources` | yes |
| `questions` | `paper_id` → `papers` | no |
| `answers` | `question_id` → `questions` | no |
| `answers` | `ai_raw_response_id` → `ai_raw_responses` | yes |
| `error_overrides` | `answer_id` → `answers` | yes |
| `cards` | `note_id` → `notes` | yes |
| `review_logs` | `card_id` → `cards` | no |
| `tutor_messages` | `thread_id` → `tutor_threads` | no |
| `practice_sessions` | `paper_id` → `papers` | yes |
| `exam_attempts` | `paper_id` → `papers` | yes |

Catalogue parents (`courses`, `syllabus_versions`, `topics`, `content_points`) are public read and intentionally need no owner check.

Rules:
- Every policy predicate column (`user_id`) is indexed; parent probes use the parent primary-key index and check `user_id` on the fetched row. No new composite child indexes were added because the parent lookup is already a single-row PK probe and existing FK indexes are retained.
- Service-role writes happen in server route handlers or `security definer` functions whose execute privilege is revoked from `public`/`anon`/`authenticated` and granted only to `service_role`, never via grants to `authenticated`. Billing RPCs live in `public` with `search_path = ''` (see §2.4).
- Test every table with pgTAP: anon denied; owner CRUD; stranger denied; row intact after denied write; forged-parent child inserts/updates rejected in both directions; runtime RPC grants, review-replay idempotency, rate-limit windows/buckets and AI-run reserve/complete/replay/retry (`rls_test.sql`, `plan(132)` — 91 original assertions plus 41 runtime-RPC assertions); auth-hook rules (`auth_hooks_test.sql`, `plan(27)`); atomic workspace RPCs (`atomic_writes_test.sql`, `plan(63)`). A lint run is not an RLS proof. **`npm run test:rls` runs all three suites against Docker Postgres 16 + pgTAP 1.3.2 with minimal auth/storage stubs and all 222 assertions pass** across migrations 0001–0004. `supabase test db` via the Supabase CLI and any hosted apply remain unrun/unverified.

### Storage policies and bucket

- Bucket `user-media` is private.
- Object path convention: `{user_id}/{asset_id}/{filename}`.
- `storage.objects` policies allow select/insert/update/delete only when `split_part(name, '/', 1) = (select auth.uid())::text`.
- Viewing/uploading uses signed URLs. Never serve user HTML/SVG inline; force `Content-Disposition: attachment`.
- `0001_init.sql` sets bucket `file_size_limit` to `26214400` (25 MB, paid max) and `allowed_mime_types` to exactly `application/pdf`, `image/png`, `image/jpeg` (SPEC §7.7/§16.5). The free-trial restriction (5 MB PDF, on-device parse, 3,000-char excerpt stored, original discarded) and per-user quota are application-level checks on top of the shared private bucket; they are not expressible as a single bucket limit.

---

## 4 · Cascades and delete behaviour

| Action | Behaviour |
| --- | --- |
| Delete `auth.users` row | Cascades to `profiles`, all user-scoped tables and internal user rows via `user_id ... on delete cascade`. |
| Delete a course row | Cascades dependent catalogue rows (`syllabus_versions`, `syllabus_modules`, `topics`, `content_points`); user content references use `on delete set null` so notes/sources/cards survive course removal. |
| Delete `course_syllabus` / syllabus version | `course_syllabus.syllabus_version_id` uses `on delete restrict`; a version linked to a course cannot be silently deleted. |
| Delete source | Cascades its `chunks`; papers referencing the source use `on delete set null`; media cleanup handled by application transaction and storage deletion. |
| Delete paper | Cascades `questions`; practice sessions/exam attempts use `on delete set null`. |
| Delete question | Cascades `answers`. |
| Delete answer | Cascades `error_overrides`; `answer_id` nullable with cascade. |
| Delete note | Cascades `note_revisions`; cards referencing the note cascade (`note_id ... on delete cascade`); topic/course links are set null. |
| Delete card | Cascades `review_logs`. |
| Delete tutor thread | Cascades `tutor_messages`. |
| Delete AI run | Cascades `ai_tool_calls`; `ai_raw_responses.ai_run_id` is set null. |
| Account deletion | `/api/account/delete` with service role deletes user-owned storage objects and the auth user; cascades remove database rows. Offer export first; typed confirmation. |
| Hosted delete-all study data | `/api/account/data/delete` (`{ confirm: "DELETE" }`, CSRF, auth) removes storage objects under `{user_id}/`, then deletes 21 content/settings tables child-before-parent (`plan_blocks` … `user_settings`, including `notes`, `sources`, `chunks`, `papers`, `questions`, `answers`, `error_overrides`, `cards`, `review_logs`, `media_assets`, `progress`, `user_course_context`); keeps auth user, `profiles`, billing/credit/audit/analytics. Sequential per table, not one transaction. |
| Hosted account import | `POST /api/account/import` writes only the 22 safe content tables with `user_id` forced; `replace` clears safe content rows + storage under the user prefix before writing; merge skips conflicting existing/foreign ids; embedded media magic-byte checked and uploaded under `{user_id}/{asset_id}/{safe_name}` with best-effort cleanup. Sequential across storage/tables, not one cross-storage transaction. |
| Soft delete | User content sets `deleted_at`; rows remain until account deletion or delete-all. Catalogue is versioned, not soft-deleted. |

No silent data loss: a destructive action either runs in one transaction or fails visibly with a retry path.

---

## 5 · Indexes and search

Required index families (present in `0001_init.sql`):

- Every `user_id` plus hot filters: `notes(user_id, updated_at desc)`, `notes(user_id, course_id)`, `sources(user_id, course_id)`, `cards(user_id, due)` partial `where deleted_at is null`, `review_logs(user_id, created_at desc)`, `answers(user_id, created_at desc)`, `plan_blocks(user_id, date)` partial `where deleted_at is null`, `exam_dates(user_id, exam_at)`, plus `progress(user_id, course_id, content_point_id)` unique.
- Every FK column (e.g. `notes(course_id)`, `chunks(source_id)`, `questions(paper_id)`, `answers(question_id)`, `answers(ai_raw_response_id)` partial where not null, `progress(course_id)`).
- Unique/partial idempotency indexes: `credit_ledger(idempotency_key)` partial unique where not null, `ai_runs(user_id, idempotency_key)` partial unique where not null, `subscriptions_events(stripe_event_id)` unique, `purchases(stripe_checkout_session_id)` unique.
- Rate-limit window lookup (`0002_runtime_durability.sql`): `audit_log(user_id, action, created_at desc)` as `audit_log_user_action_created_idx`, serving `consume_rate_limit` count/min queries over `action = 'rate_limit:' || bucket` in a time window.
- Search: GIN on generated `search_vector` for notes and chunks; `pg_trgm` GIN on `notes.title` (partial live rows) and `chunks.content`. Queries use `websearch_to_tsquery` and `ts_rank_cd`, always filtered by `user_id`; results include excerpts and chunk links.
- Migrations must add an index only when a query needs it; justify with a query pattern or `EXPLAIN`, and record the query.

---

## 6 · Data migration and rollback process

1. Create migrations with `supabase migration new <name>`; never edit the remote schema directly.
2. Apply locally with `supabase start` / `supabase db reset`; run `npm run test` (Vitest domain/data tests), `npm run test:rls` (Docker Postgres 16 + pgTAP harness) and `supabase test db` where the Supabase CLI stack is available. If external tools are unavailable, record the check as unrun with the exact command.
3. One writer per migration file; one migration job on `main`. Never push from a preview.
4. Staging project is separate from production; previews point at staging with synthetic data only.
5. For data-bearing changes: additive columns first, backfill, verify, then remove old columns in a later migration. Never destroy or silently drop a user field. Test migration against representative rows.
6. Regenerate types with `supabase gen types typescript --linked` when a hosted project is linked; keep `src/lib/database/hosted/types.ts` aligned until then.
7. Rollback: keep migrations reversible (or record a discrete undo plan) and verify the rollback locally; release rollback uses the previous Vercel deployment and feature flags. Never delete user data to fix a failed deploy.
8. Production migration requires explicit owner approval; applying `supabase db push` to production is never automatic in this phase.

Seed status: `supabase/seed/seed.sql` is intentionally minimal (`select 1;`) so local reset is harmless. The interim curriculum catalogue remains `src/features/courses/services/curriculum/catalogue.ts` (v1 own words). NESA research, expansion and the final curriculum seed are deferred to the last workstream (SPEC Phase 4) and must never copy NESA text.

---

## 7 · Local/demo adapter (transition state)

- The previous local application persists through Dexie database `manan` (`src/lib/database/manan/local-repositories.ts`, single repository module, 26 stores, FSRS and tests). Its implementation is unchanged behind the facade.
- During v2 build, the local/demo fallback still uses Dexie when hosted Supabase is not configured, so the workspace renders and tests run without secrets. It is clearly labelled demo mode (`manan:demo-mode` marker, `DEMO_USER`, demo banner).
- **Repository facade (`src/lib/database/manan/repositories.ts` + `src/lib/database/active-backend.ts`):**
  - Supabase unconfigured (`isSupabaseConfigured()` false): synchronous call to the Dexie implementation, so Dexie liveQuery and `useMananQuery` keep working; no hosted/Supabase static import enters the local initial bundle.
  - Supabase configured and signed in: dispatch to hosted repositories. `active-backend.ts` caches the hosted repo and invalidates on Supabase auth changes; hosted client/repository are dynamically imported only after the synchronous config check. Hosted writes emit `manan:data-changed`; `src/lib/database/manan/client.ts` `useMananQuery` listens and reruns.
  - Supabase configured but signed out: throws typed `HostedAuthRequiredError`; never silently falls back to Dexie or mixes local and hosted data.
  - `DbInitializer` skips Dexie seed/open in hosted mode. Direct Dexie bypasses in `src/features/exams/services/store.ts`, `src/features/plan/services/store.ts`, `src/features/review/services/sources.ts`, `src/features/review/services/undo.ts` and insights refresh were rewired through the facade/outbox.
- Hosted mode uses Supabase clients in `src/lib/database/hosted/**` with RLS as the user. `src/lib/database/hosted/repositories.ts` + `mappers.ts` implement `createHostedRepositories(client, userId)` covering settings/profile, courses/context/topics/syllabus/progress, notes + revisions, sources/chunks, papers/questions/answers, practice/exam sessions/dates, cards/review logs/study sessions, tutor threads/messages and plan blocks, with `user_id` filters/inserts, batch inserts, soft deletes and mapped JSON metadata for gaps (e.g. `suspendedAt` in `cards.content`, sources/plan metadata), plus `findCourseByCode`, get/create/update/archive/restore topic (custom topics/overrides persisted in `user_settings.settings` JSON because there is no `user_topics` table), `undoReviewGrade`, `getChunk`, `createAttemptAnswers`, `writeAnswerMarking` and `finishAttemptOnce`; tests use an in-memory fake Supabase client. `saveNote`, `addSource`, `deleteCourse`, `overrideAnswer` and `undoReviewGrade` call the `0004` atomic RPCs (§2.7) with no sequential write steps (`runRpc` has an `allowNull` option); `updated_at` remains trigger-controlled in live Postgres. Server-only service role is used only for account export/import/delete, uploads/download, webhooks, `/api/ai/raw` and runtime RPCs after configuration checks.
- Hosted media/blobs: `src/lib/database/hosted/blobs.ts` implements `addHostedBlob`/`getHostedBlob` on top of `src/lib/storage/browser.ts` (`uploadHostedMedia`: client validation, PNG/JPEG allowlist, 25 MB cap, CSRF sign → PUT signedUrl → complete, typed `HostedUploadError`; `downloadHostedMedia`) and `src/lib/database/manan/repositories.ts` dispatches `addBlob`/`getBlob` to hosted when configured/signed in, local Dexie otherwise, throwing `HostedAuthRequiredError` when signed out. `GET /api/uploads/download?assetId=` does the ownership lookup and private download. Upload remains multi-step sign+complete with cleanup.
- Hosted account data: `/api/account/export` (`manan-export/v2` with `media` base64 downloaded via service-role admin; explicit failure if media rows exist without admin), `/api/account/import` (CSRF/auth/50 MB/zod v2; 22 safe content tables only, rejecting billing/credit/AI-audit/analytics tables; forced `user_id`; referential validation; merge/replace; replace clears safe content + storage; media magic-byte check and private-path upload with best-effort cleanup; structured counts), `/api/account/data/delete` (CSRF/auth/`{confirm:"DELETE"}`; removes user-prefix media then deletes study content/settings tables sequentially, keeping auth user/profile/billing/credit/audit). Settings `DataSection`/`DataImportPreview`/`DataDeleteConfirm` use these hosted endpoints with CSRF, parse both `manan-export` and `manan-export/v2`, never present local counts as hosted data, and lazy-load hosted helpers. Hosted `saveAiRawResponse` posts to `/api/ai/raw` (CSRF, auth, rate limit, 256 KB cap; service-role insert of `user_id`/`kind`/`raw_output`); the hosted repo refuses direct browser writes unless service-role writes are enabled. Import/replace and delete-all are not single cross-storage transactions (sequential deletes/storage/inserts; cleanup best-effort).
- Offline review outbox: `src/lib/offline/outbox.ts` (raw IndexedDB durable queue) and `src/lib/offline/review-outbox.ts` (`gradeCardWithOutbox`, client-generated `logId`, idempotent `apply_review_log_idempotent` replay, `cancelQueuedReviewGrade(logId)`) are wired into hosted review grading (`src/features/review/components/review-flow.tsx`) and hosted undo (`src/features/review/services/undo.ts` cancels queued offline grades and restores via hosted `undoReviewGrade`); `src/components/system/offline-outbox-sync.tsx` flushes on online/initial when Supabase is configured. Local/demo Dexie grading and undo are unchanged.
- **Residual gaps (not full hosted cutover):** hosted import/replace is not a single cross-storage transaction (deletes/storage/inserts sequential, media cleanup best-effort); media upload is sign+PUT+complete with cleanup; hosted delete-all deletes tables sequentially after storage removal; local demo helpers still used in local mode (`blobFromRow`, `exportDatabase`/`importDatabase`/`deleteAllData`, storage estimates/counts/metaRows, pure helpers); hosted `saveAiRawResponse` is service-role only via the route; no live Supabase smoke test; hosted repo/outbox layer is mock/SQL tested only, not live-verified.
- The target v2 end state removes Dexie domain tables at hosted cutover (SPEC §33). Until cutover, both paths must be kept honest: UI must not present demo data as hosted data, and no export/import feature may silently mix them (hosted import rejects local `manan-export`, local import rejects hosted v2).
- Repository boundary rule: UI never opens IndexedDB or Supabase tables directly; it calls repository functions in `src/lib/database/**`. One transaction per logical operation; bulk writes use `bulkAdd`/`bulkPut`; no per-row write loops.

---

## 8 · Gaps between SPEC §15/§6/§11 and `0001_init.sql`

### 8.1 Closed in `0001_init.sql` (17 December 2026)

Closed by editing the untracked, never-deployed `0001_init.sql` in place (no `0002`; no remote DB was touched):

| Area | Implemented in `0001_init.sql` |
| --- | --- |
| Course catalogue fields | Added `nesa_code`, `preliminary_code`, `kla`, `selectable`, `colour`, `sort_order`; slugs remain stable and never the NESA code. |
| Syllabus version provenance | `code` unique, `title`, `course_slugs text[]`, `year`, `implementation_year`, `implementation_note`, `first_hsc_year`, `last_hsc_year`, `status` check, mandatory `source_url` and `checked_at`, `is_derived`; ordering checks `last_hsc_year >= first_hsc_year` and `first_hsc_year >= implementation_year`. |
| Shared documents | Removed single-course `syllabus_versions.course_id`; `course_slugs` + `course_syllabus` join (version delete restricted while linked). Shared documents are not forked. |
| Per-course progress scoping | `progress.course_id` (not null, cascade) with unique `(user_id, course_id, content_point_id)` and index. |
| Plan blocks | Replaced timestamps/status with `date date`, `kind`, `minutes > 0`, `state` (`planned`/`done`/`skipped`), `moved_from date`, `order_index`, `reason`; indexes on `(user_id, date)` partial live and `course_id`. Skipped 7-day visibility and spread rules remain app-level. |
| Uploads bucket | `user-media` private bucket: `file_size_limit = 26214400` (25 MB) and `allowed_mime_types = array['application/pdf','image/png','image/jpeg']`. |
| Question types/origin | `questions.kind` check (`mc`/`short`/`extended`), `questions.origin` check (`generated`/`imported`, default `generated`), `marks >= 0`. |
| Answer/AI audit | `answers.mark_total` check, `is_estimate` default false, `error_kinds text[]` subset check on the six-kind closed list, `quoted_answer`, `next_step`, `ai_raw_response_id` FK to `ai_raw_responses` (`on delete set null`) with partial index; `error_overrides.error_kind` closed-list check. |
| Billing ledger mutations | Service-role-only `security definer` RPCs in `public` for balance/hold/settle/refund/grant with per-user advisory lock and idempotency (`§2.4`). |
| Cross-user parent references (audit M4) | Insert/update `WITH CHECK` on the 11 child tables in §3 requires user-owned parent rows to belong to the same caller (`answers` checks both `question_id` and nullable `ai_raw_response_id`; nullable parents allow `null`); update `USING` remains owner-only. |

### 8.2 Remaining items (not schema gaps closed by this migration)

| Area | State | Follow-up |
| --- | --- | --- |
| `ai_runs` provider cost | `provider_cost_aud` exists and is recorded internally, but `authenticated` has table-level `select` on own `ai_runs`, which includes that column. | Verify currency conversion convention and ensure API/UI never expose provider cost as a user pass-through; consider column-level grants or a client view before launch. |
| Free-trial upload and text limits | Bucket enforces paid maximum (25 MB, pdf/png/jpeg). Free 3,000-char text limit, 1 trial PDF/month ≤5 MB on-device parse with 3,000-char excerpt and discarded original, and per-user quota accounting are application-level (not expressible as bucket policy). | Enforce and test in server routes / UI before hosted cutover. |
| Verification | `npm run test:rls` runs `rls_test.sql` (132 assertions: 91 original + 41 runtime RPCs), `auth_hooks_test.sql` (27 assertions) and `atomic_writes_test.sql` (63 assertions) against Docker Postgres 16 + pgTAP 1.3.2 with minimal auth/storage stubs: **222/222 pass** across migrations 0001–0004. `supabase test db` via the Supabase CLI remains unrun and no hosted project has applied `0001_init.sql`, `0002_runtime_durability.sql`, `0003_auth_hooks.sql` or `0004_atomic_writes.sql`. | Verify via `supabase test db` when CLI available and `supabase db push` only with owner approval; report real output. |

These remaining items are implementation follow-ups, not permission to change the SPEC. Update this doc and `DECISIONS.md` when each closes.
