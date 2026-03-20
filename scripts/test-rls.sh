#!/usr/bin/env bash
set -e

# test-rls.sh — Validates FOUN-01 and FOUN-02
# Checks extensions, table existence, RLS configuration, NULL required fields, and HNSW index
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-rls.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed

PASS_COUNT=0
FAIL_COUNT=0

check_pass() {
  echo "[PASS] $1"
  PASS_COUNT=$((PASS_COUNT + 1))
}

check_fail() {
  echo "[FAIL] $1"
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

# Check 1: Required PostgreSQL extensions exist (vector, pg_trgm, unaccent)
echo "--- Check 1: Required extensions ---"
EXT_OUTPUT=$(psql "$DATABASE_URL" -t -c "SELECT extname FROM pg_extension WHERE extname IN ('vector','pg_trgm','unaccent')" 2>&1)
if echo "$EXT_OUTPUT" | grep -q "vector" && echo "$EXT_OUTPUT" | grep -q "pg_trgm" && echo "$EXT_OUTPUT" | grep -q "unaccent"; then
  check_pass "All required extensions present (vector, pg_trgm, unaccent)"
else
  check_fail "Missing extensions. Found: $(echo "$EXT_OUTPUT" | xargs)"
fi

# Check 2: All 16 required tables exist
echo "--- Check 2: Required tables exist (expect 16) ---"
TABLE_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('users','user_profiles','exercises','workout_programs','workout_sessions','workout_exercises','workout_sets','nutrition_plans','meals_log','food_items','recipes','body_measurements','progress_photos','strength_benchmarks','knowledge_base','conversation_history')" 2>&1 | xargs)
if [ "$TABLE_COUNT" -eq 16 ]; then
  check_pass "All 16 required tables exist"
else
  # List which tables are missing
  FOUND_TABLES=$(psql "$DATABASE_URL" -t -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('users','user_profiles','exercises','workout_programs','workout_sessions','workout_exercises','workout_sets','nutrition_plans','meals_log','food_items','recipes','body_measurements','progress_photos','strength_benchmarks','knowledge_base','conversation_history')" 2>&1)
  check_fail "Expected 16 tables, found $TABLE_COUNT. Present: $(echo "$FOUND_TABLES" | xargs)"
fi

# Check 3: RLS is enabled on all user-data tables (expect all 16 tables have RLS enabled)
echo "--- Check 3: RLS enabled on user-data tables ---"
RLS_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM pg_tables pt JOIN pg_class c ON c.relname = pt.tablename WHERE pt.schemaname = 'public' AND c.relrowsecurity = TRUE AND pt.tablename IN ('users','user_profiles','exercises','workout_programs','workout_sessions','workout_exercises','workout_sets','nutrition_plans','meals_log','food_items','recipes','body_measurements','progress_photos','strength_benchmarks','knowledge_base','conversation_history')" 2>&1 | xargs)
if [ "$RLS_COUNT" -eq 16 ]; then
  check_pass "RLS enabled on all 16 user-data tables"
else
  RLS_TABLES=$(psql "$DATABASE_URL" -t -c "SELECT pt.tablename FROM pg_tables pt JOIN pg_class c ON c.relname = pt.tablename WHERE pt.schemaname = 'public' AND c.relrowsecurity = TRUE AND pt.tablename IN ('users','user_profiles','exercises','workout_programs','workout_sessions','workout_exercises','workout_sets','nutrition_plans','meals_log','food_items','recipes','body_measurements','progress_photos','strength_benchmarks','knowledge_base','conversation_history')" 2>&1)
  check_fail "RLS enabled on $RLS_COUNT/16 tables. Enabled on: $(echo "$RLS_TABLES" | xargs)"
fi

# Check 4: No NULL required fields on exercises (name, category, difficulty, muscle_group_primary)
echo "--- Check 4: No NULL required fields on exercises ---"
NULL_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.exercises WHERE name IS NULL OR category IS NULL OR difficulty IS NULL OR muscle_group_primary IS NULL" 2>&1 | xargs)
if [ "$NULL_COUNT" -eq 0 ]; then
  check_pass "No exercises with NULL required fields"
else
  check_fail "$NULL_COUNT exercises have NULL required fields (name, category, difficulty, or muscle_group_primary)"
fi

# Check 5: HNSW index exists on exercises.embedding
echo "--- Check 5: HNSW index exists on exercises.embedding ---"
HNSW_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM pg_indexes WHERE tablename = 'exercises' AND indexname = 'idx_exercises_embedding_hnsw'" 2>&1 | xargs)
if [ "$HNSW_COUNT" -eq 1 ]; then
  check_pass "HNSW index idx_exercises_embedding_hnsw exists"
else
  check_fail "HNSW index idx_exercises_embedding_hnsw not found (count=$HNSW_COUNT)"
fi

# Summary
echo ""
echo "--- Results: $PASS_COUNT passed, $FAIL_COUNT failed ---"
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
exit 0
