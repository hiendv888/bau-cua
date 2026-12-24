// Implements: FR-AUTH-001, FR-AUTH-004, FR-AUTH-005, FR-PLAY-001, FR-PLAY-002, R10, R12 — đăng nhập: mỗi người tự
// đặt tên (= định danh người chơi), server chỉ kiểm mật khẩu chung (INPUT 2026-12-24). Rate limit theo IP (đã băm).
import { z } from "zod";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { log } from "@/lib/log";
import { sessionCookieHeader } from "@/modules/auth/actor";
import { verifySecret } from "@/modules/auth/password";
import { loginByName } from "@/modules/player/service";
import { LOGIN_RULE, clearAttempts, consumeAttempt, hashedKey } from "@/modules/security/rate-limit";

const bodySchema = z.object({ username: z.string().max(60), password: z.string().max(200) });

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
  if (!(await verifySecret(body.password, cfg.sharedPasswordHash))) {
    log.warn("auth.login", { result: "denied" });
    throw new AppError("INVALID_CREDENTIALS");
  }
  await clearAttempts(db, key);
  const { player, created } = await loginByName(db, body.username);
  log.info("auth.login", { result: created ? "created" : "ok", playerId: player.id });
  return jsonOk({ ok: true, player, created }, { headers: { "set-cookie": await sessionCookieHeader(player.id) } });
});
