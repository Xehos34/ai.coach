# Phase 3 Plan 07 — n8n Deployment Guide

This document covers importing the two new Phase 3 n8n sub-workflows and activating them
via the patched message router.

## Prerequisites

- Migrations 006–011 applied (rest_timers, current_exercise_id, get_recommended_weight,
  finalize_workout_session, pg_cron dispatcher, strength_benchmarks.session_id) — from plan 03-02.
- `OPENROUTER_API_KEY` env var set in n8n instance settings (already set for Phase 2 — verify presence).
- `OPENROUTER_MODEL_EASY` (optional, default `google/gemini-flash-1.5-8b`).
- `OPENROUTER_MODEL_MEDIUM` (optional, default `anthropic/claude-3-5-haiku`).
- Supabase Postgres credential named **"Supabase Postgres"** already configured in n8n
  (used by all Phase 2 Postgres nodes — same credential name required).

---

## Step 1: Import new sub-workflows

Import both workflow JSON files into n8n. Use the n8n MCP tool or the UI import button.

**Via n8n MCP (preferred):**

```bash
# From the repo root
n8n_create_workflow --file n8n/workflows/phase3-set-log-handler.json
n8n_create_workflow --file n8n/workflows/phase3-coach-swap-handler.json
```

Record the workflow IDs that n8n returns — you will need them in Step 2.

**Via n8n UI:**

1. Open https://n8n.erasmus.casa
2. Workflows → Import → paste/upload `n8n/workflows/phase3-set-log-handler.json`
3. Save. Note the assigned workflow ID from the URL bar.
4. Repeat for `n8n/workflows/phase3-coach-swap-handler.json`.

---

## Step 2: Update Execute Workflow node IDs in the router

The router's `ExecuteSetLog` and `ExecuteCoachSwap` nodes reference sub-workflows by name
(`phase3-set-log-handler` and `phase3-coach-swap-handler`). If n8n resolves by name this
step is not required. If your instance requires numeric IDs, use a partial update:

```bash
n8n_update_partial_workflow "[Phase2-1] Message Router" \
  --updates '[
    {"nodeName": "ExecuteSetLog",    "updates": {"parameters.workflowId.value": "<set_log_id>",   "parameters.workflowId.mode": "id"}},
    {"nodeName": "ExecuteCoachSwap", "updates": {"parameters.workflowId.value": "<swap_id>",       "parameters.workflowId.mode": "id"}}
  ]'
```

Replace `<set_log_id>` and `<swap_id>` with the IDs recorded in Step 1.

---

## Step 3: Import/update the patched message router

The `n8n/workflows/phase2-message-router.json` in this commit contains the Phase 3 patches:

- `Route Decision` code node: fast-path for `/log`, `/swap` commands and weight-pattern text.
- `Route Switch`: two new outputs (4 = set_log, 5 = coach_swap).
- `Classify Intent` system prompt: `set_log` and `swap` intents added.
- `Intent Route` switch: `set_log` (output 2) and `swap` (output 3) rules added.
- Two new `ExecuteSetLog` and `ExecuteCoachSwap` Execute Workflow nodes.

Update the live router:

```bash
# Recommended: update via n8n REST API or MCP partial update rather than re-import
# to preserve the existing webhook URL and workflow ID.
n8n_update_workflow "[Phase2-1] Message Router" \
  --file n8n/workflows/phase2-message-router.json
```

---

## Step 4: Activate the sub-workflows

The router is already active from Phase 2. Activate the two new sub-workflows:

```bash
n8n_activate_workflow phase3-set-log-handler
n8n_activate_workflow phase3-coach-swap-handler
```

Or via n8n UI: open each workflow → toggle Active switch.

---

## Step 5: Smoke test via Telegram

Send the following messages to the bot **with an active `in_progress` session in the DB**.

| Message | Expected reply |
|---------|----------------|
| `100kg x 8 @8` | `✓ Logged: 100kg × 8 @ RPE 8` (silent, no ping) |
| `a hundred kilos for eight at eight` | LLM fallback — same `✓ Logged` reply |
| `999kg x 1 @7` | `Values out of range — weight ≤ 500, reps ≤ 100, RPE 1–10` |
| `80 8 8` | `✓ Logged: 80kg × 8 @ RPE 8` |
| `swap to dumbbell press` | `Swapped to Dumbbell Bench Press. <reason>` |
| `/swap` then `use dumbbells` | Triggers coach swap flow; same swap reply |
| `100kg x 8 @8` (no active session) | `No active workout — tap the Mini App button to start` |

---

## Step 6: Confirm Mini App Realtime picks up the swap

With the ActiveWorkout page open on an in-progress session:

1. Send `/swap` in Telegram, then follow with `use dumbbells instead`.
2. The coach swap handler updates `workout_exercises.exercise_id`.
3. The Mini App's Supabase Realtime subscription (wired in plan 03-05) fires automatically.
4. The exercise card on screen updates to the new exercise name without a manual refresh.

---

## Rollback

If a regression is observed in the Phase 2 routing:

```bash
n8n_deactivate_workflow phase3-set-log-handler
n8n_deactivate_workflow phase3-coach-swap-handler
```

The router's `route: 'set_log'` and `route: 'coach_swap'` paths will no longer match active
sub-workflows. Messages matching the set-log fast-path will fall through to `intent_classify`,
and from there to `Send Coming Soon` (outputIndex 4 fallback). No data loss occurs — the
user simply gets a "coming soon" reply instead of a logged set.

To fully revert the router patch, restore `n8n/workflows/phase2-message-router.json` from
the `c5d9948` commit and re-import.
