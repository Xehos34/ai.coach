#!/usr/bin/env bash
set -e

# test-kb-search.sh — Validates EXDB-04
# Checks knowledge_base row count (>= 50 with embeddings) and hybrid_kb_search function
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-kb-search.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

# Check knowledge_base row count >= 50 with embeddings
KB_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.knowledge_base WHERE embedding IS NOT NULL" 2>&1 | xargs)
if [ "$KB_COUNT" -lt 50 ]; then
  echo "FAIL: knowledge_base has $KB_COUNT rows with embeddings, expected >= 50"
  exit 1
fi
echo "PASS: knowledge_base has $KB_COUNT rows with embeddings"

# Verify hybrid_kb_search function exists and returns results
RESULT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM hybrid_kb_search(array_fill(0.0, ARRAY[1536])::vector, 'hypertrophy', 0.0, 5)" 2>&1)
if echo "$RESULT" | grep -q "ERROR"; then
  echo "FAIL: hybrid_kb_search function returned error: $RESULT"
  exit 1
fi
echo "PASS: hybrid_kb_search function callable"
