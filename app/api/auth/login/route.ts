// Implements: FR-AUTH-001, FR-AUTH-004, R10, R12 — đăng nhập bằng credential chung; rate limit theo IP (đã băm).
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { log } from "@/lib/log";
import { readMember, sessionCookieHeader } from "@/modules/auth/actor";
import { verifySecret } from "@/modules/auth/password";
import { LOGIN_RULE, clearAttempts, consumeAttempt, hashedKey } from "@/modules/security/rate-limit";

const bodySchema = z.object({ username: z.string().max(100), password: z.string().max(200) });

function sameText(a: string, b: string): boolean {
  const da = createHash("sha256").update(a.trim().toLowerCase()).digest();
  const db = createHash("sha256").update(b.trim().toLowerCase()).digest();
  return timingSafeEqual(da, db);
}

export const POST = withApi(async ({ req, ip }) => {
  const body = await parseJson(req, bodySchema);
  const cfg = getConfig();
  const db = getDb();
  const key = hashedKey("login", ip, cfg.sessionSecret);
  // Giữ chỗ lượt thử trước khi kiểm (chống race song song).
  const attempt = await consumeAttempt(db, key, LOGIN_RULE);
  if (!attempt.allowed) {
    log.warn("auth.login", { result: "limited" });
    throw new AppError("RATE_LIMITED", { retryAfterSec: attempt.retryAfterSec });
  }
  const userOk = sameText(body.username, cfg.sharedLogin.username);
  const passOk = await verifySecret(body.password, cfg.sharedLogin.passwordHash);
  if (!userOk || !passOk) {
    log.warn("auth.login", { result: "denied" });
    throw new AppError("INVALID_CREDENTIALS");
  }
  await clearAttempts(db, key);
  // Đăng nhập lại trên máy đã chọn nhân vật thì giữ nhân vật.
  const pid = (await readMember(req))?.playerId ?? undefined;
  log.info("auth.login", { result: "ok" });
  return jsonOk({ ok: true, hasPlayer: Boolean(pid) }, { headers: { "set-cookie": await sessionCookieHeader(pid) } });
});
