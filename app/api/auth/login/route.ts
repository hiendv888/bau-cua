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
import { LOGIN_RULE, blockedFor, clearFailures, hashedKey, recordFailure } from "@/modules/security/rate-limit";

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
  const wait = await blockedFor(db, key, LOGIN_RULE);
  if (wait !== null) {
    log.warn("auth.login", { result: "limited" });
    throw new AppError("RATE_LIMITED", { retryAfterSec: wait });
  }
  const userOk = sameText(body.username, cfg.sharedLogin.username);
  const passOk = await verifySecret(body.password, cfg.sharedLogin.passwordHash);
  if (!userOk || !passOk) {
    await recordFailure(db, key, LOGIN_RULE);
    log.warn("auth.login", { result: "denied" });
    throw new AppError("INVALID_CREDENTIALS");
  }
  await clearFailures(db, key);
  // Đăng nhập lại trên máy đã chọn nhân vật thì giữ nhân vật.
  const pid = (await readMember(req))?.playerId ?? undefined;
  log.info("auth.login", { result: "ok" });
  return jsonOk({ ok: true, hasPlayer: Boolean(pid) }, { headers: { "set-cookie": await sessionCookieHeader(pid) } });
});
