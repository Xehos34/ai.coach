---
phase: 3
slug: mini-app-workout-loop
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-10
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (Mini App) + bash + psql (DB) + deno test (Edge Functions) |
| **Config file** | apps/miniapp/vitest.config.ts (Wave 0) · scripts/test-phase3-*.sh (Wave 0) |
| **Quick run command** | `bash scripts/test-phase3-quick.sh` |
| **Full suite command** | `bash scripts/test-phase3-full.sh` |
| **Estimated runtime** | ~45 seconds |

---

## Sampling Rate

- **After every task commit:** Run `bash scripts/test-phase3-quick.sh`
- **After every plan wave:** Run `bash scripts/test-phase3-full.sh`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| TBD     | TBD  | TBD  | TBD         | TBD       | TBD               | ❌ W0        | ⬜ pending |

*Populated by gsd-planner during plan generation. Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/test-phase3-pins.sh` — verify React/Vite/Tailwind/@telegram-apps/sdk-react version pins
- [ ] `scripts/test-phase3-quick.sh` — fast subset runner (unit tests + pin check)
- [ ] `scripts/test-phase3-full.sh` — full suite runner (unit + integration + E2E)
- [ ] `apps/miniapp/vitest.config.ts` — Vitest config for Mini App
- [ ] `apps/miniapp/src/test/setup.ts` — shared test fixtures (mock TMA SDK, initData)
- [ ] `scripts/test-recommended-weight.sh` — psql harness for `get_recommended_weight()` RPC (3-tier RPE logic)
- [ ] `scripts/test-rest-timer.sh` — psql harness for rest_timers table + pg_cron dispatcher
- [ ] `scripts/test-nl-set-parse.js` — regex parser unit tests (3 formats + bounds check)
- [ ] `scripts/test-pr-detection.sh` — e1RM calculation + strength_benchmarks persistence

*Populated further by gsd-planner based on final task breakdown.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| TMA video autoplay on real Android | WKCO-02 | WebView quirks differ per device | Open Mini App on Android Telegram, tap exercise card, confirm video loads via react-lite-youtube-embed |
| Telegram notification arrival for rest timer | WKCO-06 | Requires live Telegram delivery | Start rest timer (90s), lock phone, confirm push notification within ±5s |
| Natural-language set logging in bot chat | WKCO-04 | Requires live Telegram + n8n workflow | Send "100kg x 8 @8" to bot during active session, confirm "Logged ✓" silent reply + DB row |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
