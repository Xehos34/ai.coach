#!/usr/bin/env bash
set -e

# test-pr-detection.sh - SQL harness for Phase 3 PR detection dependencies.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='calculate_e1rm'" | grep -q 1; then
  echo "PENDING: calculate_e1rm() not found; Phase 1 functions must be deployed first"
  exit 0
fi

if ! psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='strength_benchmarks'" | grep -q 1; then
  echo "PENDING: strength_benchmarks table not found; Phase 1 schema must be deployed first"
  exit 0
fi

# TODO Plan 03-02: insert source sets and assert finalize_workout_session flags PRs.
# TODO Plan 03-02: assert warmup/light sets do not create false-positive PRs.
echo "STUB: PR dependencies exist, real assertions added by Plan 03-02"
