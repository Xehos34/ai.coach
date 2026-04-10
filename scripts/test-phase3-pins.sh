#!/usr/bin/env bash
set -e

# test-phase3-pins.sh - Phase 3 Mini App dependency pin guard.
#
# Usage: bash scripts/test-phase3-pins.sh
# Exit code: 0 = pins are valid or mini-app has not been scaffolded yet.

PKG="mini-app/package.json"

if [ ! -f "$PKG" ]; then
  echo "SKIP: mini-app/package.json not found - Wave 1 creates it"
  exit 0
fi

grep -qE '"react": "\^?19' "$PKG" && {
  echo "FAIL: React 19 blocked - phase pins React 18.3.x"
  exit 1
} || true

grep -qE '"react": "\^?17' "$PKG" && {
  echo "FAIL: React 17 blocked - phase pins React 18.3.x"
  exit 1
} || true

grep -qE '"vite": "\^?[6-9]' "$PKG" && {
  echo "FAIL: Vite >=6 blocked - phase pins Vite 5.4.x"
  exit 1
} || true

grep -qE '"tailwindcss": "\^?4' "$PKG" && {
  echo "FAIL: Tailwind v4 blocked - phase pins Tailwind 3.4.x"
  exit 1
} || true

grep -qE '"@telegram-apps/sdk-react": "\^?3' "$PKG" && {
  echo "FAIL: sdk-react v3 blocked - phase pins 2.0.25 exact"
  exit 1
} || true

grep -qE '"react": "\^?18\.3' "$PKG" || {
  echo "FAIL: React 18.3.x required, not found"
  exit 1
}

grep -qE '"react-dom": "\^?18\.3' "$PKG" || {
  echo "FAIL: react-dom 18.3.x required, not found"
  exit 1
}

grep -qE '"@telegram-apps/sdk-react": "2\.0\.25"' "$PKG" || {
  echo "FAIL: @telegram-apps/sdk-react@2.0.25 exact pin required"
  exit 1
}

grep -qE '"tailwindcss": "\^?3\.4' "$PKG" || {
  echo "FAIL: tailwindcss 3.4.x required"
  exit 1
}

grep -qE '"vite": "\^?5\.4' "$PKG" || {
  echo "FAIL: vite 5.4.x required"
  exit 1
}

grep -qE '"@supabase/supabase-js": "\^?2\.' "$PKG" || {
  echo "FAIL: @supabase/supabase-js 2.x required"
  exit 1
}

grep -qE '"@tanstack/react-query": "\^?5\.' "$PKG" || {
  echo "FAIL: @tanstack/react-query 5.x required"
  exit 1
}

grep -qE '"react-router-dom": "\^?6\.' "$PKG" || {
  echo "FAIL: react-router-dom 6.x required"
  exit 1
}

echo "PASS: version pins enforced"
