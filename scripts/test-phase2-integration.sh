#!/bin/bash
set -e

# Phase 2 Integration Tests
# Requires: TELEGRAM_BOT_TOKEN, ADMIN_TELEGRAM_CHAT_ID

echo "=== Phase 2 Integration Tests ==="

# Check required env vars
for var in TELEGRAM_BOT_TOKEN ADMIN_TELEGRAM_CHAT_ID; do
  if [ -z "${!var}" ]; then
    echo "[FAIL] Missing env var: $var"
    exit 1
  fi
done

echo "[INFO] Testing bot connectivity..."

# Test 1: Bot getMe — verify bot token is valid
RESPONSE=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe")
if echo "$RESPONSE" | grep -q '"ok":true'; then
  echo "[PASS] Bot token valid — $(echo $RESPONSE | grep -o '"first_name":"[^"]*"')"
else
  echo "[FAIL] Bot token invalid: $RESPONSE"
  exit 1
fi

# Test 2: Check webhook info
WEBHOOK=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo")
WEBHOOK_URL=$(echo "$WEBHOOK" | grep -o '"url":"[^"]*"' | head -1)
if [ -n "$WEBHOOK_URL" ] && [ "$WEBHOOK_URL" != '"url":""' ]; then
  echo "[PASS] Webhook configured: $WEBHOOK_URL"
else
  echo "[WARN] No webhook configured — set webhook to n8n Telegram Trigger URL"
fi

# Test 3: Send test message to admin chat (verifies bot can send)
SEND_RESULT=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -H "Content-Type: application/json" \
  -d "{\"chat_id\": ${ADMIN_TELEGRAM_CHAT_ID}, \"text\": \"[TEST] Phase 2 integration test - bot is alive\"}")
if echo "$SEND_RESULT" | grep -q '"ok":true'; then
  echo "[PASS] Bot can send messages to admin chat"
else
  echo "[FAIL] Bot cannot send messages: $SEND_RESULT"
  exit 1
fi

# Test 4: Run unit tests
echo ""
echo "--- Unit Tests ---"
node scripts/test-tdee.js
node scripts/test-input-validation.js
node scripts/test-volume-validator.js

# Test 5: Verify all workflow JSON files are valid
echo ""
echo "--- Workflow JSON Validation ---"
for wf in n8n/workflows/phase2-*.json; do
  if node -e "require('./$wf')" 2>/dev/null; then
    WF_NAME=$(node -e "console.log(require('./$wf').name)")
    echo "[PASS] $wf — $WF_NAME"
  else
    echo "[FAIL] $wf — invalid JSON"
    exit 1
  fi
done

# Test 6: Verify all workflows reference Error Trigger
echo ""
echo "--- Error Handling ---"
for wf in n8n/workflows/phase2-message-router.json n8n/workflows/phase2-onboarding-agent.json n8n/workflows/phase2-program-generator.json n8n/workflows/phase2-command-handler.json; do
  if grep -q "Error Trigger\|errorWorkflow" "$wf" 2>/dev/null; then
    echo "[PASS] $wf references Error Trigger"
  else
    echo "[WARN] $wf may not reference Error Trigger"
  fi
done

# Test 7: Verify Message Router has no [TODO] placeholder nodes
echo ""
echo "--- Workflow Wiring ---"
if grep -q '\[TODO\]' n8n/workflows/phase2-message-router.json 2>/dev/null; then
  echo "[FAIL] phase2-message-router.json still contains [TODO] placeholder nodes"
  exit 1
else
  echo "[PASS] Message Router has no [TODO] placeholder nodes"
fi

if grep -q 'executeWorkflow' n8n/workflows/phase2-message-router.json 2>/dev/null; then
  echo "[PASS] Message Router contains executeWorkflow nodes"
else
  echo "[FAIL] Message Router missing executeWorkflow nodes"
  exit 1
fi

echo ""
echo "=== Phase 2 Integration Tests PASSED ==="
