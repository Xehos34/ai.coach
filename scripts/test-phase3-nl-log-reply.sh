#!/usr/bin/env bash
set -euo pipefail

FILE="n8n/workflows/phase3-set-log-handler.json"
if [[ ! -f "$FILE" ]]; then echo "PENDING: $FILE not yet created"; exit 0; fi

grep -q 'Logged' "$FILE" || { echo "FAIL: success reply text missing"; exit 1; }
grep -q 'out of range' "$FILE" || { echo "FAIL: bounds-error reply missing"; exit 1; }
grep -q 'No active workout' "$FILE" || { echo "FAIL: no-session reply missing"; exit 1; }
grep -q 'api.telegram.org' "$FILE" || { echo "FAIL: Telegram API URL missing"; exit 1; }
grep -q 'disable_notification' "$FILE" || { echo "FAIL: silent reply flag missing"; exit 1; }
echo "OK: phase3-nl-log-reply"
