#!/usr/bin/env bash
set -e

# test-exercise-seed.sh — Validates EXDB-01
# Checks exercise row count (>= 2500) and NULL required fields
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-exercise-seed.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

# Check exercise count >= 2500
COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.exercises" 2>&1)
COUNT=$(echo $COUNT | xargs)  # trim whitespace
if [ "$COUNT" -lt 2500 ]; then
  echo "FAIL: exercises count is $COUNT, expected >= 2500"
  exit 1
fi
echo "PASS: exercises count = $COUNT"

# Check no NULL required fields
NULL_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.exercises WHERE name IS NULL OR category IS NULL OR difficulty IS NULL OR muscle_group_primary IS NULL" 2>&1)
NULL_COUNT=$(echo $NULL_COUNT | xargs)
if [ "$NULL_COUNT" -gt 0 ]; then
  echo "FAIL: $NULL_COUNT exercises have NULL required fields"
  exit 1
fi
echo "PASS: no exercises with NULL required fields"
