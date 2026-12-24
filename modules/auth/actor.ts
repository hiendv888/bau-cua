// Implements: FR-AUTH-002, FR-AUTH-005, R7 — actor của request chỉ lấy từ cookie đã ký, không từ body/query.
import "server-only";
import { getConfig } from "@/lib/config";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { SESSION_COOKIE, newSessionPayload, readCookie, signSession, verifySession, SESSION_TTL_SECONDS } from "./session-cookie";

export type Member = { playerId: string | null; issuedAt: number };
export type PlayerActor = { playerId: string; nickname: string; avatar: string; hasPin: boolean };

export async function readMember(req: Request): Promise<Member | null> {
  const payload = await verifySession(readCookie(req.headers.get("cookie"), SESSION_COOKIE), getConfig().sessionSecret);
  return payload ? { playerId: payload.pid ?? null, issuedAt: payload.iat } : null;
}

/** Đã qua đăng nhập chung (chưa chắc chọn nhân vật). */
export async function requireMember(req: Request): Promise<Member> {
  const m = await readMember(req);
  if (!m) throw new AppError("UNAUTHENTICATED");
  return m;
}

/** Đã chọn nhân vật và nhân vật còn tồn tại. */
export async function requirePlayer(req: Request, db: Db): Promise<PlayerActor> {
  const m = await requireMember(req);
  if (!m.playerId) throw new AppError("PLAYER_REQUIRED");
  const p = await db.player.findUnique({
    where: { id: m.playerId },
    select: { id: true, nickname: true, avatar: true, pinHash: true, pinChangedAt: true },
  });
  if (!p) throw new AppError("PLAYER_REQUIRED");
  // Cookie phát trước lần đổi PIN gần nhất không còn dùng được nhân vật (review 2026-12-24 #3).
  if (p.pinChangedAt && m.issuedAt < Math.floor(p.pinChangedAt.getTime() / 1000)) throw new AppError("PLAYER_REQUIRED");
  return { playerId: p.id, nickname: p.nickname, avatar: p.avatar, hasPin: p.pinHash !== null };
}

/** Header Set-Cookie cho phiên mới (pid tuỳ chọn). */
export async function sessionCookieHeader(pid?: string): Promise<string> {
  const cfg = getConfig();
  const token = await signSession(newSessionPayload(pid), cfg.sessionSecret);
  return [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
    ...(cfg.secureCookies ? ["Secure"] : []),
  ].join("; ");
}

export function clearSessionCookieHeader(): string {
  const secure = getConfig().secureCookies;
  return [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0", ...(secure ? ["Secure"] : [])].join("; ");
}
