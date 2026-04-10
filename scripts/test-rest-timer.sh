#!/usr/bin/env bash
set -e

# test-rest-timer.sh - SQL harness for Phase 3 rest_timers.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='rest_timers'" | grep -q 1; then
  echo "PENDING: rest_timers table not yet created (Plan 03-02)"
  exit 0
fi

# TODO Plan 03-02: assert one active timer per user/session.
# TODO Plan 03-02: assert expires_at and notified_at lifecycle behavior.
# TODO Plan 03-02: assert expired timers can be selected by dispatcher query.
echo "STUB: rest_timers table exists, real assertions added by Plan 03-02"
