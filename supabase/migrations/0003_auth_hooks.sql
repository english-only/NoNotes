-- Manan v2 server-side auth hooks: disposable email catalogue and the
-- before_user_created hook enforcing age/guardian-consent rules.
--
-- Security model:
--   * disposable_email_domains is read-only reference data. RLS is enabled and
--     all privileges are revoked from public/anon/authenticated; only
--     service_role may read it.
--   * hook_before_user_created is a Security Definer function with an empty
--     search_path, executable only by supabase_auth_admin (the role Supabase
--     Auth uses to invoke database hooks). It is not exposed to anon or
--     authenticated clients.
--   * The hook returns '{}'::jsonb to allow the signup and a GoTrue-compatible
--     {"error":{"message":...,"http_code":...}} object to reject it.

create table if not exists public.disposable_email_domains (
  domain text primary key,
  created_at timestamptz not null default now()
);

alter table public.disposable_email_domains enable row level security;

revoke all on table public.disposable_email_domains from public, anon, authenticated;
grant select on table public.disposable_email_domains to service_role;

drop policy if exists disposable_email_domains_service_role_select
  on public.disposable_email_domains;
create policy disposable_email_domains_service_role_select
  on public.disposable_email_domains
  for select
  to service_role
  using (true);

insert into public.disposable_email_domains (domain)
values
  ('mailinator.com'),
  ('yopmail.com'),
  ('guerrillamail.com'),
  ('10minutemail.com'),
  ('tempmail.com'),
  ('throwawaymail.com'),
  ('sharklasers.com'),
  ('dispostable.com'),
  ('fakeinbox.com'),
  ('trashmail.com'),
  ('temp-mail.org'),
  ('getnada.com'),
  ('maildrop.cc')
on conflict (domain) do nothing;

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb;
  v_email text;
  v_domain text;
  v_dob_text text;
  v_dob date;
  v_age integer;
  v_guardian_email text;
  v_guardian_consent boolean;
  v_invalid_dob constant jsonb := jsonb_build_object(
    'error',
    jsonb_build_object(
      'message', 'Enter a valid date of birth before creating an account.',
      'http_code', 400
    )
  );
begin
  v_metadata := coalesce(
    event -> 'user' -> 'raw_user_meta_data',
    event -> 'user' -> 'user_metadata',
    '{}'::jsonb
  );
  if jsonb_typeof(v_metadata) <> 'object' then
    v_metadata := '{}'::jsonb;
  end if;

  v_email := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
  v_domain := split_part(v_email, '@', 2);

  if v_domain <> '' and exists (
    select 1
    from public.disposable_email_domains d
    where d.domain = v_domain
  ) then
    return jsonb_build_object(
      'error',
      jsonb_build_object(
        'message', 'Use a permanent email address. Disposable email domains are not accepted.',
        'http_code', 400
      )
    );
  end if;

  v_dob_text := nullif(trim(coalesce(v_metadata ->> 'date_of_birth', '')), '');
  if v_dob_text is null or v_dob_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return v_invalid_dob;
  end if;

  begin
    v_dob := to_date(v_dob_text, 'YYYY-MM-DD');
  exception
    when others then
      v_dob := null;
  end;

  -- Reject rolled-over calendar dates (e.g. 2024-02-31) and future dates.
  if v_dob is null
    or to_char(v_dob, 'YYYY-MM-DD') <> v_dob_text
    or v_dob > current_date
  then
    return v_invalid_dob;
  end if;

  v_age := date_part('year', age(current_date, v_dob))::int;
  if v_age < 0 or v_age > 120 then
    return v_invalid_dob;
  end if;

  if v_age < 16 then
    v_guardian_email := trim(coalesce(v_metadata ->> 'guardian_email', ''));
    v_guardian_consent := case
      when jsonb_typeof(v_metadata -> 'guardian_consent') = 'boolean'
        then (v_metadata ->> 'guardian_consent')::boolean
      else null
    end;

    if v_guardian_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
      or v_guardian_consent is not true
    then
      return jsonb_build_object(
        'error',
        jsonb_build_object(
          'message', 'A parent or guardian must confirm consent for accounts under 16.',
          'http_code', 403
        )
      );
    end if;
  end if;

  return '{}'::jsonb;
end;
$$;

revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
