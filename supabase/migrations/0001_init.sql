-- Manan v2 hosted foundation schema (SPEC §15, §16.4–16.5)
-- Idempotent enough to re-run in local development.
--
-- Security model:
--   * Every table has RLS enabled.
--   * User-scoped tables: owner CRUD through policies scoped by
--     (select auth.uid()) = user_id and granted only to `authenticated`.
--   * Catalog tables: public read (anon + authenticated), writes only by
--     `service_role` (which bypasses RLS). Clients have no write grant.
--   * Money/credit/AI/audit tables: owner read only; writes only by
--     `service_role` through server route handlers (webhooks, gateway).
--     There is no authenticated insert/update/delete grant or policy.
--   * `credit_ledger` is append-only: no update/delete policy or grant for
--     authenticated; service_role has select+insert only; an UPDATE trigger
--     blocks mutations. Deletes happen only via auth.users cascade when an
--     account is hard-deleted.
--   * Service-role keys never leave server route handlers; no service-role
--     function is exposed to anon/authenticated.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to service_role;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.prevent_credit_ledger_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'credit_ledger is append-only' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- Catalog tables (public read, service-role write)
-- ---------------------------------------------------------------------------

-- Catalogue metadata per SPEC §6.1. Slugs are stable Manan identifiers and
-- never the NESA course code. Graphics and Multimedia Technology is seeded
-- with selectable = false until NESA issues a course number.
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  nesa_code text,
  preliminary_code text,
  kla text not null default '',
  selectable boolean not null default true,
  colour text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per NESA syllabus document (SPEC §6.2). Ownership is not a single
-- course column: shared documents (English Extension 1/2, Mathematics
-- Standard 1/2) are linked to courses through course_slugs and
-- course_syllabus so they are never forked per course.
create table if not exists public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  course_slugs text[] not null default '{}',
  year integer,
  implementation_year integer not null,
  implementation_note text,
  first_hsc_year integer not null,
  last_hsc_year integer,
  status text not null check (status in ('current', 'future', 'superseded')),
  source_url text not null,
  checked_at date not null,
  is_derived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (last_hsc_year is null or last_hsc_year >= first_hsc_year),
  check (first_hsc_year >= implementation_year)
);

create table if not exists public.course_syllabus (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  syllabus_version_id uuid not null references public.syllabus_versions(id) on delete restrict,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  unique (course_id, syllabus_version_id)
);

create table if not exists public.syllabus_modules (
  id uuid primary key default gen_random_uuid(),
  syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
  code text not null default '',
  title text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (syllabus_version_id, code)
);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  syllabus_module_id uuid not null references public.syllabus_modules(id) on delete cascade,
  code text not null default '',
  title text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (syllabus_module_id, code)
);

create table if not exists public.content_points (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  code text not null default '',
  statement text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topic_id, code)
);

create index if not exists course_syllabus_course_idx on public.course_syllabus (course_id);
create index if not exists course_syllabus_version_idx on public.course_syllabus (syllabus_version_id);
create index if not exists syllabus_modules_version_idx on public.syllabus_modules (syllabus_version_id);
create index if not exists topics_module_idx on public.topics (syllabus_module_id);
create index if not exists content_points_topic_idx on public.content_points (topic_id);

-- ---------------------------------------------------------------------------
-- User-scoped tables (owner CRUD via RLS)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text,
  cohort text,
  guardian_consent boolean not null default false,
  guardian_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_course_context (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  syllabus_version_id uuid references public.syllabus_versions(id) on delete set null,
  cohort text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

-- Progress is scoped per course so shared syllabus documents never leak
-- coverage between two courses (SPEC §6.2/§6.7).
create table if not exists public.progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  content_point_id uuid not null references public.content_points(id) on delete cascade,
  state text not null default 'not_started',
  mastery numeric(5, 2) not null default 0,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, content_point_id)
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null default '',
  blocks jsonb not null default '[]'::jsonb,
  search_vector tsvector generated always as (
    to_tsvector('english'::regconfig, coalesce(title, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.note_revisions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  width integer,
  height integer,
  sha256 text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  kind text not null check (kind in ('pdf', 'url', 'text', 'image')),
  title text not null default '',
  url text,
  storage_path text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete cascade,
  content text not null default '',
  chunk_index integer not null default 0,
  token_count integer,
  metadata jsonb not null default '{}'::jsonb,
  search_vector tsvector generated always as (
    to_tsvector('english'::regconfig, coalesce(content, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  source_id uuid references public.sources(id) on delete set null,
  kind text not null default 'paper',
  title text not null default '',
  structure jsonb not null default '{}'::jsonb,
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_id uuid not null references public.papers(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  kind text not null default 'short' check (kind in ('mc', 'short', 'extended')),
  origin text not null default 'generated' check (origin in ('generated', 'imported')),
  prompt text not null default '',
  model_answer text,
  criteria jsonb not null default '[]'::jsonb,
  marks integer not null default 0 check (marks >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  response text not null default '',
  marks_awarded numeric(6, 2),
  mark_total integer check (mark_total is null or mark_total >= 0),
  ai_mark numeric(6, 2),
  is_estimate boolean not null default false,
  criteria_scores jsonb not null default '[]'::jsonb,
  error_kinds text[] not null default '{}' check (
    error_kinds <@ array[
      'missing-cause', 'no-evidence', 'term-misuse',
      'structure', 'unsupported-claim', 'unfinished'
    ]::text[]
  ),
  quoted_answer text,
  next_step text,
  feedback text,
  ai_raw_response_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.error_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  answer_id uuid references public.answers(id) on delete cascade,
  error_kind text not null check (error_kind in (
    'missing-cause', 'no-evidence', 'term-misuse',
    'structure', 'unsupported-claim', 'unfinished'
  )),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_id uuid references public.papers(id) on delete set null,
  mode text not null default 'practice',
  state jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_id uuid references public.papers(id) on delete set null,
  state jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  time_spent_seconds integer check (time_spent_seconds is null or time_spent_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  exam_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_id uuid references public.notes(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  content jsonb not null default '{}'::jsonb,
  fsrs jsonb not null default '{}'::jsonb,
  due timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  rating integer not null check (rating between 1 and 4),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  review jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  source text not null default 'manual',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tutor_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  thread_id uuid not null references public.tutor_threads(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  content text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Plan blocks per SPEC §11.3. `date` and `moved_from` are local calendar
-- dates (Postgres `date`, serialised as YYYY-MM-DD), never timestamps.
-- Moving a block never writes cards, review_logs or answers.
create table if not exists public.plan_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  date date not null,
  kind text not null check (kind in ('review', 'study', 'practice', 'paper')),
  minutes integer not null check (minutes > 0),
  state text not null default 'planned'
    check (state in ('planned', 'done', 'skipped')),
  moved_from date,
  order_index integer not null default 0,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Indexes: user_id + hot filters, plus FK columns (SPEC §15.11).
create index if not exists profiles_cohort_idx on public.profiles (cohort);
create index if not exists user_course_context_user_idx on public.user_course_context (user_id);
create index if not exists user_course_context_course_idx on public.user_course_context (course_id);
create index if not exists user_course_context_version_idx on public.user_course_context (syllabus_version_id);
create index if not exists progress_user_idx on public.progress (user_id);
create index if not exists progress_course_idx on public.progress (course_id);
create index if not exists progress_point_idx on public.progress (content_point_id);

create index if not exists notes_user_updated_idx on public.notes (user_id, updated_at desc);
create index if not exists notes_user_course_idx on public.notes (user_id, course_id);
create index if not exists notes_user_topic_idx on public.notes (user_id, topic_id);
create index if not exists notes_course_idx on public.notes (course_id);
create index if not exists notes_topic_idx on public.notes (topic_id);
create index if not exists notes_search_idx on public.notes using gin (search_vector);
create index if not exists notes_title_trgm_idx on public.notes
  using gin (title extensions.gin_trgm_ops) where deleted_at is null;

create index if not exists note_revisions_user_note_created_idx
  on public.note_revisions (user_id, note_id, created_at desc);
create index if not exists note_revisions_note_idx on public.note_revisions (note_id);

create index if not exists media_assets_user_created_idx on public.media_assets (user_id, created_at desc);

create index if not exists sources_user_course_idx on public.sources (user_id, course_id);
create index if not exists sources_user_updated_idx on public.sources (user_id, updated_at desc);
create index if not exists sources_user_topic_idx on public.sources (user_id, topic_id);
create index if not exists sources_course_idx on public.sources (course_id);
create index if not exists sources_topic_idx on public.sources (topic_id);

create index if not exists chunks_user_source_idx on public.chunks (user_id, source_id);
create index if not exists chunks_source_idx on public.chunks (source_id);
create index if not exists chunks_search_idx on public.chunks using gin (search_vector);
create index if not exists chunks_content_trgm_idx on public.chunks
  using gin (content extensions.gin_trgm_ops);

create index if not exists papers_user_created_idx on public.papers (user_id, created_at desc);
create index if not exists papers_user_course_idx on public.papers (user_id, course_id);
create index if not exists papers_course_idx on public.papers (course_id);
create index if not exists papers_source_idx on public.papers (source_id);

create index if not exists questions_user_paper_idx on public.questions (user_id, paper_id);
create index if not exists questions_paper_idx on public.questions (paper_id);
create index if not exists questions_topic_idx on public.questions (topic_id);

create index if not exists answers_user_question_created_idx
  on public.answers (user_id, question_id, created_at desc);
create index if not exists answers_user_created_idx on public.answers (user_id, created_at desc);
create index if not exists answers_question_idx on public.answers (question_id);
create index if not exists answers_ai_raw_response_idx
  on public.answers (ai_raw_response_id) where ai_raw_response_id is not null;

create index if not exists error_overrides_user_created_idx
  on public.error_overrides (user_id, created_at desc);
create index if not exists error_overrides_answer_idx on public.error_overrides (answer_id);

create index if not exists practice_sessions_user_started_idx
  on public.practice_sessions (user_id, started_at desc);
create index if not exists practice_sessions_paper_idx on public.practice_sessions (paper_id);

create index if not exists exam_attempts_user_started_idx
  on public.exam_attempts (user_id, started_at desc);
create index if not exists exam_attempts_paper_idx on public.exam_attempts (paper_id);

create index if not exists exam_dates_user_exam_idx on public.exam_dates (user_id, exam_at);
create index if not exists exam_dates_course_idx on public.exam_dates (course_id);

create index if not exists cards_user_due_idx on public.cards (user_id, due)
  where deleted_at is null;
create index if not exists cards_user_updated_idx on public.cards (user_id, updated_at desc);
create index if not exists cards_note_idx on public.cards (note_id);
create index if not exists cards_topic_idx on public.cards (topic_id);

create index if not exists review_logs_user_created_idx
  on public.review_logs (user_id, created_at desc);
create index if not exists review_logs_user_card_idx on public.review_logs (user_id, card_id);
create index if not exists review_logs_card_idx on public.review_logs (card_id);

create index if not exists study_sessions_user_started_idx
  on public.study_sessions (user_id, started_at desc);
create index if not exists study_sessions_course_idx on public.study_sessions (course_id);

create index if not exists tutor_threads_user_updated_idx
  on public.tutor_threads (user_id, updated_at desc);
create index if not exists tutor_threads_course_idx on public.tutor_threads (course_id);

create index if not exists tutor_messages_user_thread_created_idx
  on public.tutor_messages (user_id, thread_id, created_at);
create index if not exists tutor_messages_thread_created_idx
  on public.tutor_messages (thread_id, created_at);
create index if not exists tutor_messages_user_created_idx
  on public.tutor_messages (user_id, created_at);

create index if not exists plan_blocks_user_date_idx
  on public.plan_blocks (user_id, date) where deleted_at is null;
create index if not exists plan_blocks_course_idx on public.plan_blocks (course_id);

-- ---------------------------------------------------------------------------
-- AI, money, credits, audit and analytics tables (service-role write)
-- ---------------------------------------------------------------------------

-- Service-role writes only. Authenticated users never receive insert/update/
-- delete grants or policies on these tables.
create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  model text,
  status text not null default 'pending'
    check (status in ('pending', 'streaming', 'completed', 'failed', 'cancelled')),
  credits integer not null default 0,
  input_tokens integer,
  output_tokens integer,
  provider_cost_aud numeric(10, 6),
  latency_ms integer,
  idempotency_key text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_tool_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ai_run_id uuid references public.ai_runs(id) on delete cascade,
  tool_name text not null,
  args_hash text not null,
  status text not null default 'ok',
  created_at timestamptz not null default now()
);

create table if not exists public.ai_raw_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ai_run_id uuid references public.ai_runs(id) on delete set null,
  kind text not null default 'raw',
  raw_output text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('grant', 'hold', 'settle', 'refund', 'purchase')),
  credits integer not null,
  ref text,
  hold_id uuid,
  idempotency_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists credit_ledger_idempotency_key_idx
  on public.credit_ledger (idempotency_key) where idempotency_key is not null;
create index if not exists credit_ledger_user_created_idx
  on public.credit_ledger (user_id, created_at);
create index if not exists credit_ledger_user_hold_idx
  on public.credit_ledger (user_id, hold_id) where hold_id is not null;
create index if not exists credit_ledger_hold_idx
  on public.credit_ledger (hold_id) where hold_id is not null;

-- Hosted billing RPCs (called by server route handlers through the
-- service-role Supabase client via `.rpc`). They are security definer with an
-- empty search_path and fully qualified public tables, and execute is revoked
-- from public/anon/authenticated and granted only to service_role.
create or replace function public.credit_ledger_balance(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
begin
  select coalesce(sum(credits), 0)::integer
    into v_balance
    from public.credit_ledger
    where user_id = p_user_id;
  return coalesce(v_balance, 0);
end;
$$;

create or replace function public.credit_ledger_hold(
  p_user_id uuid,
  p_credits integer,
  p_ref text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
  v_hold_id uuid;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'credits must be greater than zero' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_user_id::text));

  select coalesce(sum(credits), 0)::integer
    into v_balance
    from public.credit_ledger
    where user_id = p_user_id;

  if v_balance < p_credits then
    return pg_catalog.jsonb_build_object(
      'error', 'insufficient',
      'balance', v_balance
    );
  end if;

  v_hold_id := pg_catalog.gen_random_uuid();
  insert into public.credit_ledger (
    id, user_id, kind, credits, ref, hold_id
  ) values (
    v_hold_id, p_user_id, 'hold', -p_credits, p_ref, v_hold_id
  );
  return pg_catalog.jsonb_build_object('holdId', v_hold_id);
end;
$$;

create or replace function public.credit_ledger_settle(
  p_user_id uuid,
  p_hold_id uuid,
  p_actual_credits integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hold_credits integer;
  v_hold_ref text;
  v_held integer;
  v_actual integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_user_id::text));

  select credits, ref
    into v_hold_credits, v_hold_ref
    from public.credit_ledger
    where id = p_hold_id
      and user_id = p_user_id
      and kind = 'hold';

  if not found then
    raise exception 'credit hold not found for user' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from public.credit_ledger
      where hold_id = p_hold_id
        and kind in ('settle', 'refund')
  ) then
    return;
  end if;

  v_held := -v_hold_credits;
  v_actual := coalesce(p_actual_credits, v_held);
  if v_actual < 0 then
    raise exception 'actual credits must be non-negative' using errcode = '22023';
  end if;

  insert into public.credit_ledger (
    id, user_id, kind, credits, ref, hold_id, idempotency_key
  ) values (
    pg_catalog.gen_random_uuid(),
    p_user_id,
    'settle',
    v_held - v_actual,
    v_hold_ref,
    p_hold_id,
    'settle:' || p_hold_id::text
  );
  return;
end;
$$;

create or replace function public.credit_ledger_refund(
  p_user_id uuid,
  p_hold_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hold_credits integer;
  v_hold_ref text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_user_id::text));

  select credits, ref
    into v_hold_credits, v_hold_ref
    from public.credit_ledger
    where id = p_hold_id
      and user_id = p_user_id
      and kind = 'hold';

  if not found then
    raise exception 'credit hold not found for user' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from public.credit_ledger
      where hold_id = p_hold_id
        and kind in ('settle', 'refund')
  ) then
    return;
  end if;

  insert into public.credit_ledger (
    id, user_id, kind, credits, ref, hold_id, idempotency_key
  ) values (
    pg_catalog.gen_random_uuid(),
    p_user_id,
    'refund',
    -v_hold_credits,
    v_hold_ref,
    p_hold_id,
    'refund:' || p_hold_id::text
  );
  return;
end;
$$;

create or replace function public.credit_ledger_grant(
  p_user_id uuid,
  p_credits integer,
  p_kind text,
  p_ref text,
  p_idempotency_key text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'credits must be greater than zero' using errcode = '22023';
  end if;
  if p_kind is null or p_kind not in ('grant', 'purchase') then
    raise exception 'kind must be grant or purchase' using errcode = '22023';
  end if;
  if p_idempotency_key is null or p_idempotency_key = '' then
    raise exception 'idempotency key is required' using errcode = '22023';
  end if;

  insert into public.credit_ledger (
    id, user_id, kind, credits, ref, idempotency_key
  ) values (
    pg_catalog.gen_random_uuid(),
    p_user_id,
    p_kind,
    p_credits,
    p_ref,
    p_idempotency_key
  )
  on conflict (idempotency_key) where idempotency_key is not null do nothing;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.credit_ledger_balance(uuid)
  from public, anon, authenticated;
grant execute on function public.credit_ledger_balance(uuid) to service_role;

revoke all on function public.credit_ledger_hold(uuid, integer, text)
  from public, anon, authenticated;
grant execute on function public.credit_ledger_hold(uuid, integer, text) to service_role;

revoke all on function public.credit_ledger_settle(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.credit_ledger_settle(uuid, uuid, integer) to service_role;

revoke all on function public.credit_ledger_refund(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.credit_ledger_refund(uuid, uuid) to service_role;

revoke all on function public.credit_ledger_grant(uuid, integer, text, text, text)
  from public, anon, authenticated;
grant execute on function public.credit_ledger_grant(uuid, integer, text, text, text)
  to service_role;

comment on function public.credit_ledger_balance(uuid) is
  'Service-role only: sum of credit_ledger entries for a user.';
comment on function public.credit_ledger_hold(uuid, integer, text) is
  'Service-role only: atomically reserve credits; returns {holdId} or {error:insufficient,balance}.';
comment on function public.credit_ledger_settle(uuid, uuid, integer) is
  'Service-role only: settle a hold for actual credits (default held amount); idempotent no-op once resolved.';
comment on function public.credit_ledger_refund(uuid, uuid) is
  'Service-role only: release an unresolved hold in full; idempotent no-op once resolved.';
comment on function public.credit_ledger_grant(uuid, integer, text, text, text) is
  'Service-role only: insert a grant/purchase entry idempotently; returns true when inserted.';

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active',
  interval text check (interval in ('month', 'year')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
create index if not exists subscriptions_customer_idx on public.subscriptions (stripe_customer_id);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stripe_checkout_session_id text not null unique,
  stripe_payment_intent_id text,
  stripe_customer_id text,
  amount_aud numeric(10, 2) not null check (amount_aud >= 0),
  credits integer not null check (credits >= 0),
  status text not null default 'paid',
  created_at timestamptz not null default now()
);

create index if not exists purchases_user_created_idx
  on public.purchases (user_id, created_at desc);
create index if not exists purchases_customer_idx on public.purchases (stripe_customer_id);

create table if not exists public.subscriptions_events (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text not null unique,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null,
  stripe_customer_id text,
  stripe_subscription_id text,
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists subscriptions_events_user_created_idx
  on public.subscriptions_events (user_id, created_at desc);
create index if not exists subscriptions_events_subscription_idx
  on public.subscriptions_events (stripe_subscription_id);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_user_created_idx
  on public.audit_log (user_id, created_at desc);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_name text not null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_user_created_idx
  on public.analytics_events (user_id, created_at desc);
create index if not exists analytics_events_name_created_idx
  on public.analytics_events (event_name, created_at desc);

create index if not exists ai_runs_user_created_idx
  on public.ai_runs (user_id, created_at desc);
create unique index if not exists ai_runs_user_idempotency_idx
  on public.ai_runs (user_id, idempotency_key) where idempotency_key is not null;

create index if not exists ai_tool_calls_user_created_idx
  on public.ai_tool_calls (user_id, created_at desc);
create index if not exists ai_tool_calls_run_idx on public.ai_tool_calls (ai_run_id);

create index if not exists ai_raw_responses_user_created_idx
  on public.ai_raw_responses (user_id, created_at desc);
create index if not exists ai_raw_responses_run_idx on public.ai_raw_responses (ai_run_id);

-- Link answers to their raw AI response after ai_raw_responses exists.
alter table public.answers drop constraint if exists answers_ai_raw_response_fk;
alter table public.answers
  add constraint answers_ai_raw_response_fk
  foreign key (ai_raw_response_id)
  references public.ai_raw_responses(id)
  on delete set null;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  for t in select unnest(array[
    'courses', 'syllabus_versions', 'syllabus_modules', 'topics', 'content_points',
    'profiles', 'user_settings', 'user_course_context', 'progress', 'notes',
    'sources', 'chunks', 'papers', 'questions', 'answers', 'error_overrides',
    'practice_sessions', 'exam_attempts', 'exam_dates', 'cards', 'study_sessions',
    'tutor_threads', 'plan_blocks', 'ai_runs', 'subscriptions'
  ])
  loop
    execute format(
      'drop trigger if exists %I on public.%I',
      t || '_set_updated_at', t
    );
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_set_updated_at', t
    );
  end loop;
end $$;

drop trigger if exists credit_ledger_no_update on public.credit_ledger;
create trigger credit_ledger_no_update
  before update on public.credit_ledger
  for each row execute function private.prevent_credit_ledger_update();

-- ---------------------------------------------------------------------------
-- Row level security, grants and policies
-- ---------------------------------------------------------------------------

-- Catalog: public read only; service_role writes (bypasses RLS).
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'courses', 'syllabus_versions', 'course_syllabus',
    'syllabus_modules', 'topics', 'content_points'
  ])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'revoke all on table public.%I from public, anon, authenticated', t
    );
    execute format('grant select on table public.%I to anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
    execute format(
      'drop policy if exists %I on public.%I', t || '_public_read', t
    );
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (true)',
      t || '_public_read', t
    );
  end loop;
end $$;

-- Owner CRUD: user-scoped content tables.
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'profiles', 'user_settings', 'user_course_context', 'progress',
    'notes', 'note_revisions', 'media_assets', 'sources', 'chunks',
    'papers', 'questions', 'answers', 'error_overrides',
    'practice_sessions', 'exam_attempts', 'exam_dates', 'cards',
    'review_logs', 'study_sessions', 'tutor_threads', 'tutor_messages',
    'plan_blocks'
  ])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'revoke all on table public.%I from public, anon, authenticated', t
    );
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated', t
    );
    execute format('grant all on table public.%I to service_role', t);

    execute format(
      'drop policy if exists %I on public.%I', t || '_select_own', t
    );
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || '_select_own', t
    );

    execute format(
      'drop policy if exists %I on public.%I', t || '_insert_own', t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t || '_insert_own', t
    );

    execute format(
      'drop policy if exists %I on public.%I', t || '_update_own', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_update_own', t
    );

    execute format(
      'drop policy if exists %I on public.%I', t || '_delete_own', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      t || '_delete_own', t
    );
  end loop;
end $$;

-- Parent-ownership hardening (audit M4): a child row owned by the caller may
-- only reference a parent row owned by the same caller. Catalogue parents
-- (courses, syllabus_versions, topics, content_points) are public read and
-- need no owner check. Insert/update policy names stay <table>_insert_own and
-- <table>_update_own; select/delete policies are unchanged. The parent probe
-- uses the parent primary-key index and checks user_id on the fetched row.
do $$
declare
  spec record;
  v_check text;
begin
  for spec in
    select *
    from (values
      (
        'note_revisions',
        'exists (select 1 from public.notes p where p.id = note_revisions.note_id and p.user_id = (select auth.uid()))'
      ),
      (
        'chunks',
        'exists (select 1 from public.sources p where p.id = chunks.source_id and p.user_id = (select auth.uid()))'
      ),
      (
        'papers',
        '(papers.source_id is null or exists (select 1 from public.sources p where p.id = papers.source_id and p.user_id = (select auth.uid())))'
      ),
      (
        'questions',
        'exists (select 1 from public.papers p where p.id = questions.paper_id and p.user_id = (select auth.uid()))'
      ),
      (
        'answers',
        'exists (select 1 from public.questions p where p.id = answers.question_id and p.user_id = (select auth.uid())) and (answers.ai_raw_response_id is null or exists (select 1 from public.ai_raw_responses p where p.id = answers.ai_raw_response_id and p.user_id = (select auth.uid())))'
      ),
      (
        'error_overrides',
        '(error_overrides.answer_id is null or exists (select 1 from public.answers p where p.id = error_overrides.answer_id and p.user_id = (select auth.uid())))'
      ),
      (
        'cards',
        '(cards.note_id is null or exists (select 1 from public.notes p where p.id = cards.note_id and p.user_id = (select auth.uid())))'
      ),
      (
        'review_logs',
        'exists (select 1 from public.cards p where p.id = review_logs.card_id and p.user_id = (select auth.uid()))'
      ),
      (
        'tutor_messages',
        'exists (select 1 from public.tutor_threads p where p.id = tutor_messages.thread_id and p.user_id = (select auth.uid()))'
      ),
      (
        'practice_sessions',
        '(practice_sessions.paper_id is null or exists (select 1 from public.papers p where p.id = practice_sessions.paper_id and p.user_id = (select auth.uid())))'
      ),
      (
        'exam_attempts',
        '(exam_attempts.paper_id is null or exists (select 1 from public.papers p where p.id = exam_attempts.paper_id and p.user_id = (select auth.uid())))'
      )
    ) as t(tbl, parent_check)
  loop
    v_check := format('((select auth.uid()) = user_id and %s)', spec.parent_check);

    execute format(
      'drop policy if exists %I on public.%I',
      spec.tbl || '_insert_own', spec.tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (%s)',
      spec.tbl || '_insert_own', spec.tbl, v_check
    );

    execute format(
      'drop policy if exists %I on public.%I',
      spec.tbl || '_update_own', spec.tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check (%s)',
      spec.tbl || '_update_own', spec.tbl, v_check
    );
  end loop;
end $$;

-- Read-only own (service-role write): AI runs/tool calls, subscriptions,
-- purchases, subscription events, audit and analytics.
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'ai_runs', 'ai_tool_calls', 'subscriptions', 'purchases',
    'subscriptions_events', 'audit_log', 'analytics_events'
  ])
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'revoke all on table public.%I from public, anon, authenticated', t
    );
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
    execute format(
      'drop policy if exists %I on public.%I', t || '_select_own', t
    );
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || '_select_own', t
    );
  end loop;
end $$;

-- Raw AI responses: owner can read and delete (SPEC §14.8), service writes.
alter table public.ai_raw_responses enable row level security;
revoke all on table public.ai_raw_responses from public, anon, authenticated;
grant select, delete on table public.ai_raw_responses to authenticated;
grant all on table public.ai_raw_responses to service_role;
drop policy if exists ai_raw_responses_select_own on public.ai_raw_responses;
create policy ai_raw_responses_select_own on public.ai_raw_responses
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ai_raw_responses_delete_own on public.ai_raw_responses;
create policy ai_raw_responses_delete_own on public.ai_raw_responses
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Credit ledger: append-only. Owner read; service_role insert via server
-- routes/webhooks only; no update/delete grants anywhere (trigger also blocks
-- UPDATE). Account deletion removes rows through auth.users cascade.
alter table public.credit_ledger enable row level security;
revoke all on table public.credit_ledger
  from public, anon, authenticated, service_role;
grant select on table public.credit_ledger to authenticated;
grant select, insert on table public.credit_ledger to service_role;
drop policy if exists credit_ledger_select_own on public.credit_ledger;
create policy credit_ledger_select_own on public.credit_ledger
  for select to authenticated using ((select auth.uid()) = user_id);

comment on table public.credit_ledger is
  'Append-only credit ledger (SPEC §14.6). Authenticated: select own only. service_role: select/insert only. No update/delete.';

comment on table public.subscriptions is
  'Stripe subscription state. Reads are owner-only; writes happen in server webhook route via service_role.';
comment on table public.purchases is
  'Stripe top-up purchases. Reads are owner-only; writes happen in server webhook route via service_role.';
comment on table public.ai_runs is
  'AI gateway runs. Owner reads own rows; only server gateway (service_role) writes.';
comment on table public.audit_log is
  'Append-only audit trail written by server routes with service_role.';

-- ---------------------------------------------------------------------------
-- Storage (SPEC §7.7/§15.8, §16.5): private bucket, path {user_id}/{asset_id}/{file}
-- Bucket limits match paid tier max: 25 MB and pdf/png/jpeg only.
-- Free-trial restrictions (5 MB PDF, on-device parse, 3,000-char excerpt stored
-- and original discarded) and per-user quota accounting are enforced by the
-- application; the bucket remains private with signed URL access.
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('storage.buckets') is not null then
    execute $sql$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values (
        'user-media',
        'user-media',
        false,
        26214400,
        array['application/pdf', 'image/png', 'image/jpeg']
      )
      on conflict (id) do update
        set public = excluded.public,
            file_size_limit = excluded.file_size_limit,
            allowed_mime_types = excluded.allowed_mime_types
    $sql$;
  end if;

  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists user_media_select on storage.objects';
    execute $sql$
      create policy user_media_select on storage.objects
        for select to authenticated
        using (
          bucket_id = 'user-media'
          and split_part(name, '/', 1) = (select auth.uid())::text
        )
    $sql$;

    execute 'drop policy if exists user_media_insert on storage.objects';
    execute $sql$
      create policy user_media_insert on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'user-media'
          and split_part(name, '/', 1) = (select auth.uid())::text
        )
    $sql$;

    execute 'drop policy if exists user_media_update on storage.objects';
    execute $sql$
      create policy user_media_update on storage.objects
        for update to authenticated
        using (
          bucket_id = 'user-media'
          and split_part(name, '/', 1) = (select auth.uid())::text
        )
        with check (
          bucket_id = 'user-media'
          and split_part(name, '/', 1) = (select auth.uid())::text
        )
    $sql$;

    execute 'drop policy if exists user_media_delete on storage.objects';
    execute $sql$
      create policy user_media_delete on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'user-media'
          and split_part(name, '/', 1) = (select auth.uid())::text
        )
    $sql$;
  end if;
end $$;
