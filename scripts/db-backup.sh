#!/usr/bin/env bash
# Implements: FR-OPS-003 — sao lưu thủ công trước dịp chơi lớn (Supabase Free không có PITR). Cần pg_dump.
set -euo pipefail
URL="${DIRECT_URL:-${DATABASE_URL:?Cần DIRECT_URL hoặc DATABASE_URL}}"
mkdir -p backups
OUT="backups/bau-cua-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --dbname="$URL" --file="$OUT"
echo "Đã ghi $OUT"
