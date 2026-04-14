---
phase: 04-quality-pipeline
plan: 05
subsystem: program-generation
tags: [n8n, supabase-edge-functions, cutover, deployment, telegram]
depends_on: [04-04]
requirements: [QUAL-06]
status: artifacts-complete, manual-deployment-pending
completed: 2026-04-15
dependency_graph:
  requires:
    - "supabase/functions/generate-program/ (shipped in 04-04)"
    - "n8n instance at https://n8n.erasmus.casa (existing)"
    - "n8n env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN"
  provides:
    - "Wrapper n8n workflow that fronts the Edge Function for observability + retries"
    - "Rewired message router (Program Gen branch -> new wrapper)"
    - "Archived Phase 2 program-generator for 30-day rollback"
    - "Idempotent deploy script + Pablo smoke test"
  affects:
    - "User-facing program generation latency (target <30s vs previous ~2.5min)"
key_files:
  created:
    - "n8n/workflows/phase4-program-generator-edgefn.json"
    - "n8n/workflows/phase2-message-router.json.backup"
    - "n8n/workflows/_archived_phase2-program-generator.json (renamed)"
    - "scripts/deploy-phase-4.sh"
    - "scripts/smoke-pablo-generate.sh"
    - ".planning/phases/04-quality-pipeline/04-05-SUMMARY.md"
  modified:
    - "n8n/workflows/phase2-message-router.json"
    - ".planning/phases/04-quality-pipeline/04-VERIFICATION.md"
    - ".planning/STATE.md"
    - ".planning/ROADMAP.md"
decisions:
  - "Wrapper workflow uses waitForSubWorkflow: false on the caller side (router) to keep the bot responsive; the wrapper itself handles Telegram reply after the Edge Fn responds (45s timeout — well above the 30s target)."
  - "Old workflow file renamed with _archived_ prefix rather than deleted to keep 30-day rollback zero-touch."
  - "Smoke test takes profile/user identity from DATABASE_URL (PABLO_PROFILE_ID or PABLO_TELEGRAM_ID env var) — no hard-coded UUIDs in the script."
  - "Deploy script detects missing scripts/n8n-import.js and falls through to printed manual instructions rather than failing hard; same applies when supabase CLI is unavailable (script refuses to run, but the artifacts are already committed)."
metrics:
  duration: "single session"
  tasks: 8
  commits: 3
---

# Phase 04 Plan 05: Stream E — Production Integration Summary

Wrapper n8n workflow + router rewire + deploy/smoke scripts landed; Edge Function deploy and n8n import require manual execution from a shell that has the `supabase` CLI and the n8n admin credentials.

## One-liner

Cut Pablo's program generation over from the monolithic `[Phase2-3] Program Generator` n8n workflow to the new `generate-program` Supabase Edge Function, with a thin 4-node n8n wrapper for observability and Telegram replies.

## What shipped

### Artifacts (committed to master)

| File | Purpose |
|------|---------|
| `n8n/workflows/phase4-program-generator-edgefn.json` | Thin wrapper: Execute-Workflow-Trigger -> HTTP POST to Edge Fn (45s timeout) -> Merge Context -> Status Switch (ship / regenerate\|refuse_and_ask / error) -> Telegram sendMessage + error_logs insert on non-ship. |
| `n8n/workflows/phase2-message-router.json` | Program Gen branch (`Execute Program Generator` node) now points at `[Phase4] Program Generator (Edge Fn Wrapper)` instead of `[Phase2-3] Program Generator`. |
| `n8n/workflows/phase2-message-router.json.backup` | Byte-for-byte copy of the pre-cutover router, used as the rollback source. |
| `n8n/workflows/_archived_phase2-program-generator.json` | Renamed (not deleted) from `phase2-program-generator.json`. `active: false` in JSON; should also be toggled Inactive on the n8n instance after cutover. |
| `scripts/deploy-phase-4.sh` | Idempotent: check prereqs -> `supabase functions deploy generate-program` -> ensure router backup -> n8n import (falls back to printed instructions if `scripts/n8n-import.js` is absent) -> run smoke test. Non-zero exit + printed rollback steps on smoke fail. |
| `scripts/smoke-pablo-generate.sh` | Resolves Pablo's profile/user via `DATABASE_URL`, soft-deletes active programs, POSTs to the Edge Fn, asserts `ship=='ship'` + `block_violations.length==0`, counts rows in `workout_programs`/`workout_sessions`/`workout_exercises`, prints cost + latency. |

### Commits

| # | SHA | Message |
|---|-----|---------|
| 1 | `d7a34cb` | `feat(04-05): add Phase 4 Edge Fn wrapper workflow and rewire router` |
| 2 | `73c12df` | `feat(04-05): add deploy-phase-4.sh and smoke-pablo-generate.sh` |
| 3 | (this) | `docs(04-05): complete 04-05 summary + VERIFICATION + STATE update` |

## What still requires manual action

This environment does **not** have:

- The `supabase` CLI on `PATH` (`which supabase` returned `not found`)
- `SUPABASE_PROJECT_REF`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` exported
- An in-repo `scripts/n8n-import.js` importer (none exists)
- Exposed n8n MCP tools in this agent session

So no production deployment was attempted. The cutover sequence Pablo (or a session with the above) needs to run:

1. **Edge Function deploy** — from any shell that has `supabase` CLI + project link:
   ```bash
   supabase functions deploy generate-program --project-ref $SUPABASE_PROJECT_REF
   ```
   (JWT verification ON — wrapper calls with service_role Bearer.)

2. **n8n workflow import** — on `https://n8n.erasmus.casa`:
   - Import `n8n/workflows/phase4-program-generator-edgefn.json`, save, toggle Active ON.
   - Re-import `n8n/workflows/phase2-message-router.json` (update mode) so the Program Gen branch's `Execute Workflow` node resolves to the new wrapper.
   - Confirm `[Phase2-3] Program Generator` (now shown as archived) is Inactive.
   - Alternatively, drive the three operations via n8n MCP tools (`n8n_create_workflow`, `n8n_update_workflow`, `n8n_activate_workflow`).

3. **Smoke test** — from a shell that has `psql`/`curl`/`jq` and `DATABASE_URL`/`SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`:
   ```bash
   PABLO_TELEGRAM_ID=<pablo_telegram_id> bash scripts/smoke-pablo-generate.sh
   ```
   (or set `PABLO_PROFILE_ID` directly). Exit 0 = cutover healthy.

4. **Live Telegram verification** — `/generate` as Pablo; new program appears in Mini App within ~30s; `error_logs` stays clean for 24h.

The `scripts/deploy-phase-4.sh` driver runs all of 1-3 in one shot when the prereqs are present.

## Smoke test result

**Not run.** Blocked on Supabase CLI + env vars as above.

## Rollback command cheatsheet

If the new wrapper misbehaves after manual deployment, either step reverts cleanly:

```bash
# --- Option A: revert router only (fastest; old generator stays archived) ---
# 1. Restore the router JSON:
cp n8n/workflows/phase2-message-router.json.backup n8n/workflows/phase2-message-router.json
# 2. On n8n.erasmus.casa, re-import the restored router (update mode) so the
#    Program Gen branch points back at [Phase2-3] Program Generator.
# 3. Re-activate [Phase2-3] Program Generator (the _archived_ file is just
#    a rename — the workflow still exists inside n8n; flip Active ON).

# --- Option B: also revert the file rename in-repo ---
git mv n8n/workflows/_archived_phase2-program-generator.json n8n/workflows/phase2-program-generator.json
git commit -m "revert(04-05): un-archive phase2-program-generator"

# --- Option C: disable the new wrapper without touching the router ---
# On n8n, toggle [Phase4] Program Generator (Edge Fn Wrapper) Active OFF; the
# router will try to invoke it and fail into the error workflow. Not recommended
# — it generates user-visible errors. Prefer Option A.
```

## Deviations from Plan

### Auto-adjusted

**1. [Rule 3 — Blocker] Deploy script falls back to manual instructions when `scripts/n8n-import.js` is absent**
- **Found during:** Task 4
- **Issue:** The plan prescribes `node scripts/n8n-import.js ...` but no such importer exists in the repo.
- **Fix:** `deploy-phase-4.sh` branches: if `scripts/n8n-import.js` is present (future addition), run it; otherwise print explicit manual import steps (files to import, nodes to check, MCP tool alternative). Non-fatal — deploy continues with the Edge Fn deploy and smoke test.
- **Files modified:** `scripts/deploy-phase-4.sh`
- **Commit:** `73c12df`

**2. [Rule 2 — Missing critical functionality] error_logs insert on non-ship responses**
- **Found during:** Task 1
- **Issue:** The plan prescribes "log to `error_logs`" on regenerate/refuse_and_ask/error branches but did not specify the payload shape.
- **Fix:** Wrapper's `Log Soft Fail` and `Log Hard Fail` HTTP nodes POST `{ user_id, source: 'phase4-program-generator-edgefn', error_type, error_message, context: { ... } }` to `/rest/v1/error_logs`. `onError: continueRegularOutput` so a logging failure doesn't swallow the user-facing Telegram reply.
- **Files modified:** `n8n/workflows/phase4-program-generator-edgefn.json`
- **Commit:** `d7a34cb`

### None blocking

Production deployment not attempted (CLI + env unavailable in this shell) — this is the explicit expected fallback per the plan prompt ("If actual production deployment is blocked by missing CLI/auth, DO commit all the JSON/scripts and document what's manual. Don't fake success.").

## Authentication gates

- Supabase CLI auth gate: no `supabase` on PATH -> deploy deferred to a shell with CLI + `SUPABASE_PROJECT_REF`.
- n8n admin auth gate: no n8n MCP tool exposed in this session -> import deferred; alternative path (manual UI upload + n8n-mcp from another session) documented in "What still requires manual action".

Both are environment constraints, not bugs — the artifacts themselves are complete and the deploy script handles the missing-tool case gracefully.

## Known Stubs

None. All user-visible strings are final. The wrapper's error message text (`"Sorry — I hit an error generating your program..."`) is intentional copy, not a placeholder.

## Threat Flags

None. All new surface reuses the existing trust boundaries:

- Wrapper calls Edge Fn with `SUPABASE_SERVICE_ROLE_KEY` (n8n env var, server-side).
- Edge Fn itself (shipped in 04-04) validates `Authorization: Bearer` via `supabase.auth.getUser`; the wrapper's service-role token resolves to the service-role pseudo-user, which is already whitelisted as an auth path in 04-04.
- No new network endpoints exposed to the public internet — wrapper is only reachable via the existing Execute Workflow chain from `[Phase2-1] Message Router`.
- No new schema or RLS changes.

## Self-Check: PASSED

- `n8n/workflows/phase4-program-generator-edgefn.json` — FOUND
- `n8n/workflows/phase2-message-router.json.backup` — FOUND
- `n8n/workflows/_archived_phase2-program-generator.json` — FOUND
- `scripts/deploy-phase-4.sh` — FOUND (chmod +x applied)
- `scripts/smoke-pablo-generate.sh` — FOUND (chmod +x applied)
- Router edit: `"[Phase4] Program Generator (Edge Fn Wrapper)"` present at Execute Program Generator node — VERIFIED
- Commits `d7a34cb`, `73c12df` — present in `git log`

---

## Live deployment (2026-04-15)

Cutover executed directly against the self-hosted Supabase + n8n on molbot.

### Edge Function
- Deployed `generate-program` to `/opt/supabase/volumes/functions/generate-program/` on molbot
- Container restarted: `supabase-edge-functions-1`
- Entry split: `index.ts` (prod bootstrap with `Deno.serve`) + `handler.ts` (testable `handleRequest`) — self-hosted edge-runtime requires `Deno.serve` at top level of `index.ts`, not gated by `import.meta.main`
- `.test.ts` files pruned from deploy dir

### Handler change (committed to repo)
- Dual-auth added to `handleRequest`: accepts either a user JWT or the service_role token. For service_role calls, `user_id` is optional — if absent, it's derived from `user_profiles.user_id` by `profile_id`
- Reason: n8n wrapper calls with service_role bearer; prior behavior rejected this as `invalid_token`
- Body now supports optional `user_id` field (wrapper forwards it when available)
- 10 index.test.ts cases still green; full suite 131/0

### n8n
- Created wrapper workflow `nbTVApeXfEa1VTe9` — `[Phase4] Program Generator (Edge Fn Wrapper)` (inactive)
- Updated router `jqG9WCIrYqk9U1gm` — `Execute Program Generator` node repointed from `[Phase2-3] Program Generator` → wrapper (by id `nbTVApeXfEa1VTe9`, mode `list`). Router remains inactive (was already inactive before cutover — no change to bot traffic)
- Archived old generator `7kolITvyVvrTN9UO` — deactivated + renamed to `_archived_[Phase2-3] Program Generator`

### Live smoke test — PASSED
Two successful generations against Pablo's real profile (`d0ceef67-9443-4209-a577-e00995424c65`):

| Program ID | Gates | Sessions | Exercises | Rubric ms |
|-----------|-------|----------|-----------|-----------|
| `c4052206-...` | 14/14 | 24 | 75 | 11 390 |
| `1380d721-...` | 14/14 | 24 | 75 | 29 214 |

Active program in DB: `1380d721-1e64-44dd-a443-cf95b9624ff0` (first one archived).

Program shape: `build_muscle upper_lower 6wk`, 6 weeks × 4 sessions × ~3 exercises per session, real FK `exercise_id` from whitelist-sourced picker, all 14 hard gates passing.

### Remaining manual steps
- Activate `[Phase4] Program Generator (Edge Fn Wrapper)` in n8n UI before next bot use — intentionally left inactive for your review
- Router itself was inactive pre-cutover; if you want bot traffic to resume, activate `jqG9WCIrYqk9U1gm`
- Monitor `error_logs` over next 24h for any edge_fn_error rows

### Rollback (two-line)
```
curl -X POST -H "X-N8N-API-KEY: $N8N_API_KEY" $N8N_API_URL/api/v1/workflows/7kolITvyVvrTN9UO/activate
# + revert Execute Program Generator node via n8n UI or re-apply phase2-message-router.json.backup
```
