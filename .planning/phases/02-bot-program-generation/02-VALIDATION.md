---
phase: 2
slug: bot-program-generation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-21
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | bash scripts + n8n execution testing |
| **Config file** | none — Wave 0 creates test scripts |
| **Quick run command** | `bash scripts/test-phase2-quick.sh` |
| **Full suite command** | `bash scripts/test-phase2-full.sh` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `bash scripts/test-phase2-quick.sh`
- **After every plan wave:** Run `bash scripts/test-phase2-full.sh`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | TGBT-01 | integration | `bash scripts/test-webhook-router.sh` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 1 | ONBR-01 | integration | `bash scripts/test-onboarding.sh` | ❌ W0 | ⬜ pending |
| 02-03-01 | 03 | 2 | WKPR-01 | integration | `bash scripts/test-program-gen.sh` | ❌ W0 | ⬜ pending |
| 02-04-01 | 04 | 1 | AUTO-04, AUTO-05 | integration | `bash scripts/test-error-cost.sh` | ❌ W0 | ⬜ pending |
| 02-05-01 | 05 | 1 | ERRH-01, ERRH-02 | integration | `bash scripts/test-error-handling.sh` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/test-phase2-quick.sh` — smoke test for webhook + basic routing
- [ ] `scripts/test-phase2-full.sh` — full integration test suite
- [ ] `scripts/test-webhook-router.sh` — test message routing by intent
- [ ] `scripts/test-onboarding.sh` — test onboarding flow state machine
- [ ] `scripts/test-program-gen.sh` — test program generation + exercise ID validation
- [ ] `scripts/test-error-cost.sh` — test error trigger + cost logging
- [ ] `scripts/test-error-handling.sh` — test retry logic + user-facing errors

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Onboarding inline keyboards render correctly | ONBR-01 | Telegram UI rendering | Send /start to bot, verify keyboard buttons appear correctly |
| Program overview message formatting | WKPR-01 | Telegram message layout | Complete onboarding, verify program summary is readable |
| Bot pushback on bad ideas | CONTEXT | Conversational AI behavior | Ask for 7-day training, verify bot pushes back |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
