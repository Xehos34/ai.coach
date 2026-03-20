#!/usr/bin/env bash
set -e

# test-hybrid-search.sh — Validates EXDB-03
# Calls hybrid_exercise_search with zero vector and text query "squat"
# Expects at least 1 result row (function exists and returns data)
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-hybrid-search.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

# Call hybrid_exercise_search with zero vector and text query "squat"
RESULT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM hybrid_exercise_search(array_fill(0.0, ARRAY[1536])::vector, 'squat', 0.0, 5)" 2>&1)
if echo "$RESULT" | grep -q "ERROR"; then
  echo "FAIL: hybrid_exercise_search function returned error: $RESULT"
  exit 1
fi
COUNT=$(echo "$RESULT" | xargs)
if [ -z "$COUNT" ] || [ "$COUNT" -lt 1 ]; then
  echo "FAIL: hybrid_exercise_search returned no results for 'squat'"
  exit 1
fi
echo "PASS: hybrid_exercise_search returned $COUNT results for 'squat'"
