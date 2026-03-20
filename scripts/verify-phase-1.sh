#!/usr/bin/env bash
set -e

# verify-phase-1.sh — Phase 1 full verification suite
# Orchestrates all sub-scripts and reports overall PASS/FAIL
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/verify-phase-1.sh
# Exit code: 0 = all checks passed, 1 = one or more scripts failed

echo "=== Phase 1 Verification ==="

bash scripts/test-rls.sh && echo "[PASS] RLS/Schema" || { echo "[FAIL] RLS/Schema"; exit 1; }
bash scripts/test-exercise-seed.sh && echo "[PASS] Exercise Seed" || { echo "[FAIL] Exercise Seed"; exit 1; }
bash scripts/test-hnsw-index.sh && echo "[PASS] HNSW Index" || { echo "[FAIL] HNSW Index"; exit 1; }
bash scripts/test-hybrid-search.sh && echo "[PASS] Hybrid Search" || { echo "[FAIL] Hybrid Search"; exit 1; }
bash scripts/test-kb-search.sh && echo "[PASS] KB Search" || { echo "[FAIL] KB Search"; exit 1; }

echo "=== ALL CHECKS PASSED ==="
