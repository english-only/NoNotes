-- Manan v2 runtime durability RPCs (offline review replay, rate limits, AI run
-- reservation/completion).
--
-- Security model:
--   * All functions are language plpgsql, security definer, set search_path = ''
--     and fully qualify public.* tables.
--   * apply_review_log_idempotent is callable by authenticated clients for their
--     own user_id (or by service_role for any user).
--   * consume_rate_limit, reserve_ai_run and complete_ai_run are service_role
--     only: execute revoked from public, anon and authenticated.

-- ---------------------------------------------------------------------------
-- Offline review replay: idempotent card update + review log insert
-- ---------------------------------------------------------------------------

create or replace function public.apply_review_log_idempotent(
  p_user_id uuid,
  p_card_id uuid,
  p_log_id uuid,
  p_rating integer,
  p_duration_ms integer,
  p_review jsonb,
  p_fsrs jsonb,
  p_due timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exists boolean;
  v_inserted uuid;
  v_existing_user uuid;
  v_existing_card uuid;
begin
  if not (
    coalesce((select auth.uid()) = p_user_id, false)
    or coalesce((select auth.role()) = 'service_role', false)
  ) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_card_id is null or p_log_id is null then
    raise exception 'user_id, card_id and log_id are required' using errcode = '22023';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 4 then
    raise exception 'rating must be between 1 and 4' using errcode = '22023';
  end if;
  if p_duration_ms is not null and p_duration_ms < 0 then
    raise exception 'duration_ms must be non-negative' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_user_id::text || ':' || p_card_id::text)
  );

  select true
    into v_exists
    from public.cards
    where id = p_card_id
      and user_id = p_user_id
      and deleted_at is null;

  if v_exists is not true then
    raise exception 'card not found' using errcode = 'P0002';
  end if;

  insert into public.review_logs (
    id, user_id, card_id, rating, duration_ms, review, created_at
  ) values (
    p_log_id,
    p_user_id,
    p_card_id,
    p_rating,
    p_duration_ms,
    coalesce(p_review, '{}'::jsonb),
    now()
  )
  on conflict (id) do nothing
  returning id into v_inserted;

  if v_inserted is not null then
    update public.cards
       set fsrs = coalesce(p_fsrs, fsrs),
           due = coalesce(p_due, due),
           updated_at = now()
     where id = p_card_id
       and user_id = p_user_id;

    return jsonb_build_object(
      'applied', true,
      'duplicate', false,
      'log_id', p_log_id,
      'card_id', p_card_id
    );
  end if;

  select user_id, card_id
    into v_existing_user, v_existing_card
    from public.review_logs
    where id = p_log_id;

  if v_existing_user is null
     or v_existing_user <> p_user_id
     or v_existing_card <> p_card_id then
    raise exception 'review log conflict' using errcode = '23505';
  end if;

  return jsonb_build_object(
    'applied', false,
    'duplicate', true,
    'log_id', p_log_id,
    'card_id', p_card_id
  );
end;
$$;

revoke all on function public.apply_review_log_idempotent(
  uuid, uuid, uuid, integer, integer, jsonb, jsonb, timestamptz
) from public, anon;
grant execute on function public.apply_review_log_idempotent(
  uuid, uuid, uuid, integer, integer, jsonb, jsonb, timestamptz
) to authenticated, service_role;

comment on function public.apply_review_log_idempotent(
  uuid, uuid, uuid, integer, integer, jsonb, jsonb, timestamptz
) is
  'Authenticated owner or service_role: insert a review log idempotently and update the card once; replays do not overwrite card state.';

-- ---------------------------------------------------------------------------
-- Rate limiting backed by audit_log (service_role only)
-- ---------------------------------------------------------------------------

create index if not exists audit_log_user_action_created_idx
  on public.audit_log (user_id, action, created_at desc);

create or replace function public.consume_rate_limit(
  p_user_id uuid,
  p_bucket text,
  p_window_ms integer,
  p_max integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_oldest timestamptz;
  v_retry_after integer;
begin
  if p_user_id is null then
    raise exception 'user_id is required' using errcode = '22023';
  end if;
  if p_bucket is null or btrim(p_bucket) = '' or length(p_bucket) > 80 then
    raise exception 'bucket must be between 1 and 80 characters' using errcode = '22023';
  end if;
  if p_window_ms is null or p_window_ms <= 0 then
    raise exception 'window_ms must be greater than zero' using errcode = '22023';
  end if;
  if p_max is null or p_max <= 0 then
    raise exception 'max must be greater than zero' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_user_id::text || ':' || p_bucket)
  );

  select count(*)
    into v_count
    from public.audit_log
    where user_id = p_user_id
      and action = 'rate_limit:' || p_bucket
      and created_at > now() - (p_window_ms * interval '1 millisecond');

  if v_count >= p_max then
    select min(created_at)
      into v_oldest
      from public.audit_log
      where user_id = p_user_id
        and action = 'rate_limit:' || p_bucket
        and created_at > now() - (p_window_ms * interval '1 millisecond');

    v_retry_after := greatest(
      1,
      ceil(
        extract(
          epoch from (
            v_oldest
            + make_interval(secs => p_window_ms::double precision / 1000.0)
            - now()
          )
        )
      )
    )::integer;

    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retryAfterSeconds', v_retry_after
    );
  end if;

  insert into public.audit_log (user_id, action, entity_type, metadata)
  values (
    p_user_id,
    'rate_limit:' || p_bucket,
    'rate_limit',
    jsonb_build_object('bucket', p_bucket, 'window_ms', p_window_ms)
  );

  return jsonb_build_object(
    'allowed', true,
    'remaining', p_max - v_count - 1
  );
end;
$$;

revoke all on function public.consume_rate_limit(
  uuid, text, integer, integer
) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(
  uuid, text, integer, integer
) to service_role;

comment on function public.consume_rate_limit(
  uuid, text, integer, integer
) is
  'Service-role only: sliding-window rate limit backed by audit_log rate_limit:<bucket> rows.';

-- ---------------------------------------------------------------------------
-- AI run reservation and completion (service_role only)
-- ---------------------------------------------------------------------------

create or replace function public.reserve_ai_run(
  p_user_id uuid,
  p_kind text,
  p_model text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_run_id uuid;
  v_existing_id uuid;
  v_existing_status text;
  v_existing_model text;
  v_existing_credits integer;
  v_existing_input_tokens integer;
  v_existing_output_tokens integer;
  v_existing_error_code text;
  v_existing_updated_at timestamptz;
  v_raw_output text;
  v_raw_kind text;
begin
  if p_user_id is null then
    raise exception 'user_id is required' using errcode = '22023';
  end if;
  if p_kind is null or btrim(p_kind) = '' then
    raise exception 'kind is required' using errcode = '22023';
  end if;

  v_key := nullif(btrim(p_idempotency_key), '');
  if v_key is not null and length(v_key) > 128 then
    raise exception 'idempotency key must be at most 128 characters' using errcode = '22023';
  end if;

  if v_key is null then
    insert into public.ai_runs (id, user_id, kind, model, status, credits)
    values (
      pg_catalog.gen_random_uuid(),
      p_user_id,
      p_kind,
      p_model,
      'pending',
      0
    )
    returning id into v_run_id;

    return jsonb_build_object(
      'state', 'reserved',
      'run_id', v_run_id,
      'status', 'pending'
    );
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_user_id::text || ':ai_run:' || v_key)
  );

  insert into public.ai_runs (
    id, user_id, kind, model, status, credits, idempotency_key
  ) values (
    pg_catalog.gen_random_uuid(),
    p_user_id,
    p_kind,
    p_model,
    'pending',
    0,
    v_key
  )
  on conflict (user_id, idempotency_key)
    where idempotency_key is not null
    do nothing
  returning id into v_run_id;

  if v_run_id is not null then
    return jsonb_build_object(
      'state', 'reserved',
      'run_id', v_run_id,
      'status', 'pending'
    );
  end if;

  select id, status, model, credits, input_tokens, output_tokens, error_code, updated_at
    into v_existing_id, v_existing_status, v_existing_model,
         v_existing_credits, v_existing_input_tokens, v_existing_output_tokens,
         v_existing_error_code, v_existing_updated_at
    from public.ai_runs
    where user_id = p_user_id
      and idempotency_key = v_key;

  if not found then
    raise exception 'ai run not found' using errcode = 'P0002';
  end if;

  if v_existing_status = 'completed' then
    select raw_output, kind
      into v_raw_output, v_raw_kind
      from public.ai_raw_responses
      where ai_run_id = v_existing_id
      order by created_at desc
      limit 1;

    return jsonb_build_object(
      'state', 'completed',
      'run_id', v_existing_id,
      'status', 'completed',
      'model', v_existing_model,
      'credits', v_existing_credits,
      'input_tokens', v_existing_input_tokens,
      'output_tokens', v_existing_output_tokens,
      'raw_output', v_raw_output,
      'raw_kind', v_raw_kind
    );
  end if;

  if v_existing_status in ('pending', 'streaming')
     and v_existing_updated_at > now() - interval '15 minutes' then
    return jsonb_build_object(
      'state', 'in_progress',
      'run_id', v_existing_id,
      'status', v_existing_status
    );
  end if;

  update public.ai_runs
     set status = 'pending',
         error_code = null,
         updated_at = now()
   where id = v_existing_id;

  return jsonb_build_object(
    'state', 'reserved',
    'run_id', v_existing_id,
    'status', 'pending',
    'retried', true
  );
end;
$$;

revoke all on function public.reserve_ai_run(
  uuid, text, text, text
) from public, anon, authenticated;
grant execute on function public.reserve_ai_run(
  uuid, text, text, text
) to service_role;

comment on function public.reserve_ai_run(
  uuid, text, text, text
) is
  'Service-role only: reserve an AI run idempotently; replays return in_progress, completed (with raw output), or retry failed/stale runs.';

create or replace function public.complete_ai_run(
  p_run_id uuid,
  p_user_id uuid,
  p_status text,
  p_credits integer,
  p_input_tokens integer,
  p_output_tokens integer,
  p_provider_cost_aud numeric,
  p_latency_ms integer,
  p_error_code text,
  p_raw_output text,
  p_raw_kind text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exists boolean;
begin
  if p_run_id is null or p_user_id is null then
    raise exception 'run_id and user_id are required' using errcode = '22023';
  end if;
  if p_status is null
     or p_status not in ('completed', 'failed', 'cancelled') then
    raise exception 'status must be completed, failed or cancelled' using errcode = '22023';
  end if;

  select true
    into v_exists
    from public.ai_runs
    where id = p_run_id
      and user_id = p_user_id;

  if v_exists is not true then
    raise exception 'ai run not found' using errcode = 'P0002';
  end if;

  update public.ai_runs
     set status = p_status,
         credits = greatest(coalesce(p_credits, 0), 0),
         input_tokens = p_input_tokens,
         output_tokens = p_output_tokens,
         provider_cost_aud = p_provider_cost_aud,
         latency_ms = p_latency_ms,
         error_code = p_error_code,
         updated_at = now()
   where id = p_run_id
     and user_id = p_user_id;

  if p_status = 'completed'
     and p_raw_output is not null
     and length(p_raw_output) > 0 then
    insert into public.ai_raw_responses (user_id, ai_run_id, kind, raw_output)
    values (
      p_user_id,
      p_run_id,
      coalesce(nullif(p_raw_kind, ''), 'raw'),
      p_raw_output
    );
  end if;
end;
$$;

revoke all on function public.complete_ai_run(
  uuid, uuid, text, integer, integer, integer, numeric, integer, text, text, text
) from public, anon, authenticated;
grant execute on function public.complete_ai_run(
  uuid, uuid, text, integer, integer, integer, numeric, integer, text, text, text
) to service_role;

comment on function public.complete_ai_run(
  uuid, uuid, text, integer, integer, integer, numeric, integer, text, text, text
) is
  'Service-role only: finalize an AI run and store raw output only for completed runs with non-empty text.';
