-- Manan v2 atomic writes (SPEC §15): replace sequential multi-request
-- repository writes with single-statement security definer RPCs.
--
-- Security model:
--   * All functions are language plpgsql, security definer, set search_path = ''
--     and fully qualify public.* tables.
--   * Every function accepts the caller's user id only when
--     (select auth.uid()) = p_user_id OR (select auth.role()) = 'service_role';
--     a mismatch raises 42501.
--   * Execute is revoked from public and anon, and granted to authenticated
--     and service_role. Browser callers pass their own user_id; server callers
--     using the service role may act for any user.
--   * Each function locks the affected aggregate with an advisory transaction
--     lock so concurrent duplicate checks / revision pruning / undo checks are
--     serialised for the same note, source content hash, course or card.
--   * Only user-scoped rows owned by p_user_id are ever read or written; no
--     raw PII or payload text is logged or returned in errors.

-- ---------------------------------------------------------------------------
-- save_note_atomic: update note + snapshot prior revision + prune revisions
-- ---------------------------------------------------------------------------

create or replace function public.save_note_atomic(
  p_user_id uuid,
  p_note_id uuid,
  p_title text,
  p_blocks jsonb,
  p_revision jsonb,
  p_now timestamptz,
  p_limit integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note jsonb;
  v_revision_id uuid;
  v_revision_title text;
  v_revision_blocks jsonb;
  v_revision_created_at timestamptz;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_note_id is null then
    raise exception 'user_id and note_id are required' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'limit must be between 1 and 100' using errcode = '22023';
  end if;
  if p_now is null then
    raise exception 'now is required' using errcode = '22023';
  end if;
  if p_title is null then
    raise exception 'title is required' using errcode = '22023';
  end if;
  if p_blocks is not null
     and pg_catalog.jsonb_typeof(p_blocks) <> 'array' then
    raise exception 'blocks must be a JSON array' using errcode = '22023';
  end if;
  if p_revision is null
     or pg_catalog.jsonb_typeof(p_revision) <> 'object' then
    raise exception 'revision must be a JSON object' using errcode = '22023';
  end if;
  if nullif(p_revision ->> 'id', '') is null then
    raise exception 'revision id is required' using errcode = '22023';
  end if;
  if not (p_revision ? 'title')
     or pg_catalog.jsonb_typeof(p_revision -> 'title') <> 'string' then
    raise exception 'revision title is required' using errcode = '22023';
  end if;
  if not (p_revision ? 'blocks')
     or pg_catalog.jsonb_typeof(p_revision -> 'blocks') <> 'array' then
    raise exception 'revision blocks are required' using errcode = '22023';
  end if;

  v_revision_id := (p_revision ->> 'id')::uuid;
  v_revision_title := p_revision ->> 'title';
  v_revision_blocks := p_revision -> 'blocks';
  v_revision_created_at := coalesce(
    nullif(p_revision ->> 'created_at', '')::timestamptz,
    p_now
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_user_id::text || ':' || p_note_id::text)
  );

  -- Missing, foreign or soft-deleted notes are a null result, matching the
  -- hosted repository's `saveNote` contract (returns null rather than throwing).
  update public.notes n
     set title = p_title,
         blocks = coalesce(p_blocks, '[]'::jsonb),
         updated_at = p_now
   where n.id = p_note_id
     and n.user_id = p_user_id
     and n.deleted_at is null
   returning pg_catalog.to_jsonb(n) into v_note;

  if v_note is null then
    return null::jsonb;
  end if;

  insert into public.note_revisions (
    id, note_id, user_id, title, blocks, created_at
  ) values (
    v_revision_id,
    p_note_id,
    p_user_id,
    v_revision_title,
    v_revision_blocks,
    v_revision_created_at
  );

  -- Keep the p_limit newest revisions ordered by created_at desc, id desc.
  delete from public.note_revisions nr
   where nr.user_id = p_user_id
     and nr.note_id = p_note_id
     and nr.id in (
       select keep.id
         from public.note_revisions keep
        where keep.user_id = p_user_id
          and keep.note_id = p_note_id
        order by keep.created_at desc, keep.id desc
        offset p_limit
     );

  return v_note;
end;
$$;

revoke all on function public.save_note_atomic(
  uuid, uuid, text, jsonb, jsonb, timestamptz, integer
) from public, anon;
grant execute on function public.save_note_atomic(
  uuid, uuid, text, jsonb, jsonb, timestamptz, integer
) to authenticated, service_role;

comment on function public.save_note_atomic(
  uuid, uuid, text, jsonb, jsonb, timestamptz, integer
) is
  'Authenticated owner or service_role: atomically update a note, insert the prior-content revision snapshot and prune to p_limit newest revisions. Returns the updated note row or null when missing/deleted.';

-- ---------------------------------------------------------------------------
-- add_source_atomic: duplicate check + source insert + bulk chunk insert
-- ---------------------------------------------------------------------------

create or replace function public.add_source_atomic(
  p_user_id uuid,
  p_source jsonb,
  p_chunks jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source_id uuid;
  v_course_id uuid;
  v_kind text;
  v_title text;
  v_metadata jsonb;
  v_content_hash text;
  v_existing public.sources%rowtype;
  v_chunks_json jsonb;
  v_source_row public.sources%rowtype;
  v_chunk jsonb;
  v_chunk_id uuid;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'user_id is required' using errcode = '22023';
  end if;
  if p_source is null
     or pg_catalog.jsonb_typeof(p_source) <> 'object' then
    raise exception 'source must be a JSON object' using errcode = '22023';
  end if;
  if nullif(p_source ->> 'id', '') is null then
    raise exception 'source id is required' using errcode = '22023';
  end if;
  if nullif(p_source ->> 'course_id', '') is null then
    raise exception 'source course_id is required' using errcode = '22023';
  end if;
  v_source_id := (p_source ->> 'id')::uuid;
  v_course_id := (p_source ->> 'course_id')::uuid;

  v_kind := p_source ->> 'kind';
  if v_kind is null or v_kind not in ('pdf', 'url', 'text', 'image') then
    raise exception 'invalid source kind' using errcode = '22023';
  end if;
  if not (p_source ? 'title')
     or pg_catalog.jsonb_typeof(p_source -> 'title') <> 'string' then
    raise exception 'source title is required' using errcode = '22023';
  end if;
  v_title := p_source ->> 'title';

  v_metadata := coalesce(p_source -> 'metadata', '{}'::jsonb);
  if pg_catalog.jsonb_typeof(v_metadata) <> 'object' then
    raise exception 'source metadata must be a JSON object' using errcode = '22023';
  end if;

  if p_chunks is not null
     and pg_catalog.jsonb_typeof(p_chunks) <> 'array' then
    raise exception 'chunks must be a JSON array' using errcode = '22023';
  end if;

  v_content_hash := v_metadata ->> 'contentHash';

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(
      p_user_id::text || ':' || coalesce(v_content_hash, v_source_id::text)
    )
  );

  -- Duplicate by content hash among the caller's live sources; the earliest
  -- source wins and its live chunks are returned in chunk_index order.
  if v_content_hash is not null then
    select s.*
      into v_existing
      from public.sources s
     where s.user_id = p_user_id
       and s.deleted_at is null
       and s.metadata ->> 'contentHash' = v_content_hash
     order by s.created_at asc
     limit 1;

    if found then
      select coalesce(
        pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) order by c.chunk_index),
        '[]'::jsonb
      )
        into v_chunks_json
        from public.chunks c
       where c.source_id = v_existing.id
         and c.user_id = p_user_id;

      return pg_catalog.jsonb_build_object(
        'duplicate', true,
        'source', pg_catalog.to_jsonb(v_existing),
        'chunks', v_chunks_json
      );
    end if;
  end if;

  -- Validate every chunk before writing so bad payloads fail deterministically
  -- and never leave a source row behind.
  if p_chunks is not null then
    for v_chunk in
      select value from pg_catalog.jsonb_array_elements(p_chunks)
    loop
      if v_chunk is null
         or pg_catalog.jsonb_typeof(v_chunk) <> 'object' then
        raise exception 'chunk must be a JSON object' using errcode = '22023';
      end if;
      if nullif(v_chunk ->> 'id', '') is null then
        raise exception 'chunk id is required' using errcode = '22023';
      end if;
      v_chunk_id := (v_chunk ->> 'id')::uuid;
      if pg_catalog.jsonb_typeof(v_chunk -> 'content')
         is distinct from 'string' then
        raise exception 'chunk content is required' using errcode = '22023';
      end if;
      if pg_catalog.jsonb_typeof(v_chunk -> 'chunk_index')
         is distinct from 'number' then
        raise exception 'chunk_index is required' using errcode = '22023';
      end if;
      if (v_chunk ->> 'chunk_index') !~ '^[0-9]+$' then
        raise exception 'chunk_index must be a non-negative integer'
          using errcode = '22023';
      end if;
      if v_chunk ? 'token_count'
         and pg_catalog.jsonb_typeof(v_chunk -> 'token_count')
           not in ('number', 'null') then
        raise exception 'token_count must be a number' using errcode = '22023';
      end if;
      if v_chunk ? 'metadata'
         and pg_catalog.jsonb_typeof(v_chunk -> 'metadata')
           not in ('object', 'null') then
        raise exception 'chunk metadata must be a JSON object'
          using errcode = '22023';
      end if;
    end loop;
  end if;

  insert into public.sources (
    id, user_id, course_id, topic_id, kind, title, url, storage_path,
    metadata, created_at, updated_at, deleted_at
  ) values (
    v_source_id,
    p_user_id,
    v_course_id,
    nullif(p_source ->> 'topic_id', '')::uuid,
    v_kind,
    v_title,
    p_source ->> 'url',
    p_source ->> 'storage_path',
    v_metadata,
    coalesce(nullif(p_source ->> 'created_at', '')::timestamptz, now()),
    coalesce(nullif(p_source ->> 'updated_at', '')::timestamptz, now()),
    nullif(p_source ->> 'deleted_at', '')::timestamptz
  )
  returning * into v_source_row;

  insert into public.chunks (
    id, user_id, source_id, content, chunk_index, token_count, metadata,
    created_at, updated_at
  )
  select
    (c ->> 'id')::uuid,
    p_user_id,
    v_source_id,
    c ->> 'content',
    (c ->> 'chunk_index')::integer,
    case
      when c ->> 'token_count' is null then null
      else (c ->> 'token_count')::integer
    end,
    case
      when c -> 'metadata' is null
        or pg_catalog.jsonb_typeof(c -> 'metadata') = 'null'
        then '{}'::jsonb
      else c -> 'metadata'
    end,
    coalesce(nullif(c ->> 'created_at', '')::timestamptz, now()),
    coalesce(nullif(c ->> 'updated_at', '')::timestamptz, now())
  from pg_catalog.jsonb_array_elements(coalesce(p_chunks, '[]'::jsonb)) as elem(c);

  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) order by c.chunk_index),
    '[]'::jsonb
  )
    into v_chunks_json
    from public.chunks c
   where c.source_id = v_source_id
     and c.user_id = p_user_id;

  return pg_catalog.jsonb_build_object(
    'duplicate', false,
    'source', pg_catalog.to_jsonb(v_source_row),
    'chunks', v_chunks_json
  );
end;
$$;

revoke all on function public.add_source_atomic(uuid, jsonb, jsonb)
  from public, anon;
grant execute on function public.add_source_atomic(uuid, jsonb, jsonb)
  to authenticated, service_role;

comment on function public.add_source_atomic(uuid, jsonb, jsonb) is
  'Authenticated owner or service_role: atomically deduplicate by contentHash, insert a source and bulk-insert its chunks; a bad chunk rolls the whole call back.';

-- ---------------------------------------------------------------------------
-- delete_course_atomic: remove course context + soft-delete course library
-- ---------------------------------------------------------------------------

create or replace function public.delete_course_atomic(
  p_user_id uuid,
  p_course_id uuid,
  p_keep_library boolean,
  p_now timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep_library boolean;
  v_contexts integer := 0;
  v_notes integer := 0;
  v_sources integer := 0;
  v_papers integer := 0;
  v_questions integer := 0;
  v_cards integer := 0;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_course_id is null then
    raise exception 'user_id and course_id are required' using errcode = '22023';
  end if;
  if p_now is null then
    raise exception 'now is required' using errcode = '22023';
  end if;
  v_keep_library := coalesce(p_keep_library, false);

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(
      p_user_id::text || ':course:' || p_course_id::text
    )
  );

  delete from public.user_course_context ucc
   where ucc.user_id = p_user_id
     and ucc.course_id = p_course_id;
  get diagnostics v_contexts = row_count;

  if not v_keep_library then
    update public.notes n
       set deleted_at = p_now, updated_at = p_now
     where n.user_id = p_user_id
       and n.course_id = p_course_id
       and n.deleted_at is null;
    get diagnostics v_notes = row_count;

    update public.sources s
       set deleted_at = p_now, updated_at = p_now
     where s.user_id = p_user_id
       and s.course_id = p_course_id
       and s.deleted_at is null;
    get diagnostics v_sources = row_count;

    update public.papers p
       set deleted_at = p_now, updated_at = p_now
     where p.user_id = p_user_id
       and p.course_id = p_course_id
       and p.deleted_at is null;
    get diagnostics v_papers = row_count;

    -- questions have no course_id column; reach them through the caller's
    -- papers (including the papers just soft-deleted above).
    update public.questions q
       set deleted_at = p_now, updated_at = p_now
     where q.user_id = p_user_id
       and q.paper_id in (
         select p.id
           from public.papers p
          where p.user_id = p_user_id
            and p.course_id = p_course_id
       )
       and q.deleted_at is null;
    get diagnostics v_questions = row_count;

    -- cards keep courseId in content JSONB.
    update public.cards c
       set deleted_at = p_now, updated_at = p_now
     where c.user_id = p_user_id
       and c.deleted_at is null
       and c.content ->> 'courseId' = p_course_id::text;
    get diagnostics v_cards = row_count;
  end if;

  return pg_catalog.jsonb_build_object(
    'contextsDeleted', v_contexts,
    'notes', v_notes,
    'sources', v_sources,
    'papers', v_papers,
    'questions', v_questions,
    'cards', v_cards
  );
end;
$$;

revoke all on function public.delete_course_atomic(
  uuid, uuid, boolean, timestamptz
) from public, anon;
grant execute on function public.delete_course_atomic(
  uuid, uuid, boolean, timestamptz
) to authenticated, service_role;

comment on function public.delete_course_atomic(
  uuid, uuid, boolean, timestamptz
) is
  'Authenticated owner or service_role: atomically delete the user_course_context and (unless keep_library) soft-delete the caller''s course notes, sources, papers, questions and cards. Returns row counts.';

-- ---------------------------------------------------------------------------
-- override_answer_atomic: update answer marking/error kinds + insert overrides
-- ---------------------------------------------------------------------------

create or replace function public.override_answer_atomic(
  p_user_id uuid,
  p_answer_id uuid,
  p_patch jsonb,
  p_override jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer := 0;
  v_entries jsonb;
  v_entry jsonb;
  v_error_kind text;
  v_override_id uuid;
  v_note text;
  v_created_at timestamptz;
  v_updated_at timestamptz;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_answer_id is null then
    raise exception 'user_id and answer_id are required' using errcode = '22023';
  end if;
  if p_patch is null
     or pg_catalog.jsonb_typeof(p_patch) <> 'object' then
    raise exception 'patch must be a JSON object' using errcode = '22023';
  end if;
  if p_override is not null
     and pg_catalog.jsonb_typeof(p_override) not in ('object', 'array') then
    raise exception 'override must be a JSON object or array'
      using errcode = '22023';
  end if;
  if p_patch ? 'error_kinds'
     and pg_catalog.jsonb_typeof(p_patch -> 'error_kinds') <> 'array' then
    raise exception 'error_kinds must be a JSON array' using errcode = '22023';
  end if;

  update public.answers a
     set marks_awarded = case
           when p_patch ? 'marks_awarded'
             then nullif(p_patch ->> 'marks_awarded', '')::numeric(6, 2)
           else a.marks_awarded
         end,
         ai_mark = case
           when p_patch ? 'ai_mark'
             then nullif(p_patch ->> 'ai_mark', '')::numeric(6, 2)
           else a.ai_mark
         end,
         error_kinds = case
           when p_patch ? 'error_kinds'
             then array(
               select elem
                 from pg_catalog.jsonb_array_elements_text(
                   p_patch -> 'error_kinds'
                 ) as elem
             )
           else a.error_kinds
         end,
         criteria_scores = case
           when p_patch ? 'criteria_scores'
             and pg_catalog.jsonb_typeof(p_patch -> 'criteria_scores')
               <> 'null'
             then p_patch -> 'criteria_scores'
           else a.criteria_scores
         end,
         quoted_answer = case
           when p_patch ? 'quoted_answer'
             then nullif(p_patch ->> 'quoted_answer', '')
           else a.quoted_answer
         end,
         next_step = case
           when p_patch ? 'next_step'
             then nullif(p_patch ->> 'next_step', '')
           else a.next_step
         end,
         feedback = case
           when p_patch ? 'feedback'
             then nullif(p_patch ->> 'feedback', '')
           else a.feedback
         end,
         is_estimate = case
           when p_patch ? 'is_estimate'
             then coalesce((p_patch ->> 'is_estimate')::boolean, a.is_estimate)
           else a.is_estimate
         end,
         ai_raw_response_id = case
           when p_patch ? 'ai_raw_response_id'
             then nullif(p_patch ->> 'ai_raw_response_id', '')::uuid
           else a.ai_raw_response_id
         end,
         updated_at = case
           when p_patch ? 'updated_at'
             then coalesce(
               nullif(p_patch ->> 'updated_at', '')::timestamptz,
               a.updated_at
             )
           else a.updated_at
         end
   where a.id = p_answer_id
     and a.user_id = p_user_id
     and a.deleted_at is null;
  get diagnostics v_updated = row_count;

  -- Missing, foreign or soft-deleted answers are a no-op (matching the hosted
  -- repository, which returns early without writing an override).
  if v_updated = 0 then
    return;
  end if;

  if p_override is null then
    v_entries := '[]'::jsonb;
  elsif pg_catalog.jsonb_typeof(p_override) = 'object' then
    v_entries := pg_catalog.jsonb_build_array(p_override);
  else
    v_entries := p_override;
  end if;

  for v_entry in
    select value from pg_catalog.jsonb_array_elements(v_entries)
  loop
    if v_entry is null
       or pg_catalog.jsonb_typeof(v_entry) <> 'object' then
      raise exception 'override entry must be a JSON object'
        using errcode = '22023';
    end if;

    v_error_kind := coalesce(
      nullif(v_entry ->> 'error_kind', ''),
      nullif(v_entry ->> 'kind', '')
    );
    if v_error_kind is null or v_error_kind not in (
      'missing-cause', 'no-evidence', 'term-misuse',
      'structure', 'unsupported-claim', 'unfinished'
    ) then
      raise exception 'invalid error_kind' using errcode = '22023';
    end if;

    if nullif(v_entry ->> 'id', '') is null then
      v_override_id := pg_catalog.gen_random_uuid();
    else
      v_override_id := (v_entry ->> 'id')::uuid;
    end if;

    v_note := v_entry ->> 'note';
    v_created_at := coalesce(
      nullif(v_entry ->> 'created_at', '')::timestamptz,
      now()
    );
    v_updated_at := coalesce(
      nullif(v_entry ->> 'updated_at', '')::timestamptz,
      v_created_at
    );

    insert into public.error_overrides (
      id, user_id, answer_id, error_kind, note, created_at, updated_at
    ) values (
      v_override_id,
      p_user_id,
      p_answer_id,
      v_error_kind,
      v_note,
      v_created_at,
      v_updated_at
    );
  end loop;
end;
$$;

revoke all on function public.override_answer_atomic(
  uuid, uuid, jsonb, jsonb
) from public, anon;
grant execute on function public.override_answer_atomic(
  uuid, uuid, jsonb, jsonb
) to authenticated, service_role;

comment on function public.override_answer_atomic(
  uuid, uuid, jsonb, jsonb
) is
  'Authenticated owner or service_role: atomically apply an answer marking/error-kind patch and insert error_overrides rows (object or array); an invalid override rolls the whole call back.';

-- ---------------------------------------------------------------------------
-- undo_review_log_atomic: delete latest review log + restore prior card state
-- ---------------------------------------------------------------------------

create or replace function public.undo_review_log_atomic(
  p_user_id uuid,
  p_card_id uuid,
  p_log_id uuid,
  p_prior_content jsonb,
  p_prior_fsrs jsonb,
  p_prior_due timestamptz,
  p_now timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_log_card_id uuid;
  v_latest_id uuid;
  v_card public.cards%rowtype;
  v_card_json jsonb;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_card_id is null or p_log_id is null then
    raise exception 'user_id, card_id and log_id are required'
      using errcode = '22023';
  end if;
  if p_now is null then
    raise exception 'now is required' using errcode = '22023';
  end if;
  if p_prior_content is not null
     and pg_catalog.jsonb_typeof(p_prior_content) <> 'object' then
    raise exception 'prior content must be a JSON object' using errcode = '22023';
  end if;
  if p_prior_fsrs is not null
     and pg_catalog.jsonb_typeof(p_prior_fsrs) <> 'object' then
    raise exception 'prior fsrs must be a JSON object' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_user_id::text || ':' || p_card_id::text)
  );

  select rl.card_id
    into v_log_card_id
    from public.review_logs rl
   where rl.id = p_log_id
     and rl.user_id = p_user_id;

  if not found then
    return pg_catalog.jsonb_build_object('status', 'missing');
  end if;

  if v_log_card_id <> p_card_id then
    return pg_catalog.jsonb_build_object('status', 'refused');
  end if;

  -- Only the newest log for this card (created_at desc, id desc) is undoable.
  select rl.id
    into v_latest_id
    from public.review_logs rl
   where rl.user_id = p_user_id
     and rl.card_id = p_card_id
   order by rl.created_at desc, rl.id desc
   limit 1;

  if v_latest_id is distinct from p_log_id then
    return pg_catalog.jsonb_build_object('status', 'refused');
  end if;

  delete from public.review_logs rl
   where rl.id = p_log_id
     and rl.user_id = p_user_id;

  select c.*
    into v_card
    from public.cards c
   where c.id = p_card_id
     and c.user_id = p_user_id;

  if not found then
    return pg_catalog.jsonb_build_object('status', 'log-only');
  end if;
  if v_card.deleted_at is not null then
    return pg_catalog.jsonb_build_object('status', 'log-only');
  end if;

  update public.cards c
     set content = coalesce(p_prior_content, c.content),
         fsrs = coalesce(p_prior_fsrs, c.fsrs),
         due = coalesce(p_prior_due, c.due),
         updated_at = p_now
   where c.id = p_card_id
     and c.user_id = p_user_id
   returning c.* into v_card;

  v_card_json := pg_catalog.to_jsonb(v_card);

  return pg_catalog.jsonb_build_object(
    'status', 'restored',
    'card', v_card_json
  );
end;
$$;

revoke all on function public.undo_review_log_atomic(
  uuid, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz
) from public, anon;
grant execute on function public.undo_review_log_atomic(
  uuid, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz
) to authenticated, service_role;

comment on function public.undo_review_log_atomic(
  uuid, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz
) is
  'Authenticated owner or service_role: atomically verify and delete the caller''s latest review log for a card, then restore the card''s prior content/fsrs/due (or report missing/refused/log-only).';
