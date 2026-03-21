#!/bin/bash
set -e

# test-phase2-quick.sh — Phase 2 smoke test runner (subset of unit tests)
# Runs core calculation and validation tests only.
#
# Usage: bash scripts/test-phase2-quick.sh
# Exit code: 0 = all tests passed, 1 = first failure

echo "=== Phase 2 Quick Tests ==="

node scripts/test-tdee.js && echo "[PASS] TDEE/BMR/Macro calculations" || { echo "[FAIL] TDEE/BMR/Macro calculations"; exit 1; }
node scripts/test-input-validation.js && echo "[PASS] Input validation" || { echo "[FAIL] Input validation"; exit 1; }

echo "=== Phase 2 Quick Tests PASSED ==="
