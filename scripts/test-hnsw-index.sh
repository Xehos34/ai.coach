#!/usr/bin/env bash
set -e

# test-hnsw-index.sh — Validates EXDB-02
# Checks embedding population (>= 90%) and EXPLAIN ANALYZE shows Index Scan
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-hnsw-index.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

# Check >= 90% embeddings populated
TOTAL=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.exercises" 2>&1 | xargs)
NULL_EMB=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.exercises WHERE embedding IS NULL" 2>&1 | xargs)
if [ "$NULL_EMB" -gt $((TOTAL / 10)) ]; then
  echo "FAIL: $NULL_EMB exercises missing embeddings (>10% of $TOTAL)"
  exit 1
fi
echo "PASS: $((TOTAL - NULL_EMB))/$TOTAL exercises have embeddings"

# Check EXPLAIN ANALYZE shows Index Scan for similarity query
EXPLAIN_OUTPUT=$(psql "$DATABASE_URL" -t -c "EXPLAIN ANALYZE SELECT id FROM public.exercises ORDER BY embedding <=> array_fill(0.0, ARRAY[1536])::vector LIMIT 10" 2>&1)
if echo "$EXPLAIN_OUTPUT" | grep -q "Index Scan"; then
  echo "PASS: HNSW Index Scan confirmed"
else
  echo "FAIL: HNSW index not used — check output:"
  echo "$EXPLAIN_OUTPUT"
  exit 1
fi
