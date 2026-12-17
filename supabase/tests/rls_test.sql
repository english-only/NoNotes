-- pgTAP RLS tests for the Manan v2 hosted schema.
-- Run with: supabase test db  (requires local Supabase CLI + Docker).
-- Covers: anon denied on user tables, catalog public read, owner CRUD,
-- stranger denied/isolated, row intact after denied write, credit ledger
-- append-only, AI raw response owner delete, service-role-only writes.
begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
grant execute on all functions in schema extensions to anon, authenticated, service_role;
set local search_path = public, extensions;

select plan(132);

-- ---------------------------------------------------------------------------
-- Fixtures (run as the migration/owner role)
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, email, aud, role, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'owner@example.test', 'authenticated', 'authenticated', '',
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, now(), now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'stranger@example.test', 'authenticated', 'authenticated', '',
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, now(), now()
  );

insert into public.courses (id, slug, title, nesa_code, kla, selectable, colour, sort_order)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'test-course', 'Test Course',
  '99999', 'Test KLA', true, '#1F1D52', 1
);

insert into public.syllabus_versions (
  id, code, title, course_slugs, year, implementation_year,
  first_hsc_year, last_hsc_year, status, source_url, checked_at
)
values (
  'f1111111-1111-4111-8111-111111111111',
  'test-syllabus-2026',
  'Test Syllabus 2026',
  array['test-course'],
  2026,
  2026,
  2027,
  null,
  'current',
  'https://curriculum.nsw.edu.au/',
  '2026-12-13'
);

insert into public.course_syllabus (id, course_id, syllabus_version_id)
values (
  'f2222222-2222-4222-8222-222222222222',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'f1111111-1111-4111-8111-111111111111'
);

insert into public.credit_ledger (id, user_id, kind, credits)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '11111111-1111-4111-8111-111111111111',
  'grant',
  100
);

insert into public.ai_raw_responses (id, user_id, raw_output)
values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  '11111111-1111-4111-8111-111111111111',
  'raw model output'
);

-- ---------------------------------------------------------------------------
-- Schema shape
-- ---------------------------------------------------------------------------
select ok(
  (
    select count(*) = 37
    from pg_tables
    where schemaname = 'public'
      and tablename = any (array[
        'courses', 'syllabus_versions', 'course_syllabus', 'syllabus_modules',
        'topics', 'content_points', 'profiles', 'user_settings',
        'user_course_context', 'progress', 'notes', 'note_revisions',
        'media_assets', 'sources', 'chunks', 'papers', 'questions', 'answers',
        'error_overrides', 'practice_sessions', 'exam_attempts', 'exam_dates',
        'cards', 'review_logs', 'study_sessions', 'tutor_threads',
        'tutor_messages', 'plan_blocks', 'ai_runs', 'ai_tool_calls',
        'ai_raw_responses', 'credit_ledger', 'subscriptions', 'purchases',
        'subscriptions_events', 'audit_log', 'analytics_events'
      ])
  ),
  'all 37 application tables exist'
);

select ok(
  not exists (
    select 1
    from pg_tables
    where schemaname = 'public'
      and tablename = any (array[
        'courses', 'syllabus_versions', 'course_syllabus', 'syllabus_modules',
        'topics', 'content_points', 'profiles', 'user_settings',
        'user_course_context', 'progress', 'notes', 'note_revisions',
        'media_assets', 'sources', 'chunks', 'papers', 'questions', 'answers',
        'error_overrides', 'practice_sessions', 'exam_attempts', 'exam_dates',
        'cards', 'review_logs', 'study_sessions', 'tutor_threads',
        'tutor_messages', 'plan_blocks', 'ai_runs', 'ai_tool_calls',
        'ai_raw_responses', 'credit_ledger', 'subscriptions', 'purchases',
        'subscriptions_events', 'audit_log', 'analytics_events'
      ])
      and rowsecurity = false
  ),
  'RLS is enabled on every application table'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'public'
      and tablename = 'credit_ledger'
  ),
  1,
  'credit_ledger has exactly one RLS policy'
);

select ok(
  not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'credit_ledger'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  ),
  'credit_ledger has no authenticated write policies'
);

select is(
  (
    select count(*)::int
    from pg_policies
    where schemaname = 'public'
      and policyname in (
        'note_revisions_insert_own', 'note_revisions_update_own',
        'chunks_insert_own', 'chunks_update_own',
        'papers_insert_own', 'papers_update_own',
        'questions_insert_own', 'questions_update_own',
        'answers_insert_own', 'answers_update_own',
        'error_overrides_insert_own', 'error_overrides_update_own',
        'cards_insert_own', 'cards_update_own',
        'review_logs_insert_own', 'review_logs_update_own',
        'tutor_messages_insert_own', 'tutor_messages_update_own',
        'practice_sessions_insert_own', 'practice_sessions_update_own',
        'exam_attempts_insert_own', 'exam_attempts_update_own'
      )
      and cmd in ('INSERT', 'UPDATE')
      and roles = array['authenticated']::name[]
      and with_check is not null
      and with_check ilike '%exists%'
  ),
  22,
  'hardened child tables have authenticated insert/update policies with parent checks'
);

select ok(
  exists (
    select 1 from storage.buckets where id = 'user-media' and public = false
  ),
  'private user-media bucket exists'
);

select ok(
  (
    select file_size_limit = 26214400
      and allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg']::text[]
    from storage.buckets where id = 'user-media'
  ),
  'user-media bucket enforces 25 MB and pdf/png/jpeg only'
);

select throws_ok(
  $$insert into public.syllabus_versions (
      code, title, implementation_year, first_hsc_year, status, source_url, checked_at
    ) values (
      'bad-order', 'Bad order', 2027, 2026, 'current',
      'https://curriculum.nsw.edu.au/', '2026-12-13'
    )$$,
  '23514',
  null,
  'syllabus_version rejects first_hsc_year before implementation_year'
);

select throws_ok(
  $$insert into public.syllabus_versions (
      code, title, implementation_year, first_hsc_year, status, checked_at
    ) values (
      'no-source', 'Missing source', 2026, 2027, 'current', '2026-12-13'
    )$$,
  '23502',
  null,
  'syllabus_version requires source_url provenance'
);

select ok(
  has_table_privilege('service_role', 'public.credit_ledger', 'select')
  and has_table_privilege('service_role', 'public.credit_ledger', 'insert')
  and not has_table_privilege('service_role', 'public.credit_ledger', 'update')
  and not has_table_privilege('service_role', 'public.credit_ledger', 'delete'),
  'service_role has select/insert only on credit_ledger'
);

select ok(
  not has_function_privilege('anon', 'public.credit_ledger_balance(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.credit_ledger_hold(uuid,integer,text)', 'execute')
  and not has_function_privilege('anon', 'public.credit_ledger_settle(uuid,uuid,integer)', 'execute')
  and not has_function_privilege('anon', 'public.credit_ledger_refund(uuid,uuid)', 'execute')
  and not has_function_privilege('anon', 'public.credit_ledger_grant(uuid,integer,text,text,text)', 'execute')
  and not has_function_privilege('authenticated', 'public.credit_ledger_balance(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.credit_ledger_hold(uuid,integer,text)', 'execute')
  and not has_function_privilege('authenticated', 'public.credit_ledger_settle(uuid,uuid,integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.credit_ledger_refund(uuid,uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.credit_ledger_grant(uuid,integer,text,text,text)', 'execute'),
  'credit ledger RPCs are not executable by anon or authenticated'
);

select ok(
  has_function_privilege('service_role', 'public.credit_ledger_balance(uuid)', 'execute')
  and has_function_privilege('service_role', 'public.credit_ledger_hold(uuid,integer,text)', 'execute')
  and has_function_privilege('service_role', 'public.credit_ledger_settle(uuid,uuid,integer)', 'execute')
  and has_function_privilege('service_role', 'public.credit_ledger_refund(uuid,uuid)', 'execute')
  and has_function_privilege('service_role', 'public.credit_ledger_grant(uuid,integer,text,text,text)', 'execute'),
  'credit ledger RPCs are executable by service_role'
);

-- ---------------------------------------------------------------------------
-- Anon: catalog public read, user tables denied
-- ---------------------------------------------------------------------------
set local role anon;

select results_eq(
  $$select slug from public.courses where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  $$values ('test-course'::text)$$,
  'anon can read catalog courses'
);

select throws_ok(
  $$insert into public.courses (slug, title) values ('anon-write', 'Nope')$$,
  '42501',
  null,
  'anon cannot write catalog courses'
);

select throws_ok(
  $$select * from public.notes$$,
  '42501',
  null,
  'anon is denied notes'
);

select throws_ok(
  $$insert into public.credit_ledger (user_id, kind, credits)
    values ('11111111-1111-4111-8111-111111111111', 'grant', 999)$$,
  '42501',
  null,
  'anon cannot insert credit_ledger'
);

select throws_ok(
  $$select public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid)$$,
  '42501',
  null,
  'anon cannot execute credit_ledger_balance'
);

reset role;

-- ---------------------------------------------------------------------------
-- Owner: CRUD and ownership enforcement
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select lives_ok(
  $$insert into public.notes (id, title, blocks)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'Owner note',
      '[]'::jsonb
    )$$,
  'owner can insert a note (user_id defaults to auth.uid())'
);

select is(
  (select count(*)::int from public.notes where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'owner can read own note'
);

select lives_ok(
  $$update public.notes
    set title = 'Owner note updated'
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
  'owner can update own note'
);

select is(
  (select title from public.notes where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'Owner note updated'::text,
  'owner sees updated note title'
);

select lives_ok(
  $$insert into public.cards (note_id, content)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '{"front":"What is a derivative?","back":"Rate of change"}'::jsonb
    )$$,
  'owner can insert a card'
);

select is(
  (select count(*)::int from public.cards),
  1,
  'owner can read own card'
);

select lives_ok(
  $$insert into public.profiles (display_name) values ('Owner')$$,
  'owner can insert own profile'
);

select throws_ok(
  $$insert into public.notes (user_id, title)
    values ('22222222-2222-4222-8222-222222222222', 'Forged note')$$,
  '42501',
  'new row violates row-level security policy for table "notes"',
  'owner cannot insert a note for another user'
);

select results_eq(
  $$select credits from public.credit_ledger
    where user_id = '11111111-1111-4111-8111-111111111111'$$,
  $$values (100)$$,
  'owner can read own credit ledger'
);

select throws_ok(
  $$insert into public.credit_ledger (user_id, kind, credits)
    values ('11111111-1111-4111-8111-111111111111', 'grant', 500)$$,
  '42501',
  null,
  'owner cannot mint credits in credit_ledger'
);

select throws_ok(
  $$update public.credit_ledger set credits = 999
    where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'$$,
  '42501',
  null,
  'owner cannot update credit_ledger'
);

select throws_ok(
  $$insert into public.courses (slug, title) values ('owner-write', 'Nope')$$,
  '42501',
  null,
  'authenticated owner cannot write catalog courses'
);

select throws_ok(
  $$select public.credit_ledger_hold('11111111-1111-4111-8111-111111111111'::uuid, 10)$$,
  '42501',
  null,
  'authenticated cannot execute credit_ledger_hold'
);

select lives_ok(
  $$insert into public.plan_blocks (title, date, kind, minutes, state, moved_from, order_index, reason)
    values ('Review derivatives', '2027-03-01', 'review', 25, 'planned', '2027-02-28', 1, 'Due cards')$$,
  'owner can insert plan block with local date/kind/minutes shape'
);

select throws_ok(
  $$insert into public.plan_blocks (title, date, kind, minutes)
    values ('Bad block', '2027-03-01', 'nap', 25)$$,
  '23514',
  null,
  'plan block rejects unknown kind'
);

-- ---------------------------------------------------------------------------
-- Stranger: isolation
-- ---------------------------------------------------------------------------
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*)::int from public.notes),
  0,
  'stranger cannot read owner note'
);

with updated as (
  update public.notes
  set title = 'Hacked'
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  returning 1
)
select is(
  (select count(*)::int from updated),
  0,
  'stranger update affects no owner rows'
);

with deleted as (
  delete from public.notes
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  returning 1
)
select is(
  (select count(*)::int from deleted),
  0,
  'stranger delete affects no owner rows'
);

select is(
  (select count(*)::int from public.credit_ledger),
  0,
  'stranger cannot read owner credit ledger'
);

select throws_ok(
  $$insert into public.notes (user_id, title)
    values ('11111111-1111-4111-8111-111111111111', 'Forged for owner')$$,
  '42501',
  'new row violates row-level security policy for table "notes"',
  'stranger cannot insert a note for owner'
);

select is(
  (select count(*)::int from public.cards),
  0,
  'stranger cannot read owner card'
);

-- ---------------------------------------------------------------------------
-- Row intact after denied write (back as owner)
-- ---------------------------------------------------------------------------
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select title from public.notes where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'Owner note updated'::text,
  'owner note is intact after stranger denied write'
);

select lives_ok(
  $$delete from public.ai_raw_responses
    where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'$$,
  'owner can delete own ai_raw_responses'
);

select is(
  (select count(*)::int from public.ai_raw_responses),
  0,
  'owner ai_raw_responses delete took effect'
);

select throws_ok(
  $$insert into public.ai_runs (user_id, kind)
    values ('11111111-1111-4111-8111-111111111111', 'tutor')$$,
  '42501',
  null,
  'owner cannot insert ai_runs (service-role only)'
);

select throws_ok(
  $$insert into public.subscriptions (user_id, plan)
    values ('11111111-1111-4111-8111-111111111111', 'pro')$$,
  '42501',
  null,
  'owner cannot insert subscriptions (service-role only)'
);

select lives_ok(
  $$delete from public.notes
    where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
  'owner can delete own note'
);

select is(
  (select count(*)::int from public.notes),
  0,
  'owner note delete took effect'
);

select is(
  (select count(*)::int from public.cards),
  0,
  'deleting a note cascades to its cards'
);

-- ---------------------------------------------------------------------------
-- Forged-parent RLS (audit M4): child rows cannot reference another user's
-- parent row, while null nullable parents remain allowed.
-- ---------------------------------------------------------------------------
reset role;

-- Parent fixtures owned by owner and stranger (inserted as admin).
insert into public.notes (id, user_id, title) values
  (
    'e1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'Owner parent note'
  ),
  (
    'e2000001-0000-4000-8000-000000000001',
    '22222222-2222-4222-8222-222222222222',
    'Stranger parent note'
  );

insert into public.sources (id, user_id, kind, title) values
  (
    'e1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'text',
    'Owner source'
  ),
  (
    'e2000002-0000-4000-8000-000000000002',
    '22222222-2222-4222-8222-222222222222',
    'text',
    'Stranger source'
  );

insert into public.papers (id, user_id, source_id, title) values
  (
    'e1000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'e1000002-0000-4000-8000-000000000002',
    'Owner paper'
  ),
  (
    'e2000003-0000-4000-8000-000000000003',
    '22222222-2222-4222-8222-222222222222',
    'e2000002-0000-4000-8000-000000000002',
    'Stranger paper'
  );

insert into public.questions (id, user_id, paper_id, prompt) values
  (
    'e1000004-0000-4000-8000-000000000004',
    '11111111-1111-4111-8111-111111111111',
    'e1000003-0000-4000-8000-000000000003',
    'Owner question'
  ),
  (
    'e2000004-0000-4000-8000-000000000004',
    '22222222-2222-4222-8222-222222222222',
    'e2000003-0000-4000-8000-000000000003',
    'Stranger question'
  );

insert into public.ai_raw_responses (id, user_id, raw_output) values
  (
    'e1000008-0000-4000-8000-000000000008',
    '11111111-1111-4111-8111-111111111111',
    'owner raw output'
  ),
  (
    'e2000008-0000-4000-8000-000000000008',
    '22222222-2222-4222-8222-222222222222',
    'stranger raw output'
  );

insert into public.answers (id, user_id, question_id, ai_raw_response_id) values
  (
    'e1000005-0000-4000-8000-000000000005',
    '11111111-1111-4111-8111-111111111111',
    'e1000004-0000-4000-8000-000000000004',
    'e1000008-0000-4000-8000-000000000008'
  ),
  (
    'e2000005-0000-4000-8000-000000000005',
    '22222222-2222-4222-8222-222222222222',
    'e2000004-0000-4000-8000-000000000004',
    'e2000008-0000-4000-8000-000000000008'
  );

insert into public.cards (id, user_id, note_id) values
  (
    'e1000006-0000-4000-8000-000000000006',
    '11111111-1111-4111-8111-111111111111',
    'e1000001-0000-4000-8000-000000000001'
  ),
  (
    'e2000006-0000-4000-8000-000000000006',
    '22222222-2222-4222-8222-222222222222',
    'e2000001-0000-4000-8000-000000000001'
  );

insert into public.tutor_threads (id, user_id, title) values
  (
    'e1000007-0000-4000-8000-000000000007',
    '11111111-1111-4111-8111-111111111111',
    'Owner thread'
  ),
  (
    'e2000007-0000-4000-8000-000000000007',
    '22222222-2222-4222-8222-222222222222',
    'Stranger thread'
  );

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.note_revisions (note_id, user_id)
    values (
      'e2000001-0000-4000-8000-000000000001',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a note revision for a stranger-owned note'
);

select throws_ok(
  $$insert into public.chunks (source_id, user_id)
    values (
      'e2000002-0000-4000-8000-000000000002',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a chunk for a stranger-owned source'
);

select throws_ok(
  $$insert into public.papers (source_id, user_id)
    values (
      'e2000002-0000-4000-8000-000000000002',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a paper for a stranger-owned source'
);

select throws_ok(
  $$insert into public.questions (paper_id, user_id)
    values (
      'e2000003-0000-4000-8000-000000000003',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a question for a stranger-owned paper'
);

select throws_ok(
  $$insert into public.answers (question_id, user_id)
    values (
      'e2000004-0000-4000-8000-000000000004',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert an answer for a stranger-owned question'
);

select throws_ok(
  $$insert into public.error_overrides (answer_id, user_id, error_kind)
    values (
      'e2000005-0000-4000-8000-000000000005',
      '11111111-1111-4111-8111-111111111111',
      'missing-cause'
    )$$,
  '42501',
  null,
  'owner cannot insert an error override for a stranger-owned answer'
);

select throws_ok(
  $$insert into public.cards (note_id, user_id)
    values (
      'e2000001-0000-4000-8000-000000000001',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a card for a stranger-owned note'
);

select throws_ok(
  $$insert into public.review_logs (card_id, user_id, rating)
    values (
      'e2000006-0000-4000-8000-000000000006',
      '11111111-1111-4111-8111-111111111111',
      4
    )$$,
  '42501',
  null,
  'owner cannot insert a review log for a stranger-owned card'
);

select throws_ok(
  $$insert into public.tutor_messages (thread_id, user_id, role)
    values (
      'e2000007-0000-4000-8000-000000000007',
      '11111111-1111-4111-8111-111111111111',
      'user'
    )$$,
  '42501',
  null,
  'owner cannot insert a tutor message for a stranger-owned thread'
);

select throws_ok(
  $$insert into public.practice_sessions (paper_id, user_id)
    values (
      'e2000003-0000-4000-8000-000000000003',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert a practice session for a stranger-owned paper'
);

select throws_ok(
  $$insert into public.exam_attempts (paper_id, user_id)
    values (
      'e2000003-0000-4000-8000-000000000003',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  '42501',
  null,
  'owner cannot insert an exam attempt for a stranger-owned paper'
);

select throws_ok(
  $$insert into public.answers (question_id, user_id, ai_raw_response_id)
    values (
      'e1000004-0000-4000-8000-000000000004',
      '11111111-1111-4111-8111-111111111111',
      'e2000008-0000-4000-8000-000000000008'
    )$$,
  '42501',
  null,
  'owner cannot link an answer to a stranger-owned raw AI response'
);

select throws_ok(
  $$update public.cards
    set note_id = 'e2000001-0000-4000-8000-000000000001'
    where id = 'e1000006-0000-4000-8000-000000000006'$$,
  '42501',
  null,
  'owner cannot repoint own card at a stranger-owned note'
);

select lives_ok(
  $$insert into public.cards (user_id)
    values ('11111111-1111-4111-8111-111111111111')$$,
  'owner can insert a card with a null parent note'
);

select lives_ok(
  $$insert into public.note_revisions (note_id, user_id)
    values (
      'e1000001-0000-4000-8000-000000000001',
      '11111111-1111-4111-8111-111111111111'
    )$$,
  'owner can insert a note revision for own note'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.note_revisions (note_id, user_id)
    values (
      'e1000001-0000-4000-8000-000000000001',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a note revision for an owner note'
);

select throws_ok(
  $$insert into public.chunks (source_id, user_id)
    values (
      'e1000002-0000-4000-8000-000000000002',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a chunk for an owner source'
);

select throws_ok(
  $$insert into public.papers (source_id, user_id)
    values (
      'e1000002-0000-4000-8000-000000000002',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a paper for an owner source'
);

select throws_ok(
  $$insert into public.questions (paper_id, user_id)
    values (
      'e1000003-0000-4000-8000-000000000003',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a question for an owner paper'
);

select throws_ok(
  $$insert into public.answers (question_id, user_id)
    values (
      'e1000004-0000-4000-8000-000000000004',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert an answer for an owner question'
);

select throws_ok(
  $$insert into public.error_overrides (answer_id, user_id, error_kind)
    values (
      'e1000005-0000-4000-8000-000000000005',
      '22222222-2222-4222-8222-222222222222',
      'missing-cause'
    )$$,
  '42501',
  null,
  'stranger cannot insert an error override for an owner answer'
);

select throws_ok(
  $$insert into public.cards (note_id, user_id)
    values (
      'e1000001-0000-4000-8000-000000000001',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a card for an owner note'
);

select throws_ok(
  $$insert into public.review_logs (card_id, user_id, rating)
    values (
      'e1000006-0000-4000-8000-000000000006',
      '22222222-2222-4222-8222-222222222222',
      4
    )$$,
  '42501',
  null,
  'stranger cannot insert a review log for an owner card'
);

select throws_ok(
  $$insert into public.tutor_messages (thread_id, user_id, role)
    values (
      'e1000007-0000-4000-8000-000000000007',
      '22222222-2222-4222-8222-222222222222',
      'user'
    )$$,
  '42501',
  null,
  'stranger cannot insert a tutor message for an owner thread'
);

select throws_ok(
  $$insert into public.practice_sessions (paper_id, user_id)
    values (
      'e1000003-0000-4000-8000-000000000003',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert a practice session for an owner paper'
);

select throws_ok(
  $$insert into public.exam_attempts (paper_id, user_id)
    values (
      'e1000003-0000-4000-8000-000000000003',
      '22222222-2222-4222-8222-222222222222'
    )$$,
  '42501',
  null,
  'stranger cannot insert an exam attempt for an owner paper'
);

select throws_ok(
  $$insert into public.answers (question_id, user_id, ai_raw_response_id)
    values (
      'e2000004-0000-4000-8000-000000000004',
      '22222222-2222-4222-8222-222222222222',
      'e1000008-0000-4000-8000-000000000008'
    )$$,
  '42501',
  null,
  'stranger cannot link an answer to an owner raw AI response'
);

-- ---------------------------------------------------------------------------
-- Append-only ledger enforced even for table owner/service path
-- ---------------------------------------------------------------------------
reset role;

select throws_ok(
  $$update public.credit_ledger set credits = 1
    where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'$$,
  'P0001',
  'credit_ledger is append-only',
  'credit_ledger update trigger blocks mutation'
);

select is(
  (select credits from public.credit_ledger where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  100,
  'credit_ledger row remains intact after blocked update'
);

-- ---------------------------------------------------------------------------
-- Service-role-only billing RPCs
-- ---------------------------------------------------------------------------
reset role;
set local role service_role;

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  100,
  'service_role balance reads the ledger sum'
);

select ok(
  public.credit_ledger_hold(
    '11111111-1111-4111-8111-111111111111'::uuid, 30, 'rpc-hold'
  ) ? 'holdId',
  'service_role hold returns holdId'
);

select ok(
  public.credit_ledger_hold(
    '11111111-1111-4111-8111-111111111111'::uuid, 500, 'too-much'
  ) = '{"error":"insufficient","balance":70}'::jsonb,
  'service_role hold reports insufficient balance'
);

select lives_ok(
  format(
    $$select public.credit_ledger_settle(%L::uuid, %L::uuid, 10)$$,
    '11111111-1111-4111-8111-111111111111',
    (
      select hold_id::text from public.credit_ledger
      where user_id = '11111111-1111-4111-8111-111111111111'
        and kind = 'hold' and ref = 'rpc-hold'
    )
  ),
  'service_role can settle a hold'
);

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  90,
  'settle adjusts balance to held minus actual'
);

select lives_ok(
  format(
    $$select public.credit_ledger_settle(%L::uuid, %L::uuid, 25)$$,
    '11111111-1111-4111-8111-111111111111',
    (
      select hold_id::text from public.credit_ledger
      where user_id = '11111111-1111-4111-8111-111111111111'
        and kind = 'hold' and ref = 'rpc-hold'
    )
  ),
  'repeated settle is an idempotent no-op'
);

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  90,
  'repeated settle does not change balance'
);

select ok(
  public.credit_ledger_hold(
    '11111111-1111-4111-8111-111111111111'::uuid, 20, 'rpc-refund'
  ) ? 'holdId',
  'service_role creates a second hold for refund'
);

select lives_ok(
  format(
    $$select public.credit_ledger_refund(%L::uuid, %L::uuid)$$,
    '11111111-1111-4111-8111-111111111111',
    (
      select hold_id::text from public.credit_ledger
      where user_id = '11111111-1111-4111-8111-111111111111'
        and kind = 'hold' and ref = 'rpc-refund'
    )
  ),
  'service_role can refund a hold'
);

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  90,
  'refund releases the full hold'
);

select lives_ok(
  format(
    $$select public.credit_ledger_refund(%L::uuid, %L::uuid)$$,
    '11111111-1111-4111-8111-111111111111',
    (
      select hold_id::text from public.credit_ledger
      where user_id = '11111111-1111-4111-8111-111111111111'
        and kind = 'hold' and ref = 'rpc-refund'
    )
  ),
  'repeated refund is an idempotent no-op'
);

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  90,
  'repeated refund does not change balance'
);

select is(
  public.credit_ledger_grant(
    '11111111-1111-4111-8111-111111111111'::uuid,
    50, 'grant', 'rpc-grant', 'rpc-grant-key'
  ),
  true,
  'service_role grant inserts once'
);

select is(
  public.credit_ledger_grant(
    '11111111-1111-4111-8111-111111111111'::uuid,
    50, 'grant', 'rpc-grant', 'rpc-grant-key'
  ),
  false,
  'duplicate grant key returns false'
);

select is(
  public.credit_ledger_balance('11111111-1111-4111-8111-111111111111'::uuid),
  140,
  'grant increases balance once'
);

select throws_ok(
  $$select public.credit_ledger_grant(
      '11111111-1111-4111-8111-111111111111'::uuid,
      10, 'refund', 'bad', 'bad-key'
    )$$,
  '22023',
  null,
  'grant rejects unsupported kinds'
);

-- ---------------------------------------------------------------------------
-- Manan v2 runtime durability RPCs (0002_runtime_durability.sql)
-- ---------------------------------------------------------------------------
reset role;

-- Function privileges and rate-limit index
select ok(
  has_function_privilege(
    'service_role',
    'public.apply_review_log_idempotent(uuid,uuid,uuid,integer,integer,jsonb,jsonb,timestamptz)',
    'execute'
  )
  and has_function_privilege(
    'authenticated',
    'public.apply_review_log_idempotent(uuid,uuid,uuid,integer,integer,jsonb,jsonb,timestamptz)',
    'execute'
  )
  and not has_function_privilege(
    'anon',
    'public.apply_review_log_idempotent(uuid,uuid,uuid,integer,integer,jsonb,jsonb,timestamptz)',
    'execute'
  ),
  'apply_review_log_idempotent is executable by authenticated and service_role, not anon'
);

select ok(
  not has_function_privilege(
    'anon', 'public.consume_rate_limit(uuid,text,integer,integer)', 'execute'
  )
  and not has_function_privilege(
    'authenticated', 'public.consume_rate_limit(uuid,text,integer,integer)', 'execute'
  )
  and has_function_privilege(
    'service_role', 'public.consume_rate_limit(uuid,text,integer,integer)', 'execute'
  ),
  'consume_rate_limit is service_role only'
);

select ok(
  not has_function_privilege(
    'anon', 'public.reserve_ai_run(uuid,text,text,text)', 'execute'
  )
  and not has_function_privilege(
    'authenticated', 'public.reserve_ai_run(uuid,text,text,text)', 'execute'
  )
  and has_function_privilege(
    'service_role', 'public.reserve_ai_run(uuid,text,text,text)', 'execute'
  ),
  'reserve_ai_run is service_role only'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.complete_ai_run(uuid,uuid,text,integer,integer,integer,numeric,integer,text,text,text)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.complete_ai_run(uuid,uuid,text,integer,integer,integer,numeric,integer,text,text,text)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.complete_ai_run(uuid,uuid,text,integer,integer,integer,numeric,integer,text,text,text)',
    'execute'
  ),
  'complete_ai_run is service_role only'
);

select ok(
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'audit_log'
      and indexname = 'audit_log_user_action_created_idx'
  ),
  'audit_log has the rate-limit composite index'
);

-- anon cannot execute runtime RPCs
set local role anon;

select throws_ok(
  $$select public.consume_rate_limit(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'anon-bucket', 60000, 1
    )$$,
  '42501',
  null,
  'anon cannot execute consume_rate_limit'
);

select throws_ok(
  $$select public.reserve_ai_run(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'tutor', null, null
    )$$,
  '42501',
  null,
  'anon cannot execute reserve_ai_run'
);

select throws_ok(
  $$select public.complete_ai_run(
      'e9999999-0000-4000-8000-000000000099'::uuid,
      '11111111-1111-4111-8111-111111111111'::uuid,
      'failed', 0, null, null, null, null, null, null, null
    )$$,
  '42501',
  null,
  'anon cannot execute complete_ai_run'
);

select throws_ok(
  $$select public.apply_review_log_idempotent(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'e1000006-0000-4000-8000-000000000006'::uuid,
      'e1000100-0000-4000-8000-000000000100'::uuid,
      3, null, null, null, null
    )$$,
  '42501',
  null,
  'anon cannot execute apply_review_log_idempotent'
);

reset role;

-- Prepare owner card for idempotency assertions.
update public.cards
   set fsrs = '{"stability": 1, "difficulty": 5}'::jsonb,
       due = '2027-01-01T00:00:00Z'::timestamptz
 where id = 'e1000006-0000-4000-8000-000000000006';

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$select public.consume_rate_limit(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'owner-bucket', 60000, 1
    )$$,
  '42501',
  null,
  'authenticated cannot execute consume_rate_limit'
);

select throws_ok(
  $$select public.reserve_ai_run(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'tutor', null, 'owner-key'
    )$$,
  '42501',
  null,
  'authenticated cannot execute reserve_ai_run'
);

select throws_ok(
  $$select public.complete_ai_run(
      'e9999999-0000-4000-8000-000000000099'::uuid,
      '11111111-1111-4111-8111-111111111111'::uuid,
      'completed', 0, null, null, null, null, null, null, null
    )$$,
  '42501',
  null,
  'authenticated cannot execute complete_ai_run'
);

-- Owner review apply and replay
select ok(
  public.apply_review_log_idempotent(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'e1000006-0000-4000-8000-000000000006'::uuid,
    'e1000101-0000-4000-8000-000000000101'::uuid,
    3, 1200, '{"source":"offline"}'::jsonb,
    '{"stability":2.5,"difficulty":4}'::jsonb,
    '2027-02-01T00:00:00Z'::timestamptz
  ) = '{"applied":true,"duplicate":false,"log_id":"e1000101-0000-4000-8000-000000000101","card_id":"e1000006-0000-4000-8000-000000000006"}'::jsonb,
  'authenticated owner can apply a review log idempotently'
);

select ok(
  (
    select fsrs = '{"stability":2.5,"difficulty":4}'::jsonb
       and due = '2027-02-01T00:00:00Z'::timestamptz
    from public.cards
    where id = 'e1000006-0000-4000-8000-000000000006'
  ),
  'apply_review_log_idempotent updates card fsrs and due'
);

select ok(
  public.apply_review_log_idempotent(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'e1000006-0000-4000-8000-000000000006'::uuid,
    'e1000101-0000-4000-8000-000000000101'::uuid,
    4, 999, '{}'::jsonb,
    '{"stability":99}'::jsonb,
    '2028-01-01T00:00:00Z'::timestamptz
  ) = '{"applied":false,"duplicate":true,"log_id":"e1000101-0000-4000-8000-000000000101","card_id":"e1000006-0000-4000-8000-000000000006"}'::jsonb,
  'replaying the same review log id is idempotent'
);

select ok(
  (
    select fsrs = '{"stability":2.5,"difficulty":4}'::jsonb
       and due = '2027-02-01T00:00:00Z'::timestamptz
    from public.cards
    where id = 'e1000006-0000-4000-8000-000000000006'
  ),
  'duplicate review log does not overwrite card fsrs or due'
);

select ok(
  (
    select count(*)::int
    from public.review_logs
    where card_id = 'e1000006-0000-4000-8000-000000000006'
  ) = 1
  and (
    select rating = 3 and duration_ms = 1200
    from public.review_logs
    where id = 'e1000101-0000-4000-8000-000000000101'
  ),
  'duplicate review log keeps one row with the original values'
);

select throws_ok(
  $$select public.apply_review_log_idempotent(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'e2000006-0000-4000-8000-000000000006'::uuid,
      'e1000102-0000-4000-8000-000000000102'::uuid,
      4, null, null, null, null
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot apply a review log for another user'
);

select throws_ok(
  $$select public.apply_review_log_idempotent(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'e2000006-0000-4000-8000-000000000006'::uuid,
      'e1000103-0000-4000-8000-000000000103'::uuid,
      4, null, null, null, null
    )$$,
  'P0002',
  'card not found',
  'authenticated owner cannot apply a review log to a stranger card'
);

-- service_role can apply for any user
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

select ok(
  public.apply_review_log_idempotent(
    '22222222-2222-4222-8222-222222222222'::uuid,
    'e2000006-0000-4000-8000-000000000006'::uuid,
    'e2000101-0000-4000-8000-000000000101'::uuid,
    4, 700, null, '{"stability":3}'::jsonb, '2027-03-01T00:00:00Z'::timestamptz
  ) = '{"applied":true,"duplicate":false,"log_id":"e2000101-0000-4000-8000-000000000101","card_id":"e2000006-0000-4000-8000-000000000006"}'::jsonb,
  'service_role can apply a review log for any user'
);

-- Rate limiting
select ok(
  public.consume_rate_limit(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'runtime-test', 60000, 2
  ) = '{"allowed":true,"remaining":1}'::jsonb,
  'consume_rate_limit allows the first call and reports remaining'
);

select ok(
  public.consume_rate_limit(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'runtime-test', 60000, 2
  ) = '{"allowed":true,"remaining":0}'::jsonb,
  'consume_rate_limit allows calls up to the max'
);

select ok(
  (result->>'allowed')::boolean = false
  and (result->>'remaining')::int = 0
  and (result->>'retryAfterSeconds')::int between 1 and 60,
  'consume_rate_limit denies calls over the max with retryAfterSeconds'
)
from (
  select public.consume_rate_limit(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'runtime-test', 60000, 2
  ) as result
) s;

select ok(
  public.consume_rate_limit(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'runtime-other', 60000, 1
  ) = '{"allowed":true,"remaining":0}'::jsonb,
  'consume_rate_limit buckets are independent'
);

select ok(
  (
    select count(*)::int
    from public.audit_log
    where user_id = '11111111-1111-4111-8111-111111111111'
      and action = 'rate_limit:runtime-test'
      and entity_type = 'rate_limit'
  ) = 2
  and (
    select count(*)::int
    from public.audit_log
    where user_id = '11111111-1111-4111-8111-111111111111'
      and action = 'rate_limit:runtime-other'
  ) = 1,
  'consume_rate_limit records audit_log rows per bucket'
);

-- Reserve / complete / replay / retry AI runs
select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', 'test-model', 'runtime-run-1'
  ) - 'run_id' = '{"state":"reserved","status":"pending"}'::jsonb,
  'reserve_ai_run reserves a new keyed run'
);

select ok(
  exists (
    select 1
    from public.ai_runs
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = 'runtime-run-1'
      and kind = 'tutor'
      and model = 'test-model'
      and status = 'pending'
      and credits = 0
  ),
  'reserve_ai_run inserts a pending ai_runs row with the idempotency key'
);

select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', 'test-model', 'runtime-run-1'
  ) = jsonb_build_object(
    'state', 'in_progress',
    'run_id', (
      select id from public.ai_runs
      where user_id = '11111111-1111-4111-8111-111111111111'
        and idempotency_key = 'runtime-run-1'
    ),
    'status', 'pending'
  ),
  'reserving an active key returns in_progress with the run id'
);

select lives_ok(
  $$select public.complete_ai_run(
      (select id from public.ai_runs
        where user_id = '11111111-1111-4111-8111-111111111111'
          and idempotency_key = 'runtime-run-1'),
      '11111111-1111-4111-8111-111111111111'::uuid,
      'completed',
      2, 10, 20,
      0.012345::numeric,
      450,
      null,
      '{"answer":"hello"}',
      'tutor'
    )$$,
  'complete_ai_run completes a run with usage metadata'
);

select ok(
  (
    select status = 'completed'
       and credits = 2
       and input_tokens = 10
       and output_tokens = 20
       and provider_cost_aud = 0.012345::numeric
       and latency_ms = 450
       and error_code is null
    from public.ai_runs
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = 'runtime-run-1'
  )
  and (
    select count(*)::int = 1
    from public.ai_raw_responses r
    join public.ai_runs a on a.id = r.ai_run_id
    where a.user_id = '11111111-1111-4111-8111-111111111111'
      and a.idempotency_key = 'runtime-run-1'
      and r.kind = 'tutor'
      and r.raw_output = '{"answer":"hello"}'
  ),
  'complete_ai_run updates run fields and stores the raw output'
);

select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', 'test-model', 'runtime-run-1'
  ) = jsonb_build_object(
    'state', 'completed',
    'run_id', (
      select id from public.ai_runs
      where user_id = '11111111-1111-4111-8111-111111111111'
        and idempotency_key = 'runtime-run-1'
    ),
    'status', 'completed',
    'model', 'test-model',
    'credits', 2,
    'input_tokens', 10,
    'output_tokens', 20,
    'raw_output', '{"answer":"hello"}',
    'raw_kind', 'tutor'
  ),
  'reserving a completed key returns completion metadata and raw output'
);

select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', null, 'runtime-run-2'
  ) - 'run_id' = '{"state":"reserved","status":"pending"}'::jsonb,
  'reserve_ai_run reserves a second keyed run'
);

select lives_ok(
  $$select public.complete_ai_run(
      (select id from public.ai_runs
        where user_id = '11111111-1111-4111-8111-111111111111'
          and idempotency_key = 'runtime-run-2'),
      '11111111-1111-4111-8111-111111111111'::uuid,
      'failed',
      null, 3, 0, 0, 100,
      'provider_error',
      'raw output must not be stored for a failure',
      'raw'
    )$$,
  'complete_ai_run records a failed run'
);

select ok(
  (
    select status = 'failed' and credits = 0 and error_code = 'provider_error'
    from public.ai_runs
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = 'runtime-run-2'
  )
  and not exists (
    select 1
    from public.ai_raw_responses r
    join public.ai_runs a on a.id = r.ai_run_id
    where a.user_id = '11111111-1111-4111-8111-111111111111'
      and a.idempotency_key = 'runtime-run-2'
  ),
  'failed run stores the error code and no raw output'
);

select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', null, 'runtime-run-2'
  ) = jsonb_build_object(
    'state', 'reserved',
    'run_id', (
      select id from public.ai_runs
      where user_id = '11111111-1111-4111-8111-111111111111'
        and idempotency_key = 'runtime-run-2'
    ),
    'status', 'pending',
    'retried', true
  ),
  'reserving a failed key retries it as a pending run'
);

select ok(
  (
    select status = 'pending' and error_code is null
    from public.ai_runs
    where user_id = '11111111-1111-4111-8111-111111111111'
      and idempotency_key = 'runtime-run-2'
  ),
  'retried run clears the previous error code'
);

select ok(
  public.reserve_ai_run(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'tutor', null, null
  ) - 'run_id' = '{"state":"reserved","status":"pending"}'::jsonb,
  'reserve_ai_run works without an idempotency key'
);

select ok(
  exists (
    select 1
    from public.ai_runs
    where user_id = '11111111-1111-4111-8111-111111111111'
      and kind = 'tutor'
      and idempotency_key is null
      and status = 'pending'
  ),
  'unkeyed reserve_ai_run inserts a pending ai_runs row'
);

select throws_ok(
  $$select public.complete_ai_run(
      'e9999999-0000-4000-8000-000000000099'::uuid,
      '11111111-1111-4111-8111-111111111111'::uuid,
      'completed', 0, null, null, null, null, null, null, null
    )$$,
  'P0002',
  'ai run not found',
  'complete_ai_run rejects an unknown run'
);

select throws_ok(
  $$select public.complete_ai_run(
      (select id from public.ai_runs
        where user_id = '11111111-1111-4111-8111-111111111111'
          and idempotency_key = 'runtime-run-1'),
      '11111111-1111-4111-8111-111111111111'::uuid,
      'pending', 0, null, null, null, null, null, null, null
    )$$,
  '22023',
  null,
  'complete_ai_run rejects statuses other than completed/failed/cancelled'
);

select throws_ok(
  $$select public.reserve_ai_run(
      '11111111-1111-4111-8111-111111111111'::uuid,
      '', null, null
    )$$,
  '22023',
  null,
  'reserve_ai_run rejects an empty kind'
);

reset role;

select * from finish();
rollback;
