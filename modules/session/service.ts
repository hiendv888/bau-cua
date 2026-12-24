// Implements: FR-SESS-001, FR-SESS-002, FR-SESS-003, FR-SESS-004, FR-SESS-005, FR-SESS-006, FR-SESS-007,
// FR-SESS-008, FR-SESS-009, R7, R8, R12 — vòng đời xới theo ngày và quyền host.
import "server-only";
import type { Db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/http/errors";
import { log } from "@/lib/log";
import { dateOnly, vnDate } from "@/lib/time";
import { openAccount } from "@/modules/ledger/ledger";
import { cancelOpenRound } from "@/modules/round/service";
import { assertHost, assertNotFinished, withSessionLock } from "./lock";

export type GameRules = { startingBalance: number; maxBetPerRound: number; hostClaimAfterSeconds: number };

/** Xới chưa kết thúc gần nhất; không có thì xới hôm nay (giờ VN) dù đã kết thúc; không có nữa → null. */
export async function getCurrentSessionId(db: Db, now = new Date()): Promise<string | null> {
  const unfinished = await db.gameSession.findFirst({
    where: { status: { not: "FINISHED" } },
    orderBy: { gameDate: "desc" },
    select: { id: true },
  });
  if (unfinished) return unfinished.id;
  const today = await db.gameSession.findUnique({ where: { gameDate: dateOnly(vnDate(now)) }, select: { id: true } });
  return today?.id ?? null;
}

/** Tạo xới hôm nay; người tạo là host và được join ngay (A5). */
export async function createSession(db: Db, actorId: string, rules: GameRules, now = new Date()): Promise<string> {
  const gameDate = dateOnly(vnDate(now));
  // Cùng thứ tự kiểm như đường tuần tự: còn xới chưa kết thúc được báo trước (review spec #11).
  const conflict = async (): Promise<AppError> => {
    const unfinished = await db.gameSession.findFirst({ where: { status: { not: "FINISHED" } }, select: { id: true } });
    return new AppError(unfinished ? "UNFINISHED_SESSION" : "SESSION_EXISTS_TODAY");
  };
  try {
    const id = await db.$transaction(async (tx) => {
      if (await tx.gameSession.findFirst({ where: { status: { not: "FINISHED" } }, select: { id: true } })) {
        throw new AppError("UNFINISHED_SESSION");
      }
      if (await tx.gameSession.findUnique({ where: { gameDate }, select: { id: true } })) {
        throw new AppError("SESSION_EXISTS_TODAY");
      }
      const s = await tx.gameSession.create({
        data: { gameDate, hostPlayerId: actorId, createdById: actorId },
        select: { id: true },
      });
      await openAccount(tx, { sessionId: s.id, playerId: actorId, startingBalance: rules.startingBalance });
      await tx.hostTransfer.create({ data: { sessionId: s.id, toPlayerId: actorId, reason: "CREATE" } });
      return s.id;
    });
    log.info("session.created", { sessionId: id, playerId: actorId });
    return id;
  } catch (err) {
    // Hai người cùng bấm tạo: unique game_date / "một xới chưa kết thúc" chặn người thứ hai.
    if (isUniqueViolation(err)) throw await conflict();
    throw err;
  }
}

export async function startSession(db: Db, actorId: string, sessionId: string) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    if (s.status === "ACTIVE") return { result: null, changed: false };
    await tx.gameSession.update({ where: { id: sessionId }, data: { status: "ACTIVE", startedAt: new Date() } });
    return { result: null, changed: true };
  });
  if (out.changed) log.info("session.started", { sessionId, playerId: actorId });
  return { sessionId, version: out.version, changed: out.changed };
}

/** Join idempotent: lần đầu nhận 100 xu (ledger INITIAL), lần sau trả bản ghi cũ. */
export async function joinSession(db: Db, actorId: string, sessionId: string, rules: GameRules) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    const acc = await openAccount(tx, { sessionId, playerId: actorId, startingBalance: rules.startingBalance });
    return { result: acc, changed: acc.created };
  });
  if (out.changed) log.info("session.joined", { sessionId, playerId: actorId });
  return { sessionId, version: out.version, joined: out.changed };
}

/** Host kết thúc xới; lượt đang mở bị huỷ + hoàn cược trong cùng transaction (A13). */
export async function endSession(db: Db, actorId: string, sessionId: string) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    await cancelOpenRound(tx, sessionId);
    await tx.gameSession.update({ where: { id: sessionId }, data: { status: "FINISHED", endedAt: new Date() } });
    return { result: null, changed: true };
  });
  log.info("session.ended", { sessionId, playerId: actorId });
  return { sessionId, version: out.version };
}

export async function transferHost(db: Db, actorId: string, sessionId: string, toPlayerId: string) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    if (toPlayerId === actorId) throw new AppError("INVALID_TARGET");
    const target = await tx.sessionPlayer.findUnique({
      where: { sessionId_playerId: { sessionId, playerId: toPlayerId } },
      select: { id: true },
    });
    if (!target) throw new AppError("TARGET_NOT_JOINED");
    await tx.gameSession.update({ where: { id: sessionId }, data: { hostPlayerId: toPlayerId } });
    await tx.hostTransfer.create({ data: { sessionId, fromPlayerId: actorId, toPlayerId, reason: "TRANSFER" } });
    return { result: null, changed: true };
  });
  log.info("host.transferred", { sessionId, playerId: actorId, reason: "TRANSFER" });
  return { sessionId, version: out.version };
}

/** Player đã join nhận quyền host khi host offline quá ngưỡng (FR-SESS-009, A10). */
export async function claimHost(db: Db, actorId: string, sessionId: string, rules: GameRules, now = new Date()) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    const me = await tx.sessionPlayer.findUnique({
      where: { sessionId_playerId: { sessionId, playerId: actorId } },
      select: { id: true },
    });
    if (!me) throw new AppError("NOT_JOINED");
    if (s.hostPlayerId === actorId) throw new AppError("ALREADY_HOST");
    const host = await tx.player.findUnique({ where: { id: s.hostPlayerId }, select: { lastSeenAt: true } });
    const offlineMs = host?.lastSeenAt ? now.getTime() - host.lastSeenAt.getTime() : Number.POSITIVE_INFINITY;
    if (offlineMs < rules.hostClaimAfterSeconds * 1000) throw new AppError("HOST_ONLINE");
    await tx.gameSession.update({ where: { id: sessionId }, data: { hostPlayerId: actorId } });
    await tx.hostTransfer.create({
      data: { sessionId, fromPlayerId: s.hostPlayerId, toPlayerId: actorId, reason: "CLAIM" },
    });
    return { result: null, changed: true };
  });
  log.info("host.claimed", { sessionId, playerId: actorId, reason: "CLAIM" });
  return { sessionId, version: out.version };
}
