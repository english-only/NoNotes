-- pgTAP tests for the Manan v2 atomic write RPCs (0004_atomic_writes.sql):
-- save_note_atomic, add_source_atomic, delete_course_atomic,
-- override_answer_atomic and undo_review_log_atomic.
begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
grant execute on all functions in schema extensions to anon, authenticated, service_role;
set local search_path = public, extensions;

select plan(63);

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
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'atomic-course', 'Atomic Course',
    '99991', 'Test KLA', true, '#1F1D52', 1
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', 'atomic-other', 'Atomic Other',
    '99992', 'Test KLA', true, '#1F1D52', 2
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac', 'atomic-delete', 'Atomic Delete',
    '99993', 'Test KLA', true, '#1F1D52', 3
  );

-- save_note_atomic fixture: one owner note + two prior revisions.
insert into public.notes (id, user_id, course_id, title, blocks, created_at, updated_at)
values (
  'b1000001-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Original',
  '[{"id":"b1","type":"paragraph","text":"Original body"}]'::jsonb,
  '2026-01-01T00:00:00Z'::timestamptz,
  '2026-01-01T00:00:00Z'::timestamptz
);

insert into public.note_revisions (id, note_id, user_id, title, blocks, created_at)
values
  (
    'c1000001-0000-4000-8000-000000000001',
    'b1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'Original', '[]'::jsonb, '2026-01-02T00:00:00Z'::timestamptz
  ),
  (
    'c1000002-0000-4000-8000-000000000002',
    'b1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'Original', '[]'::jsonb, '2026-01-03T00:00:00Z'::timestamptz
  );

-- add_source_atomic fixtures: an existing live source with a content hash.
insert into public.sources (
  id, user_id, course_id, kind, title, metadata, created_at, updated_at
)
values (
  'd1000001-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'text', 'Existing source',
  '{"contentHash":"hash-dup","text":"Existing","originalKind":"markdown"}'::jsonb,
  '2026-01-01T00:00:00Z'::timestamptz,
  '2026-01-01T00:00:00Z'::timestamptz
);

insert into public.chunks (
  id, user_id, source_id, content, chunk_index, token_count, metadata,
  created_at, updated_at
)
values
  (
    'e1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'd1000001-0000-4000-8000-000000000001',
    'Existing chunk one', 1, 3, '{"page":1}'::jsonb,
    '2026-01-01T00:00:00Z'::timestamptz,
    '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'e1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'd1000001-0000-4000-8000-000000000001',
    'Existing chunk zero', 0, 3, '{"page":1}'::jsonb,
    '2026-01-01T00:00:00Z'::timestamptz,
    '2026-01-01T00:00:00Z'::timestamptz
  );

-- delete_course_atomic fixtures: owner/stranger rows in course C,
-- plus owner rows in another course that must stay intact.
insert into public.user_course_context (
  id, user_id, course_id, settings, created_at, updated_at
)
values
  (
    'd2000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab',
    '{}'::jsonb, '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'd2000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    '{}'::jsonb, '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'd2000004-0000-4000-8000-000000000004',
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    '{}'::jsonb, '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.notes (id, user_id, course_id, title, blocks, deleted_at, created_at, updated_at)
values
  (
    'b1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'Delete owner note', '[]'::jsonb, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b1000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab',
    'Other course note', '[]'::jsonb, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b1000004-0000-4000-8000-000000000004',
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'Stranger note', '[]'::jsonb, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b1000005-0000-4000-8000-000000000005',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'Previously deleted note', '[]'::jsonb, '2025-12-01T00:00:00Z'::timestamptz,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.sources (id, user_id, course_id, kind, title, created_at, updated_at)
values
  (
    'd1000005-0000-4000-8000-000000000005',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'text', 'Delete owner source',
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'd1000006-0000-4000-8000-000000000006',
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'text', 'Stranger source',
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.papers (id, user_id, course_id, title, created_at, updated_at)
values
  (
    'f1000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Owner paper', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'f1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab',
    'Other course paper', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'f1000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'Delete owner paper', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'f1000004-0000-4000-8000-000000000004',
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac',
    'Stranger paper', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.questions (id, user_id, paper_id, prompt, created_at, updated_at)
values
  (
    'a1000004-0000-4000-8000-000000000004',
    '11111111-1111-4111-8111-111111111111',
    'f1000001-0000-4000-8000-000000000001',
    'Owner question', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'a1000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'f1000002-0000-4000-8000-000000000002',
    'Other course question', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'a1000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'f1000003-0000-4000-8000-000000000003',
    'Delete owner question', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'a1000005-0000-4000-8000-000000000005',
    '22222222-2222-4222-8222-222222222222',
    'f1000004-0000-4000-8000-000000000004',
    'Stranger question', '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.answers (
  id, user_id, question_id, response, marks_awarded, mark_total, ai_mark,
  is_estimate, criteria_scores, error_kinds, created_at, updated_at
)
values (
  'a2000001-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'a1000004-0000-4000-8000-000000000004',
  'Original answer', 2, 5, 2, true,
  '{"criterionMarks":[{"criterionId":"c1","awarded":2}],"courseId":"atomic-course","markedBy":"ai"}'::jsonb,
  array['no-evidence']::text[],
  '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
);

insert into public.cards (
  id, user_id, content, fsrs, due, deleted_at, created_at, updated_at
)
values
  (
    'b2000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","front":"Current front","back":"Current back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{"version":1,"due":0,"stability":9,"difficulty":5,"elapsed_days":0,"scheduled_days":0,"reps":3,"lapses":1,"learning_steps":0,"state":2,"last_review":null}'::jsonb,
    '2026-06-01T00:00:00Z'::timestamptz, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b2000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","front":"Refused front","back":"Refused back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{"version":1,"due":0,"stability":5,"difficulty":5,"elapsed_days":0,"scheduled_days":0,"reps":1,"lapses":0,"learning_steps":0,"state":2,"last_review":null}'::jsonb,
    '2026-06-01T00:00:00Z'::timestamptz, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b2000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","front":"Deleted front","back":"Deleted back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{"version":1,"due":0,"stability":2,"difficulty":5,"elapsed_days":0,"scheduled_days":0,"reps":1,"lapses":0,"learning_steps":0,"state":2,"last_review":null}'::jsonb,
    '2026-06-01T00:00:00Z'::timestamptz, '2026-01-15T00:00:00Z'::timestamptz,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b2000004-0000-4000-8000-000000000004',
    '11111111-1111-4111-8111-111111111111',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab","front":"Other front","back":"Other back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{}'::jsonb, '2026-06-01T00:00:00Z'::timestamptz, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b2000005-0000-4000-8000-000000000005',
    '11111111-1111-4111-8111-111111111111',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac","front":"Delete front","back":"Delete back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{}'::jsonb, '2026-06-01T00:00:00Z'::timestamptz, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'b2000006-0000-4000-8000-000000000006',
    '22222222-2222-4222-8222-222222222222',
    '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac","front":"Stranger front","back":"Stranger back","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{}'::jsonb, '2026-06-01T00:00:00Z'::timestamptz, null,
    '2026-01-01T00:00:00Z'::timestamptz, '2026-01-01T00:00:00Z'::timestamptz
  );

insert into public.review_logs (id, user_id, card_id, rating, duration_ms, review, created_at)
values
  (
    'c2000001-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'b2000001-0000-4000-8000-000000000001',
    3, 500,
    '{"state":1,"stability":1,"difficulty":1,"due":0,"scheduled_days":0,"elapsed_days":0,"last_elapsed_days":0,"learning_steps":0}'::jsonb,
    '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'c2000002-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'b2000001-0000-4000-8000-000000000001',
    3, 500,
    '{"state":1,"stability":1,"difficulty":1,"due":0,"scheduled_days":0,"elapsed_days":0,"last_elapsed_days":0,"learning_steps":0}'::jsonb,
    '2026-02-01T00:00:00Z'::timestamptz
  ),
  (
    'c2000003-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'b2000002-0000-4000-8000-000000000002',
    3, 500,
    '{"state":1,"stability":1,"difficulty":1,"due":0,"scheduled_days":0,"elapsed_days":0,"last_elapsed_days":0,"learning_steps":0}'::jsonb,
    '2026-01-01T00:00:00Z'::timestamptz
  ),
  (
    'c2000004-0000-4000-8000-000000000004',
    '11111111-1111-4111-8111-111111111111',
    'b2000002-0000-4000-8000-000000000002',
    3, 500,
    '{"state":1,"stability":1,"difficulty":1,"due":0,"scheduled_days":0,"elapsed_days":0,"last_elapsed_days":0,"learning_steps":0}'::jsonb,
    '2026-02-01T00:00:00Z'::timestamptz
  ),
  (
    'c2000005-0000-4000-8000-000000000005',
    '11111111-1111-4111-8111-111111111111',
    'b2000003-0000-4000-8000-000000000003',
    3, 500,
    '{"state":1,"stability":1,"difficulty":1,"due":0,"scheduled_days":0,"elapsed_days":0,"last_elapsed_days":0,"learning_steps":0}'::jsonb,
    '2026-02-01T00:00:00Z'::timestamptz
  );

-- ---------------------------------------------------------------------------
-- Privileges and function security
-- ---------------------------------------------------------------------------

select ok(
  not has_function_privilege(
    'anon',
    'public.save_note_atomic(uuid,uuid,text,jsonb,jsonb,timestamptz,integer)',
    'execute'
  )
  and has_function_privilege(
    'authenticated',
    'public.save_note_atomic(uuid,uuid,text,jsonb,jsonb,timestamptz,integer)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.save_note_atomic(uuid,uuid,text,jsonb,jsonb,timestamptz,integer)',
    'execute'
  ),
  'save_note_atomic is executable by authenticated and service_role, not anon'
);

select ok(
  not has_function_privilege(
    'anon', 'public.add_source_atomic(uuid,jsonb,jsonb)', 'execute'
  )
  and has_function_privilege(
    'authenticated', 'public.add_source_atomic(uuid,jsonb,jsonb)', 'execute'
  )
  and has_function_privilege(
    'service_role', 'public.add_source_atomic(uuid,jsonb,jsonb)', 'execute'
  ),
  'add_source_atomic is executable by authenticated and service_role, not anon'
);

select ok(
  not has_function_privilege(
    'anon', 'public.delete_course_atomic(uuid,uuid,boolean,timestamptz)', 'execute'
  )
  and has_function_privilege(
    'authenticated',
    'public.delete_course_atomic(uuid,uuid,boolean,timestamptz)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.delete_course_atomic(uuid,uuid,boolean,timestamptz)',
    'execute'
  ),
  'delete_course_atomic is executable by authenticated and service_role, not anon'
);

select ok(
  not has_function_privilege(
    'anon', 'public.override_answer_atomic(uuid,uuid,jsonb,jsonb)', 'execute'
  )
  and has_function_privilege(
    'authenticated', 'public.override_answer_atomic(uuid,uuid,jsonb,jsonb)', 'execute'
  )
  and has_function_privilege(
    'service_role', 'public.override_answer_atomic(uuid,uuid,jsonb,jsonb)', 'execute'
  ),
  'override_answer_atomic is executable by authenticated and service_role, not anon'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.undo_review_log_atomic(uuid,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)',
    'execute'
  )
  and has_function_privilege(
    'authenticated',
    'public.undo_review_log_atomic(uuid,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.undo_review_log_atomic(uuid,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)',
    'execute'
  ),
  'undo_review_log_atomic is executable by authenticated and service_role, not anon'
);

select ok(
  (
    select count(*)::int = 5
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'save_note_atomic', 'add_source_atomic', 'delete_course_atomic',
        'override_answer_atomic', 'undo_review_log_atomic'
      )
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%'
  ),
  'all five atomic functions are security definer with an empty search_path'
);

set local role anon;

select throws_ok(
  $$select public.save_note_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'b1000001-0000-4000-8000-000000000001'::uuid,
      'Anon', '[]'::jsonb,
      '{"id":"c1000099-0000-4000-8000-000000000099","title":"x","blocks":[]}'::jsonb,
      '2026-01-05T00:00:00Z'::timestamptz,
      20
    )$$,
  '42501',
  null,
  'anon cannot execute save_note_atomic'
);

reset role;

-- ---------------------------------------------------------------------------
-- save_note_atomic
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select ok(
  (
    select (r ->> 'id') = 'b1000001-0000-4000-8000-000000000001'
       and (r ->> 'user_id') = '11111111-1111-4111-8111-111111111111'
       and (r ->> 'title') = 'Updated title'
       and (r -> 'blocks' -> 0 ->> 'text') = 'Updated body'
    from (
      select public.save_note_atomic(
        '11111111-1111-4111-8111-111111111111'::uuid,
        'b1000001-0000-4000-8000-000000000001'::uuid,
        'Updated title',
        '[{"id":"b1","type":"paragraph","text":"Updated body"}]'::jsonb,
        '{"id":"c1000003-0000-4000-8000-000000000003","title":"Original","blocks":[{"id":"b1","type":"paragraph","text":"Original body"}],"created_at":"2026-01-04T00:00:00Z"}'::jsonb,
        '2026-01-05T00:00:00Z'::timestamptz,
        2
      ) as r
    ) s
  ),
  'save_note_atomic returns the updated note row JSONB'
);

select ok(
  (
    select title = 'Updated title'
       and blocks = '[{"id":"b1","type":"paragraph","text":"Updated body"}]'::jsonb
    from public.notes
    where id = 'b1000001-0000-4000-8000-000000000001'
  ),
  'save_note_atomic updates the note title and blocks'
);

select ok(
  (
    select count(*)::int
    from public.note_revisions
    where note_id = 'b1000001-0000-4000-8000-000000000001'
      and user_id = '11111111-1111-4111-8111-111111111111'
  ) = 2
  and not exists (
    select 1 from public.note_revisions
    where id = 'c1000001-0000-4000-8000-000000000001'
  )
  and exists (
    select 1 from public.note_revisions
    where id = 'c1000002-0000-4000-8000-000000000002'
  )
  and exists (
    select 1 from public.note_revisions
    where id = 'c1000003-0000-4000-8000-000000000003'
      and title = 'Original'
      and blocks = '[{"id":"b1","type":"paragraph","text":"Original body"}]'::jsonb
      and created_at = '2026-01-04T00:00:00Z'::timestamptz
  ),
  'save_note_atomic inserts the revision snapshot and prunes beyond the limit'
);

select ok(
  public.save_note_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'b1000099-0000-4000-8000-000000000099'::uuid,
    'Missing',
    '[]'::jsonb,
    '{"id":"c1000098-0000-4000-8000-000000000098","title":"x","blocks":[]}'::jsonb,
    '2026-01-05T00:00:00Z'::timestamptz,
    20
  ) is null
  and not exists (
    select 1 from public.note_revisions
    where id = 'c1000098-0000-4000-8000-000000000098'
  ),
  'save_note_atomic returns null for a missing note and inserts no revision'
);

select throws_ok(
  $$select public.save_note_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'b1000001-0000-4000-8000-000000000001'::uuid,
      'Bad limit', '[]'::jsonb,
      '{"id":"c1000097-0000-4000-8000-000000000097","title":"x","blocks":[]}'::jsonb,
      '2026-01-05T00:00:00Z'::timestamptz,
      0
    )$$,
  '22023',
  null,
  'save_note_atomic rejects a limit outside 1..100'
);

select throws_ok(
  $$select public.save_note_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'b1000001-0000-4000-8000-000000000001'::uuid,
      'Bad revision', '[]'::jsonb,
      '{"title":"x","blocks":[]}'::jsonb,
      '2026-01-05T00:00:00Z'::timestamptz,
      20
    )$$,
  '22023',
  null,
  'save_note_atomic requires a revision id'
);

select throws_ok(
  $$select public.save_note_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'b1000001-0000-4000-8000-000000000001'::uuid,
      'Forged', '[]'::jsonb,
      '{"id":"c1000096-0000-4000-8000-000000000096","title":"x","blocks":[]}'::jsonb,
      '2026-01-05T00:00:00Z'::timestamptz,
      20
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot pass another user id to save_note_atomic'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$select public.save_note_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'b1000001-0000-4000-8000-000000000001'::uuid,
      'Forged', '[]'::jsonb,
      '{"id":"c1000095-0000-4000-8000-000000000095","title":"x","blocks":[]}'::jsonb,
      '2026-01-05T00:00:00Z'::timestamptz,
      20
    )$$,
  '42501',
  'not authorized',
  'stranger cannot call save_note_atomic for the owner user id'
);

-- Verify owner rows as the owner/admin path because RLS hides them from the
-- stranger role.
reset role;

select ok(
  public.save_note_atomic(
    '22222222-2222-4222-8222-222222222222'::uuid,
    'b1000001-0000-4000-8000-000000000001'::uuid,
    'Stranger', '[]'::jsonb,
    '{"id":"c1000094-0000-4000-8000-000000000094","title":"x","blocks":[]}'::jsonb,
    '2026-01-05T00:00:00Z'::timestamptz,
    20
  ) is null
  and (
    select title = 'Updated title'
    from public.notes
    where id = 'b1000001-0000-4000-8000-000000000001'
  )
  and not exists (
    select 1 from public.note_revisions
    where id = 'c1000094-0000-4000-8000-000000000094'
  ),
  'stranger with their own user id cannot mutate the owner note'
);

-- Back to the owner for the remaining write tests.
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- add_source_atomic
-- ---------------------------------------------------------------------------

select ok(
  (
    select (r ->> 'duplicate') = 'false'
       and (r -> 'source' ->> 'id') = 'd1000002-0000-4000-8000-000000000002'
       and (r -> 'source' ->> 'user_id') = '11111111-1111-4111-8111-111111111111'
       and jsonb_array_length(r -> 'chunks') = 2
       and (r -> 'chunks' -> 0 ->> 'chunk_index') = '0'
       and (r -> 'chunks' -> 1 ->> 'chunk_index') = '1'
       and (r -> 'chunks' -> 0 ->> 'user_id') = '11111111-1111-4111-8111-111111111111'
       and (r -> 'chunks' -> 0 ->> 'source_id') = 'd1000002-0000-4000-8000-000000000002'
       and (r -> 'chunks' -> 1 ->> 'user_id') = '11111111-1111-4111-8111-111111111111'
       and (r -> 'chunks' -> 1 ->> 'source_id') = 'd1000002-0000-4000-8000-000000000002'
    from (
      select public.add_source_atomic(
        '11111111-1111-4111-8111-111111111111'::uuid,
        jsonb_build_object(
          'id', 'd1000002-0000-4000-8000-000000000002',
          'user_id', '22222222-2222-4222-8222-222222222222',
          'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          'kind', 'text',
          'title', 'New source',
          'metadata', jsonb_build_object('contentHash', 'hash-new', 'pageCount', 1),
          'created_at', '2026-01-06T00:00:00Z',
          'updated_at', '2026-01-06T00:00:00Z'
        ),
        jsonb_build_array(
          jsonb_build_object(
            'id', 'e1000003-0000-4000-8000-000000000003',
            'user_id', '22222222-2222-4222-8222-222222222222',
            'source_id', 'd1000001-0000-4000-8000-000000000001',
            'content', 'New chunk one', 'chunk_index', 1, 'token_count', 3,
            'metadata', jsonb_build_object('page', 1),
            'created_at', '2026-01-06T00:00:00Z',
            'updated_at', '2026-01-06T00:00:00Z'
          ),
          jsonb_build_object(
            'id', 'e1000004-0000-4000-8000-000000000004',
            'user_id', '22222222-2222-4222-8222-222222222222',
            'source_id', 'd1000001-0000-4000-8000-000000000001',
            'content', 'New chunk zero', 'chunk_index', 0, 'token_count', 3,
            'metadata', jsonb_build_object('page', 1),
            'created_at', '2026-01-06T00:00:00Z',
            'updated_at', '2026-01-06T00:00:00Z'
          )
        )
      ) as r
    ) s
  ),
  'add_source_atomic returns duplicate=false, the source and ordered chunks with forced ownership'
);

select ok(
  (
    select count(*)::int = 2
      and min(chunk_index) = 0
      and max(chunk_index) = 1
      and bool_and(user_id = '11111111-1111-4111-8111-111111111111')
      and bool_and(source_id = 'd1000002-0000-4000-8000-000000000002')
    from public.chunks
    where source_id = 'd1000002-0000-4000-8000-000000000002'
  ),
  'add_source_atomic stores chunks with forced owner/source ids'
);

select ok(
  (
    select count(*)::int = 1
    from public.sources
    where id = 'd1000002-0000-4000-8000-000000000002'
      and user_id = '11111111-1111-4111-8111-111111111111'
  )
  and (
    select count(*)::int = 2
    from public.chunks
    where source_id = 'd1000002-0000-4000-8000-000000000002'
      and user_id = '11111111-1111-4111-8111-111111111111'
  ),
  'add_source_atomic persists the source and both chunks'
);

select ok(
  (
    select (r ->> 'duplicate') = 'true'
       and (r -> 'source' ->> 'id') = 'd1000001-0000-4000-8000-000000000001'
       and jsonb_array_length(r -> 'chunks') = 2
       and (r -> 'chunks' -> 0 ->> 'id') = 'e1000001-0000-4000-8000-000000000001'
       and (r -> 'chunks' -> 1 ->> 'id') = 'e1000002-0000-4000-8000-000000000002'
    from (
      select public.add_source_atomic(
        '11111111-1111-4111-8111-111111111111'::uuid,
        jsonb_build_object(
          'id', 'd1000003-0000-4000-8000-000000000003',
          'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          'kind', 'text',
          'title', 'Duplicate source',
          'metadata', jsonb_build_object('contentHash', 'hash-dup'),
          'created_at', '2026-01-07T00:00:00Z',
          'updated_at', '2026-01-07T00:00:00Z'
        ),
        jsonb_build_array(
          jsonb_build_object(
            'id', 'e1000099-0000-4000-8000-000000000099',
            'content', 'Should not be inserted',
            'chunk_index', 0
          )
        )
      ) as r
    ) s
  ),
  'add_source_atomic returns the existing source and live chunks on duplicate contentHash'
);

select ok(
  not exists (
    select 1 from public.sources
    where id = 'd1000003-0000-4000-8000-000000000003'
  )
  and (
    select count(*)::int = 1
    from public.sources
    where user_id = '11111111-1111-4111-8111-111111111111'
      and deleted_at is null
      and metadata ->> 'contentHash' = 'hash-dup'
  )
  and not exists (
    select 1 from public.chunks
    where source_id = 'd1000003-0000-4000-8000-000000000003'
  ),
  'add_source_atomic does not insert a duplicate source or its chunks'
);

select throws_ok(
  $$select public.add_source_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      jsonb_build_object(
        'id', 'd1000004-0000-4000-8000-000000000004',
        'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'kind', 'text',
        'title', 'Bad chunk source',
        'metadata', jsonb_build_object('contentHash', 'hash-bad-missing')
      ),
      jsonb_build_array(
        jsonb_build_object(
          'id', 'e1000005-0000-4000-8000-000000000005',
          'chunk_index', 0
        )
      )
    )$$,
  '22023',
  null,
  'add_source_atomic rejects a chunk with missing content'
);

select ok(
  not exists (
    select 1 from public.sources
    where id = 'd1000004-0000-4000-8000-000000000004'
  ),
  'add_source_atomic leaves no source row when chunk validation fails'
);

select throws_ok(
  $$select public.add_source_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      jsonb_build_object(
        'id', 'd1000105-0000-4000-8000-000000000005',
        'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'kind', 'text',
        'title', 'Duplicate chunk id source',
        'metadata', jsonb_build_object('contentHash', 'hash-bad-duplicate-chunk')
      ),
      jsonb_build_array(
        jsonb_build_object(
          'id', 'e1000001-0000-4000-8000-000000000001',
          'content', 'Collides with existing chunk id',
          'chunk_index', 0
        )
      )
    )$$,
  '23505',
  null,
  'add_source_atomic rolls back when a chunk insert fails'
);

select ok(
  not exists (
    select 1 from public.sources
    where id = 'd1000105-0000-4000-8000-000000000005'
  ),
  'add_source_atomic does not leave the source row after a chunk insert failure'
);

select throws_ok(
  $$select public.add_source_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      jsonb_build_object(
        'id', 'd1000106-0000-4000-8000-000000000006',
        'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'kind', 'video',
        'title', 'Bad kind source',
        'metadata', jsonb_build_object('contentHash', 'hash-bad-kind')
      ),
      '[]'::jsonb
    )$$,
  '22023',
  null,
  'add_source_atomic rejects an unsupported source kind'
);

select throws_ok(
  $$select public.add_source_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      jsonb_build_object(
        'id', 'd1000099-0000-4000-8000-000000000099',
        'course_id', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'kind', 'text',
        'title', 'Forged source',
        'metadata', jsonb_build_object('contentHash', 'hash-forged')
      ),
      '[]'::jsonb
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot pass another user id to add_source_atomic'
);

-- ---------------------------------------------------------------------------
-- delete_course_atomic
-- ---------------------------------------------------------------------------

select throws_ok(
  $$select public.delete_course_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac'::uuid,
      false,
      '2026-03-01T12:00:00Z'::timestamptz
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot pass another user id to delete_course_atomic'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$select public.delete_course_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac'::uuid,
      false,
      '2026-03-01T12:00:00Z'::timestamptz
    )$$,
  '42501',
  'not authorized',
  'stranger cannot call delete_course_atomic for the owner user id'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  public.delete_course_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac'::uuid,
    false,
    '2026-03-01T12:00:00Z'::timestamptz
  ),
  '{"contextsDeleted":1,"notes":1,"sources":1,"papers":1,"questions":1,"cards":1}'::jsonb,
  'delete_course_atomic returns exact per-table soft-delete counts for the caller'
);

-- Inspect owner and stranger rows as admin: authenticated RLS hides rows owned
-- by the other user.
reset role;

select ok(
  (
    select deleted_at = '2026-03-01T12:00:00Z'::timestamptz
    from public.notes
    where id = 'b1000002-0000-4000-8000-000000000002'
  )
  and (
    select deleted_at = '2025-12-01T00:00:00Z'::timestamptz
    from public.notes
    where id = 'b1000005-0000-4000-8000-000000000005'
  )
  and (
    select deleted_at is null
    from public.notes
    where id = 'b1000004-0000-4000-8000-000000000004'
  ),
  'delete_course_atomic soft-deletes the owner note, leaves pre-deleted and stranger notes'
);

select ok(
  (
    select deleted_at = '2026-03-01T12:00:00Z'::timestamptz
    from public.sources
    where id = 'd1000005-0000-4000-8000-000000000005'
  )
  and (
    select deleted_at is null
    from public.sources
    where id = 'd1000006-0000-4000-8000-000000000006'
  ),
  'delete_course_atomic soft-deletes only the owner source'
);

select ok(
  (
    select deleted_at = '2026-03-01T12:00:00Z'::timestamptz
    from public.papers
    where id = 'f1000003-0000-4000-8000-000000000003'
  )
  and (
    select deleted_at is null
    from public.papers
    where id = 'f1000004-0000-4000-8000-000000000004'
  ),
  'delete_course_atomic soft-deletes only the owner paper'
);

select ok(
  (
    select deleted_at = '2026-03-01T12:00:00Z'::timestamptz
    from public.questions
    where id = 'a1000003-0000-4000-8000-000000000003'
  )
  and (
    select deleted_at is null
    from public.questions
    where id = 'a1000005-0000-4000-8000-000000000005'
  ),
  'delete_course_atomic soft-deletes only the owner paper''s question'
);

select ok(
  (
    select deleted_at = '2026-03-01T12:00:00Z'::timestamptz
    from public.cards
    where id = 'b2000005-0000-4000-8000-000000000005'
  )
  and (
    select deleted_at is null
    from public.cards
    where id = 'b2000006-0000-4000-8000-000000000006'
  ),
  'delete_course_atomic soft-deletes only the owner course card'
);

select ok(
  (
    select deleted_at is null
    from public.notes
    where id = 'b1000003-0000-4000-8000-000000000003'
  )
  and (
    select deleted_at is null
    from public.papers
    where id = 'f1000002-0000-4000-8000-000000000002'
  )
  and (
    select deleted_at is null
    from public.cards
    where id = 'b2000004-0000-4000-8000-000000000004'
  )
  and (
    select deleted_at is null
    from public.questions
    where id = 'a1000002-0000-4000-8000-000000000002'
  ),
  'delete_course_atomic preserves the owner''s rows in other courses'
);

select ok(
  not exists (
    select 1 from public.user_course_context
    where id = 'd2000003-0000-4000-8000-000000000003'
  )
  and exists (
    select 1 from public.user_course_context
    where id = 'd2000004-0000-4000-8000-000000000004'
  ),
  'delete_course_atomic deletes only the owner course context'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  public.delete_course_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'::uuid,
    true,
    '2026-03-02T12:00:00Z'::timestamptz
  ),
  '{"contextsDeleted":1,"notes":0,"sources":0,"papers":0,"questions":0,"cards":0}'::jsonb,
  'delete_course_atomic keep_library deletes the context with zero soft-deletes'
);

select ok(
  not exists (
    select 1 from public.user_course_context
    where id = 'd2000002-0000-4000-8000-000000000002'
  )
  and (
    select deleted_at is null
    from public.notes
    where id = 'b1000003-0000-4000-8000-000000000003'
  )
  and (
    select deleted_at is null
    from public.papers
    where id = 'f1000002-0000-4000-8000-000000000002'
  )
  and (
    select deleted_at is null
    from public.cards
    where id = 'b2000004-0000-4000-8000-000000000004'
  )
  and (
    select deleted_at is null
    from public.questions
    where id = 'a1000002-0000-4000-8000-000000000002'
  ),
  'delete_course_atomic keep_library leaves the course library rows live'
);

-- ---------------------------------------------------------------------------
-- override_answer_atomic
-- ---------------------------------------------------------------------------

select lives_ok(
  $$select public.override_answer_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'a2000001-0000-4000-8000-000000000001'::uuid,
      '{
        "marks_awarded": 4,
        "ai_mark": 4,
        "error_kinds": ["term-misuse"],
        "criteria_scores": {"criterionMarks":[{"criterionId":"c1","awarded":4}],"courseId":"atomic-course","markedBy":"ai"},
        "updated_at": "2026-02-10T00:00:00Z"
      }'::jsonb,
      '[
        {"id":"e2000001-0000-4000-8000-000000000001","user_id":"22222222-2222-4222-8222-222222222222","answer_id":"a2000099-0000-4000-8000-000000000099","error_kind":"term-misuse","note":"add","created_at":"2026-02-10T00:00:00Z","updated_at":"2026-02-10T00:00:00Z"},
        {"id":"e2000002-0000-4000-8000-000000000002","error_kind":"no-evidence","note":"remove","created_at":"2026-02-10T00:00:00Z","updated_at":"2026-02-10T00:00:00Z"}
      ]'::jsonb
    )$$,
  'override_answer_atomic updates the answer and inserts override rows'
);

select ok(
  (
    select marks_awarded = 4
       and ai_mark = 4
       and error_kinds = array['term-misuse']::text[]
       and criteria_scores ->> 'courseId' = 'atomic-course'
       and criteria_scores -> 'criterionMarks' -> 0 ->> 'awarded' = '4'
    from public.answers
    where id = 'a2000001-0000-4000-8000-000000000001'
  ),
  'override_answer_atomic applies marks, error kinds and criteria_scores to the answer'
);

select ok(
  (
    select count(*)::int = 2
    from public.error_overrides
    where answer_id = 'a2000001-0000-4000-8000-000000000001'
      and user_id = '11111111-1111-4111-8111-111111111111'
  )
  and exists (
    select 1 from public.error_overrides
    where id = 'e2000001-0000-4000-8000-000000000001'
      and answer_id = 'a2000001-0000-4000-8000-000000000001'
      and user_id = '11111111-1111-4111-8111-111111111111'
      and error_kind = 'term-misuse'
      and note = 'add'
  )
  and exists (
    select 1 from public.error_overrides
    where id = 'e2000002-0000-4000-8000-000000000002'
      and answer_id = 'a2000001-0000-4000-8000-000000000001'
      and user_id = '11111111-1111-4111-8111-111111111111'
      and error_kind = 'no-evidence'
      and note = 'remove'
  )
  and not exists (
    select 1 from public.error_overrides
    where user_id = '22222222-2222-4222-8222-222222222222'
      or answer_id = 'a2000099-0000-4000-8000-000000000099'
  ),
  'override_answer_atomic forces user_id and answer_id on error_overrides rows'
);

select throws_ok(
  $$select public.override_answer_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'a2000001-0000-4000-8000-000000000001'::uuid,
      '{"marks_awarded": 5, "error_kinds": ["structure"]}'::jsonb,
      '{"id":"e2000003-0000-4000-8000-000000000003","error_kind":"bogus","note":"add"}'::jsonb
    )$$,
  '22023',
  null,
  'override_answer_atomic rejects an invalid override error kind'
);

select ok(
  (
    select marks_awarded = 4
       and error_kinds = array['term-misuse']::text[]
    from public.answers
    where id = 'a2000001-0000-4000-8000-000000000001'
  )
  and (
    select count(*)::int = 2
    from public.error_overrides
    where answer_id = 'a2000001-0000-4000-8000-000000000001'
  ),
  'a bad override rolls back the answer update and inserts no override row'
);

select lives_ok(
  $$select public.override_answer_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'a2000099-0000-4000-8000-000000000099'::uuid,
      '{"marks_awarded": 1}'::jsonb,
      '{"id":"e2000099-0000-4000-8000-000000000099","error_kind":"structure","note":"add"}'::jsonb
    )$$,
  'override_answer_atomic is a no-op for a missing answer'
);

select ok(
  not exists (
    select 1 from public.error_overrides
    where id = 'e2000099-0000-4000-8000-000000000099'
  ),
  'override_answer_atomic inserts no override for a missing answer'
);

select throws_ok(
  $$select public.override_answer_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'a2000001-0000-4000-8000-000000000001'::uuid,
      '{"marks_awarded": 1}'::jsonb,
      '[]'::jsonb
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot pass another user id to override_answer_atomic'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$select public.override_answer_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'a2000001-0000-4000-8000-000000000001'::uuid,
      '{"marks_awarded": 1}'::jsonb,
      '[]'::jsonb
    )$$,
  '42501',
  'not authorized',
  'stranger cannot call override_answer_atomic for the owner user id'
);

select lives_ok(
  $$select public.override_answer_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'a2000001-0000-4000-8000-000000000001'::uuid,
      '{"marks_awarded": 1}'::jsonb,
      '{"id":"e2000009-0000-4000-8000-000000000009","error_kind":"structure","note":"add"}'::jsonb
    )$$,
  'stranger with their own user id cannot mutate the owner answer'
);

reset role;

select ok(
  (
    select marks_awarded = 4
    from public.answers
    where id = 'a2000001-0000-4000-8000-000000000001'
  )
  and (
    select count(*)::int = 2
    from public.error_overrides
    where answer_id = 'a2000001-0000-4000-8000-000000000001'
  )
  and not exists (
    select 1 from public.error_overrides
    where id = 'e2000009-0000-4000-8000-000000000009'
  ),
  'the owner answer and overrides stay intact after the stranger call'
);

-- ---------------------------------------------------------------------------
-- undo_review_log_atomic
-- ---------------------------------------------------------------------------

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  public.undo_review_log_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'b2000001-0000-4000-8000-000000000001'::uuid,
    'c2000099-0000-4000-8000-000000000099'::uuid,
    null, null, null,
    '2026-05-01T00:00:00Z'::timestamptz
  ) ->> 'status',
  'missing',
  'undo_review_log_atomic reports status=missing for an unknown log'
);

select is(
  public.undo_review_log_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'b2000002-0000-4000-8000-000000000002'::uuid,
    'c2000003-0000-4000-8000-000000000003'::uuid,
    null, null, null,
    '2026-05-01T00:00:00Z'::timestamptz
  ) ->> 'status',
  'refused',
  'undo_review_log_atomic refuses an older review log'
);

select ok(
  (
    select count(*)::int = 2
    from public.review_logs
    where card_id = 'b2000002-0000-4000-8000-000000000002'
  )
  and (
    select deleted_at is null
    from public.cards
    where id = 'b2000002-0000-4000-8000-000000000002'
  ),
  'refused undo leaves the logs and card untouched'
);

select is(
  public.undo_review_log_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'b2000003-0000-4000-8000-000000000003'::uuid,
    'c2000005-0000-4000-8000-000000000005'::uuid,
    '{"front":"Should not apply","back":"Should not apply","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{"stability":99}'::jsonb,
    '2026-04-01T00:00:00Z'::timestamptz,
    '2026-05-01T00:00:00Z'::timestamptz
  ) ->> 'status',
  'log-only',
  'undo_review_log_atomic reports status=log-only for a soft-deleted card'
);

select ok(
  not exists (
    select 1 from public.review_logs
    where id = 'c2000005-0000-4000-8000-000000000005'
  )
  and (
    select deleted_at = '2026-01-15T00:00:00Z'::timestamptz
       and content ->> 'front' = 'Deleted front'
       and fsrs ->> 'stability' = '2'
    from public.cards
    where id = 'b2000003-0000-4000-8000-000000000003'
  ),
  'log-only undo deletes the log but does not restore the soft-deleted card'
);

select ok(
  (
    select (r ->> 'status') = 'restored'
       and (r -> 'card' ->> 'id') = 'b2000001-0000-4000-8000-000000000001'
       and (r -> 'card' -> 'content' ->> 'front') = 'Prior front'
       and (r -> 'card' -> 'fsrs' ->> 'stability') = '1'
    from (
      select public.undo_review_log_atomic(
        '11111111-1111-4111-8111-111111111111'::uuid,
        'b2000001-0000-4000-8000-000000000001'::uuid,
        'c2000002-0000-4000-8000-000000000002'::uuid,
        '{"courseId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","front":"Prior front","back":"Prior back","sourceChunkIds":[],"suspendedAt":123}'::jsonb,
        '{"version":1,"due":0,"stability":1,"difficulty":2,"elapsed_days":0,"scheduled_days":0,"reps":0,"lapses":0,"learning_steps":0,"state":0,"last_review":null}'::jsonb,
        '2026-04-01T00:00:00Z'::timestamptz,
        '2026-05-01T00:00:00Z'::timestamptz
      ) as r
    ) s
  ),
  'undo_review_log_atomic restores the card and returns its JSONB'
);

select ok(
  (
    select content ->> 'front' = 'Prior front'
       and content ->> 'back' = 'Prior back'
       and (content ->> 'suspendedAt')::int = 123
       and fsrs ->> 'stability' = '1'
       and due = '2026-04-01T00:00:00Z'::timestamptz
    from public.cards
    where id = 'b2000001-0000-4000-8000-000000000001'
  ),
  'undo_review_log_atomic restores card content, fsrs and due'
);

select ok(
  not exists (
    select 1 from public.review_logs
    where id = 'c2000002-0000-4000-8000-000000000002'
  )
  and exists (
    select 1 from public.review_logs
    where id = 'c2000001-0000-4000-8000-000000000001'
  ),
  'restored undo deletes only the latest log and keeps the previous log'
);

select throws_ok(
  $$select public.undo_review_log_atomic(
      '22222222-2222-4222-8222-222222222222'::uuid,
      'b2000001-0000-4000-8000-000000000001'::uuid,
      'c2000001-0000-4000-8000-000000000001'::uuid,
      null, null, null,
      '2026-05-01T00:00:00Z'::timestamptz
    )$$,
  '42501',
  'not authorized',
  'authenticated owner cannot pass another user id to undo_review_log_atomic'
);

reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$select public.undo_review_log_atomic(
      '11111111-1111-4111-8111-111111111111'::uuid,
      'b2000001-0000-4000-8000-000000000001'::uuid,
      'c2000001-0000-4000-8000-000000000001'::uuid,
      null, null, null,
      '2026-05-01T00:00:00Z'::timestamptz
    )$$,
  '42501',
  'not authorized',
  'stranger cannot call undo_review_log_atomic for the owner user id'
);

select is(
  public.undo_review_log_atomic(
    '22222222-2222-4222-8222-222222222222'::uuid,
    'b2000001-0000-4000-8000-000000000001'::uuid,
    'c2000001-0000-4000-8000-000000000001'::uuid,
    '{"front":"Stolen","back":"Stolen","sourceChunkIds":[],"suspendedAt":null}'::jsonb,
    '{"stability":99}'::jsonb,
    '2026-04-01T00:00:00Z'::timestamptz,
    '2026-05-01T00:00:00Z'::timestamptz
  ) ->> 'status',
  'missing',
  'stranger with their own user id cannot see the owner review log'
);

reset role;

select ok(
  exists (
    select 1 from public.review_logs
    where id = 'c2000001-0000-4000-8000-000000000001'
  ),
  'the owner older log remains intact after the stranger call'
);

-- ---------------------------------------------------------------------------
-- service_role can act for any user
-- ---------------------------------------------------------------------------

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

select is(
  public.save_note_atomic(
    '11111111-1111-4111-8111-111111111111'::uuid,
    'b1000099-0000-4000-8000-000000000099'::uuid,
    'Service role',
    '[]'::jsonb,
    '{"id":"c1000093-0000-4000-8000-000000000093","title":"x","blocks":[]}'::jsonb,
    '2026-01-05T00:00:00Z'::timestamptz,
    20
  ),
  null::jsonb,
  'service_role can call save_note_atomic for any user'
);

reset role;

select * from finish();
rollback;
