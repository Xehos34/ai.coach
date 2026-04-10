#!/usr/bin/env bash
set -e

# test-phase3-rls.sh - RLS harness for Phase 3 tables.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='rest_timers'" | grep -q 1; then
  echo "PENDING: rest_timers table not yet created (Plan 03-02)"
  exit 0
fi

RLS_ENABLED=$(psql "$DATABASE_URL" -tAc "SELECT c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname='public' AND c.relname='rest_timers'")
if [ "$RLS_ENABLED" != "t" ]; then
  echo "FAIL: rest_timers RLS is not enabled"
  exit 1
fi

# TODO Plan 03-02: assert rest_timers policies isolate rows by auth.uid().
# TODO Plan 03-02: assert service_role can dispatch expired timers.
echo "STUB: rest_timers RLS enabled, policy assertions added by Plan 03-02"
