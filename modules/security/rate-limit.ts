// Implements: FR-AUTH-004, FR-PLAY-002, NFR-SEC-002 — rate limit cửa sổ cố định trên PostgreSQL
// (serverless không có bộ nhớ chung). Chỉ đếm lần thất bại.
import { createHash } from "node:crypto";
import type { Db } from "@/lib/db";

export type RateLimitRule = { limit: number; windowSec: number };
export const LOGIN_RULE: RateLimitRule = { limit: 10, windowSec: 900 };
export const PIN_RULE: RateLimitRule = { limit: 5, windowSec: 900 };

/** Khoá không chứa IP thô: sha256(ip + secret). */
export function hashedKey(prefix: string, value: string, secret: string): string {
  return `${prefix}:${createHash("sha256").update(`${value}|${secret}`).digest("hex").slice(0, 32)}`;
}

/** Số giây còn phải chờ nếu đang bị chặn, ngược lại null. */
export async function blockedFor(db: Db, key: string, rule: RateLimitRule, now = new Date()): Promise<number | null> {
  const row = await db.rateLimitBucket.findUnique({ where: { key } });
  if (!row) return null;
  const elapsed = (now.getTime() - row.windowStart.getTime()) / 1000;
  if (elapsed >= rule.windowSec || row.count < rule.limit) return null;
  return Math.max(1, Math.ceil(rule.windowSec - elapsed));
}

/** Ghi một lần thất bại (cửa sổ hết hạn → bắt đầu cửa sổ mới). */
export async function recordFailure(db: Db, key: string, rule: RateLimitRule): Promise<void> {
  await db.$executeRaw`
    INSERT INTO "rate_limit_buckets" ("key", "window_start", "count") VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "rate_limit_buckets"."window_start" < now() - make_interval(secs => ${rule.windowSec})
                     THEN 1 ELSE "rate_limit_buckets"."count" + 1 END,
      "window_start" = CASE WHEN "rate_limit_buckets"."window_start" < now() - make_interval(secs => ${rule.windowSec})
                     THEN now() ELSE "rate_limit_buckets"."window_start" END`;
}

export async function clearFailures(db: Db, key: string): Promise<void> {
  await db.rateLimitBucket.deleteMany({ where: { key } });
}
