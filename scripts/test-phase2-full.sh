#!/bin/bash
set -e

# test-phase2-full.sh — Phase 2 full test runner
# Runs all Phase 2 unit test scripts in sequence.
#
# Usage: bash scripts/test-phase2-full.sh
# Exit code: 0 = all tests passed, 1 = first failure

echo "=== Phase 2 Full Tests ==="

node scripts/test-tdee.js && echo "[PASS] TDEE/BMR/Macro calculations" || { echo "[FAIL] TDEE/BMR/Macro calculations"; exit 1; }
node scripts/test-input-validation.js && echo "[PASS] Input validation" || { echo "[FAIL] Input validation"; exit 1; }
node scripts/test-volume-validator.js && echo "[PASS] MEV/MRV volume validator" || { echo "[FAIL] MEV/MRV volume validator"; exit 1; }

echo "=== Phase 2 Full Tests PASSED ==="
