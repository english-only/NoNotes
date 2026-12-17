#!/usr/bin/env bash
set -euo pipefail

export PGOPTIONS="-c client_min_messages=warning"

pg_ctlcluster 16 main start >/dev/null 2>&1 || pg_createcluster 16 main --start >/dev/null 2>&1

su postgres -c "psql -v ON_ERROR_STOP=1 -q -c 'drop database if exists manan_test;' -c 'create database manan_test;'"
su postgres -c "psql -v ON_ERROR_STOP=1 -q -d manan_test -f /tmp/stubs/supabase-stubs.sql"

for migration in /workspace/supabase/migrations/*.sql; do
  echo "APPLY $(basename "$migration")"
  su postgres -c "psql -v ON_ERROR_STOP=1 -q -d manan_test -f $migration"
done

for test_file in /workspace/supabase/tests/*_test.sql; do
  echo "RUN $(basename "$test_file")"
  su postgres -c "psql -v ON_ERROR_STOP=1 -d manan_test -f $test_file"
done
