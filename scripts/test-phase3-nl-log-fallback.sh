#!/usr/bin/env bash
set -euo pipefail

FILE="n8n/workflows/phase3-set-log-handler.json"
if [[ ! -f "$FILE" ]]; then echo "PENDING: $FILE not yet created"; exit 0; fi

node scripts/test-nl-set-parse.js
node -e "JSON.parse(require('fs').readFileSync('$FILE','utf8'))" || { echo "FAIL: invalid JSON"; exit 1; }
grep -q 'RE_KG_X_REPS_RPE\|kg.*x.*rpe\|\\\\d' "$FILE" || { echo "FAIL: regex patterns missing"; exit 1; }
grep -q 'openrouter.ai' "$FILE" || { echo "FAIL: OpenRouter node missing"; exit 1; }
grep -q 'gemini-flash-1.5-8b' "$FILE" || { echo "FAIL: EASY model default missing"; exit 1; }
grep -q 'workout_sets' "$FILE" || { echo "FAIL: workout_sets insert missing"; exit 1; }
grep -q 'rest_timers' "$FILE" || { echo "FAIL: rest_timers insert missing"; exit 1; }
grep -q 'user_id' "$FILE" || { echo "FAIL: workout_sets INSERT missing user_id (RLS)"; exit 1; }
grep -q 'skipped_at' "$FILE" || { echo "FAIL: rest_timers UPDATE/INSERT must use skipped_at"; exit 1; }
grep -q 'order_in_session' "$FILE" || { echo "FAIL: fallback ORDER BY must use order_in_session"; exit 1; }
if grep -q '"order_index"' "$FILE"; then echo "FAIL: legacy order_index column found"; exit 1; fi
echo "OK: phase3-nl-log-fallback"
