#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../mini-app"
if ! [ -d node_modules/@playwright ]; then
  npm install
  npx playwright install chromium
fi
npx playwright test --reporter=list
