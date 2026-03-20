---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-20
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Supabase CLI (`supabase test db`) + Deno test (Edge Functions) + bash verification scripts |
| **Config file** | supabase/config.toml (created in phase) |
| **Quick run command** | `supabase test db --linked` |
| **Full suite command** | `bash scripts/verify-phase-1.sh` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `supabase test db --linked`
- **After every plan wave:** Run `bash scripts/verify-phase-1.sh`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 0 | FOUN-01 | integration | `bash scripts/test-rls.sh` | ❌ W0 | ⬜ pending |
| 01-01-02 | 01 | 0 | FOUN-02 | integration | `bash scripts/test-rls.sh` | ❌ W0 | ⬜ pending |
| 01-02-01 | 02 | 1 | FOUN-01 | integration | `supabase test db --linked` | ❌ W0 | ⬜ pending |
| 01-02-02 | 02 | 1 | FOUN-02 | integration | `bash scripts/test-rls.sh` | ❌ W0 | ⬜ pending |
| 01-03-01 | 03 | 1 | FOUN-03 | integration | `deno test supabase/functions/validate-telegram/test.ts` | ❌ W0 | ⬜ pending |
| 01-03-02 | 03 | 1 | FOUN-04 | manual | Supabase dashboard check | N/A | ⬜ pending |
| 01-04-01 | 04 | 2 | EXDB-01 | integration | `bash scripts/test-exercise-seed.sh` | ❌ W0 | ⬜ pending |
| 01-04-02 | 04 | 2 | EXDB-03 | integration | `bash scripts/test-hnsw-index.sh` | ❌ W0 | ⬜ pending |
| 01-05-01 | 05 | 2 | EXDB-04 | integration | `bash scripts/test-hybrid-search.sh` | ❌ W0 | ⬜ pending |
| 01-05-02 | 05 | 2 | EXDB-04 | integration | `bash scripts/test-kb-search.sh` | ❌ W0 | ⬜ pending |
| 01-06-01 | 06 | 3 | EXDB-02 | integration | `bash scripts/test-hnsw-index.sh` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave Structure

| Wave | Plans | Description |
|------|-------|-------------|
| 0 | 01 | Test scaffold (bash validation scripts) |
| 1 | 02, 03 | Schema + RLS migrations; Telegram auth Edge Function (parallel) |
| 2 | 04, 05 | Exercise seed + DB functions; Knowledge base seed (parallel) |
| 3 | 06 | Deployment + n8n embedding workflow + HNSW verification |

---

## Wave 0 Requirements

- [ ] `scripts/verify-phase-1.sh` — full verification script
- [ ] `scripts/test-rls.sh` — RLS enforcement test (query as anon, verify empty result)
- [ ] `scripts/test-exercise-seed.sh` — verify exercise count and metadata completeness
- [ ] `scripts/test-hnsw-index.sh` — EXPLAIN ANALYZE verify index scan (not seq scan)
- [ ] `scripts/test-hybrid-search.sh` — hybrid exercise search returns relevant results
- [ ] `scripts/test-kb-search.sh` — knowledge base search returns relevant results

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Supabase Auth email/password config | FOUN-04 | Dashboard configuration | Verify in Supabase Dashboard > Auth > Providers > Email enabled |
| Telegram account linking schema | FOUN-04 | Schema design verification | Check users.telegram_id column exists and has UNIQUE constraint |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
