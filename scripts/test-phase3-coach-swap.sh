#!/usr/bin/env bash
set -euo pipefail

FILE="n8n/workflows/phase3-coach-swap-handler.json"
if [[ ! -f "$FILE" ]]; then echo "PENDING: $FILE not yet created"; exit 0; fi

node -e "JSON.parse(require('fs').readFileSync('$FILE','utf8'))" || { echo "FAIL: invalid JSON"; exit 1; }
grep -q 'hybrid_exercise_search' "$FILE" || { echo "FAIL: RPC call missing"; exit 1; }
grep -q 'claude-3-5-haiku' "$FILE" || { echo "FAIL: MEDIUM model default missing"; exit 1; }
grep -q 'workout_exercises' "$FILE" || { echo "FAIL: workout_exercises UPDATE missing"; exit 1; }
grep -q 'substitute_name' "$FILE" || { echo "FAIL: substitute prompt missing"; exit 1; }
grep -q 'Swapped to' "$FILE" || { echo "FAIL: success reply missing"; exit 1; }
grep -q 'No active workout' "$FILE" || { echo "FAIL: no-session reply missing"; exit 1; }
grep -q 'muscle_group_primary' "$FILE" || { echo "FAIL: muscle_group_primary column missing (schema drift check)"; exit 1; }
grep -q 'order_in_session' "$FILE" || { echo "FAIL: order_in_session missing (schema drift check)"; exit 1; }
if grep -q 'primary_muscle_group' "$FILE"; then echo "FAIL: legacy primary_muscle_group name found"; exit 1; fi
if grep -q '"order_index"' "$FILE"; then echo "FAIL: legacy order_index name found"; exit 1; fi
# Connection type check (no "type": "0")
if node -e "const t=require('fs').readFileSync('$FILE','utf8'); if(t.includes('\"type\": \"0\"')){process.exit(1);}"; then
  echo "OK: no type:0 connections"
else
  echo "FAIL: connection type 0 found (must be main)"; exit 1
fi
echo "OK: phase3-coach-swap"
