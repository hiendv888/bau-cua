// Implements: FR-AUTH-004, FR-PLAY-002, NFR-SEC-002 — rate limit cửa sổ cố định trên PostgreSQL (serverless không
// có bộ nhớ chung). Mỗi lượt thử được GIỮ CHỖ nguyên tử (một câu upsert … RETURNING) TRƯỚC khi kiểm mật khẩu/PIN,
// nên request song song không lách được ngưỡng (review 2026-12-24 #2). Thành công thì xoá bucket.
import { createHash } from "node:crypto";
import type { Db } from "@/lib/db";

export type RateLimitRule = { limit: number; windowSec: number };
export const LOGIN_RULE: RateLimitRule = { limit: 10, windowSec: 900 };
export const PIN_RULE: RateLimitRule = { limit: 5, windowSec: 900 };

/** Khoá không chứa IP thô: sha256(ip + secret). */
export function hashedKey(prefix: string, value: string, secret: string): string {
  return `${prefix}:${createHash("sha256").update(`${value}|${secret}`).digest("hex").slice(0, 32)}`;
}

/**
 * Giữ chỗ một lượt thử. `allowed=false` khi lượt này vượt ngưỡng của cửa sổ hiện tại — caller trả 429 và KHÔNG
 * kiểm bí mật. Cửa sổ hết hạn → bắt đầu cửa sổ mới.
 */
export async function consumeAttempt(
  db: Db,
  key: string,
  rule: RateLimitRule,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const rows = await db.$queryRaw<{ count: number; window_start: Date }[]>`
    INSERT INTO "rate_limit_buckets" ("key", "window_start", "count") VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "rate_limit_buckets"."window_start" < now() - make_interval(secs => ${rule.windowSec})
                     THEN 1 ELSE "rate_limit_buckets"."count" + 1 END,
      "window_start" = CASE WHEN "rate_limit_buckets"."window_start" < now() - make_interval(secs => ${rule.windowSec})
                     THEN now() ELSE "rate_limit_buckets"."window_start" END
    RETURNING "count", "window_start"`;
  const row = rows[0];
  const elapsed = (Date.now() - row.window_start.getTime()) / 1000;
  return { allowed: row.count <= rule.limit, retryAfterSec: Math.max(1, Math.ceil(rule.windowSec - elapsed)) };
}

export async function clearAttempts(db: Db, key: string): Promise<void> {
  await db.rateLimitBucket.deleteMany({ where: { key } });
}
