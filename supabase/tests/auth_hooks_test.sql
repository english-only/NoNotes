-- pgTAP tests for the Manan v2 server-side auth hook
-- (0003_auth_hooks.sql): disposable email catalogue and
-- hook_before_user_created age/guardian-consent enforcement.
begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role, supabase_auth_admin;
grant execute on all functions in schema extensions
  to anon, authenticated, service_role, supabase_auth_admin;
set local search_path = public, extensions;

select plan(27);

-- ---------------------------------------------------------------------------
-- Privileges and structure
-- ---------------------------------------------------------------------------
select ok(
  has_function_privilege(
    'supabase_auth_admin',
    'public.hook_before_user_created(jsonb)',
    'execute'
  ),
  'hook_before_user_created is executable by supabase_auth_admin'
);

select ok(
  not has_function_privilege(
    'anon', 'public.hook_before_user_created(jsonb)', 'execute'
  )
  and not has_function_privilege(
    'authenticated', 'public.hook_before_user_created(jsonb)', 'execute'
  ),
  'hook_before_user_created is not executable by anon or authenticated'
);

select ok(
  (
    select relrowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'disposable_email_domains'
  ),
  'disposable_email_domains has RLS enabled'
);

select ok(
  has_table_privilege('service_role', 'public.disposable_email_domains', 'select')
  and not has_table_privilege('anon', 'public.disposable_email_domains', 'select')
  and not has_table_privilege('authenticated', 'public.disposable_email_domains', 'select'),
  'only service_role has select privilege on disposable_email_domains'
);

select is(
  (
    select count(*)::int
    from public.disposable_email_domains
    where domain in (
      'mailinator.com', 'yopmail.com', 'guerrillamail.com', '10minutemail.com',
      'tempmail.com', 'throwawaymail.com', 'sharklasers.com', 'dispostable.com',
      'fakeinbox.com', 'trashmail.com', 'temp-mail.org', 'getnada.com',
      'maildrop.cc'
    )
  ),
  13,
  'the common disposable email domains are seeded'
);

-- ---------------------------------------------------------------------------
-- Allow paths
-- ---------------------------------------------------------------------------
select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '2000-01-01')
      )
    )
  ),
  '{}'::jsonb,
  'allows an adult with a valid email and date of birth'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'user_metadata', jsonb_build_object('date_of_birth', '2000-01-01')
      )
    )
  ),
  '{}'::jsonb,
  'reads date_of_birth from user_metadata when raw_user_meta_data is absent'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'sixteen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '16 years', 'YYYY-MM-DD')
        )
      )
    )
  ),
  '{}'::jsonb,
  'allows an account aged exactly 16 without guardian details'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_email', 'parent@example.com',
          'guardian_consent', true
        )
      )
    )
  ),
  '{}'::jsonb,
  'allows an under-16 account with guardian email and consent'
);

-- ---------------------------------------------------------------------------
-- Under-16 rejection paths
-- ---------------------------------------------------------------------------
select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_consent', true
        )
      )
    )
  ),
  '{"error":{"message":"A parent or guardian must confirm consent for accounts under 16.","http_code":403}}'::jsonb,
  'rejects an under-16 account with no guardian email'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_email', 'not-an-email',
          'guardian_consent', true
        )
      )
    )
  ),
  '{"error":{"message":"A parent or guardian must confirm consent for accounts under 16.","http_code":403}}'::jsonb,
  'rejects an under-16 account with an invalid guardian email'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_email', 'parent@example.com',
          'guardian_consent', false
        )
      )
    )
  ),
  '{"error":{"message":"A parent or guardian must confirm consent for accounts under 16.","http_code":403}}'::jsonb,
  'rejects an under-16 account when guardian_consent is false'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_email', 'parent@example.com'
        )
      )
    )
  ),
  '{"error":{"message":"A parent or guardian must confirm consent for accounts under 16.","http_code":403}}'::jsonb,
  'rejects an under-16 account when guardian_consent is missing'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'teen@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth',
          to_char(current_date - interval '10 years', 'YYYY-MM-DD'),
          'guardian_email', 'parent@example.com',
          'guardian_consent', 'true'
        )
      )
    )
  ),
  '{"error":{"message":"A parent or guardian must confirm consent for accounts under 16.","http_code":403}}'::jsonb,
  'rejects an under-16 account when guardian_consent is not a boolean true'
);

-- ---------------------------------------------------------------------------
-- Date of birth rejection paths
-- ---------------------------------------------------------------------------
select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', '{}'::jsonb
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects a signup with no date of birth'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object('user', jsonb_build_object('email', 'adult@example.com'))
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects a signup with no metadata'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', '"not-an-object"'::jsonb
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects a signup whose metadata is not an object'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '2024-02-31')
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects an impossible calendar date of birth'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '01/01/2000')
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects a malformed date of birth'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object(
          'date_of_birth', to_char(current_date + 1, 'YYYY-MM-DD')
        )
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects a future date of birth'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '1800-01-01')
      )
    )
  ),
  '{"error":{"message":"Enter a valid date of birth before creating an account.","http_code":400}}'::jsonb,
  'rejects an impossible age over 120 years'
);

-- ---------------------------------------------------------------------------
-- Disposable email rejection paths
-- ---------------------------------------------------------------------------
select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@mailinator.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '2000-01-01')
      )
    )
  ),
  '{"error":{"message":"Use a permanent email address. Disposable email domains are not accepted.","http_code":400}}'::jsonb,
  'rejects a disposable email domain'
);

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'Adult@YOPMAIL.COM',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '2000-01-01')
      )
    )
  ),
  '{"error":{"message":"Use a permanent email address. Disposable email domains are not accepted.","http_code":400}}'::jsonb,
  'rejects a disposable email domain case-insensitively'
);

-- ---------------------------------------------------------------------------
-- Role-scoped execution and table access
-- ---------------------------------------------------------------------------
set local role supabase_auth_admin;

select is(
  public.hook_before_user_created(
    jsonb_build_object(
      'user', jsonb_build_object(
        'email', 'adult@example.com',
        'raw_user_meta_data', jsonb_build_object('date_of_birth', '2000-01-01')
      )
    )
  ),
  '{}'::jsonb,
  'supabase_auth_admin can invoke the hook for a valid signup'
);

reset role;

set local role anon;

select throws_ok(
  $$select * from public.disposable_email_domains$$,
  '42501',
  null,
  'anon cannot select disposable_email_domains'
);

reset role;

set local role authenticated;

select throws_ok(
  $$select * from public.disposable_email_domains$$,
  '42501',
  null,
  'authenticated cannot select disposable_email_domains'
);

reset role;

set local role service_role;

select is(
  (select count(*)::int from public.disposable_email_domains),
  13,
  'service_role can read the seeded disposable email domains'
);

reset role;

select * from finish();
rollback;
