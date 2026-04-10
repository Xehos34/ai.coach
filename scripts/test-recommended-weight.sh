#!/usr/bin/env bash
set -e

# test-recommended-weight.sh - SQL harness for get_recommended_weight().

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='get_recommended_weight'" | grep -q 1; then
  echo "PENDING: get_recommended_weight() not yet deployed (Plan 03-02)"
  exit 0
fi

# TODO Plan 03-02: insert fixture rows (3 sessions with RPE 6,6,6 -> expect +2.5)
# TODO Plan 03-02: insert fixture rows (3 sessions with RPE 9,9,9 -> expect -2.5)
# TODO Plan 03-02: insert fixture rows (3 sessions with RPE 8,8,8 -> expect hold)
# TODO Plan 03-02: insert fixture rows (1 session -> expect prescribed, source='prescribed')
echo "STUB: function exists, real assertions added by Plan 03-02"
