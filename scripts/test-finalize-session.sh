#!/usr/bin/env bash
set -e

# test-finalize-session.sh - SQL harness for finalize_workout_session().

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='finalize_workout_session'" | grep -q 1; then
  echo "PENDING: finalize_workout_session() not yet deployed (Plan 03-02)"
  exit 0
fi

# TODO Plan 03-02: insert completed set fixtures and assert session status update.
# TODO Plan 03-02: assert per-exercise e1RM max is written to strength_benchmarks.
# TODO Plan 03-02: assert returned PR flags distinguish new bests from non-PR sessions.
echo "STUB: function exists, real assertions added by Plan 03-02"
