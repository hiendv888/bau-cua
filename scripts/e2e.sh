#!/usr/bin/env bash
# Implements: FR-OPS-001 — `npm run e2e`: áp migration vào DB e2e riêng, build production, chạy Playwright
# (playwright.config.ts khởi động `next start`). `npm run e2e -- --project=desktop` chuyển tham số cho playwright.
# DB mặc định: Docker `bau_cua_e2e` (`npm run db:up`); CI đặt E2E_DATABASE_URL trỏ tới service Postgres của job.
set -euo pipefail

E2E_DATABASE_URL="${E2E_DATABASE_URL:-postgresql://bau_cua:bau_cua@localhost:54330/bau_cua_e2e}"
export E2E_DATABASE_URL
export DATABASE_URL="$E2E_DATABASE_URL"
export DIRECT_URL="$E2E_DATABASE_URL"

echo "e2e: prisma migrate deploy"
npx prisma migrate deploy
echo "e2e: next build"
# Build không cần secret thật; realtime tắt để e2e chạy bằng polling.
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npx next build
echo "e2e: playwright test"
npx playwright test "$@"
