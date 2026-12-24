// Implements: FR-SESS-001, FR-SESS-002, FR-SESS-003, FR-SESS-004, FR-SESS-005, FR-SESS-006, FR-SESS-007,
// FR-SESS-008, FR-SESS-009, R7, R8, R12 — vòng đời xới theo ngày và quyền chủ xới (= nhà cái, INPUT 2026-12-24).
import "server-only";
import type { Db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/http/errors";
import { log } from "@/lib/log";
import { dateOnly, vnDate } from "@/lib/time";
import { openAccount } from "@/modules/ledger/ledger";
import { cancelOpenRound } from "@/modules/round/service";
import { assignHost, pickNextHost, touchHost } from "./host";
import { assertHost, assertNotFinished, withSessionLock } from "./lock";

export type GameRules = {
  startingBalance: number;
  maxBetPerRound: number;
  hostIdleSeconds: number;
  minBettingSeconds: number;
  resultHoldSeconds: number;
};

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
    await touchHost(tx, sessionId);
    return { result: null, changed: true };
  });
  if (out.changed) log.info("session.started", { sessionId, playerId: actorId });
  return { sessionId, version: out.version, changed: out.changed };
}

/** Join idempotent: lần đầu nhận 100 xu (ledger INITIAL), lần sau trả bản ghi cũ. */
export async function joinSession(db: Db, actorId: string, sessionId: string, rules: GameRules) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    const kicked = await tx.sessionPlayer.findFirst({ where: { sessionId, playerId: actorId, kickedAt: { not: null } }, select: { id: true } });
    if (kicked) throw new AppError("KICKED");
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
      select: { id: true, kickedAt: true },
    });
    if (!target || target.kickedAt) throw new AppError("TARGET_NOT_JOINED");
    // Đổi nhà cái giữa lượt sẽ đổi người chịu cược đã nhận → chỉ đổi khi không có lượt đang mở.
    const open = await tx.gameRound.findFirst({ where: { sessionId, status: { in: ["BETTING", "LOCKED"] } }, select: { id: true } });
    if (open) throw new AppError("ROUND_IN_PROGRESS");
    await assignHost(tx, sessionId, actorId, toPlayerId, "TRANSFER");
    return { result: null, changed: true };
  });
  log.info("host.transferred", { sessionId, playerId: actorId, reason: "TRANSFER" });
  return { sessionId, version: out.version };
}

/**
 * Chủ xới không thao tác quá `hostIdleSeconds` (mở lượt, khoá, lắc, start) → quyền chủ xới tự chuyển cho người nhiều xu
 * nhất (FR-SESS-009). Lượt đang mở bị huỷ + hoàn cược: chủ xới mới không gánh cược mình chưa nhận. Không có xu theo
 * cron (Vercel Hobby) — gọi mỗi lần client lấy snapshot và trước lệnh của chủ xới. Trả `true` nếu đã đổi.
 */
export async function enforceHostRules(db: Db, sessionId: string, rules: GameRules, now = new Date()): Promise<boolean> {
  const s = await db.gameSession.findUnique({ where: { id: sessionId }, select: { status: true, hostActionAt: true } });
  if (!s || s.status === "FINISHED" || now.getTime() - s.hostActionAt.getTime() <= rules.hostIdleSeconds * 1000) return false;
  const out = await withSessionLock(db, sessionId, async (tx, locked) => {
    const fresh = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { hostActionAt: true } });
    if (locked.status === "FINISHED" || now.getTime() - fresh.hostActionAt.getTime() <= rules.hostIdleSeconds * 1000) {
      return { result: null as string | null, changed: false };
    }
    const next = await pickNextHost(tx, sessionId, locked.hostPlayerId, { minBalance: 1, now });
    if (!next) {
      // Không ai khác nhận được: giữ chủ xới, tính lại hạn để không khoá xới liên tục.
      await touchHost(tx, sessionId, now);
      return { result: null, changed: true };
    }
    await cancelOpenRound(tx, sessionId);
    await assignHost(tx, sessionId, locked.hostPlayerId, next, "IDLE", now);
    return { result: next, changed: true };
  });
  if (out.result) log.info("host.idle_handover", { sessionId, playerId: out.result, reason: "IDLE" });
  return out.changed;
}

/** Chủ xới mời một thành viên đã hết xu (0 xu, không còn cược chờ) ra khỏi xới (FR-SESS-012). */
export async function kickPlayer(db: Db, actorId: string, sessionId: string, targetId: string) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    if (targetId === actorId) throw new AppError("INVALID_TARGET");
    const target = await tx.sessionPlayer.findUnique({
      where: { sessionId_playerId: { sessionId, playerId: targetId } },
      select: { id: true, balance: true, kickedAt: true },
    });
    if (!target || target.kickedAt) throw new AppError("TARGET_NOT_JOINED");
    const pending = await tx.bet.count({ where: { sessionPlayerId: target.id, status: "PLACED" } });
    if (target.balance !== 0 || pending > 0) throw new AppError("TARGET_HAS_COINS");
    // Chỉ ghi cột kicked_at (không đụng balance — R3); SQL tường minh tên cột để boundary scan R3 vẫn chặt.
    await tx.$executeRaw`UPDATE "session_players" SET "kicked_at" = now() WHERE "id" = ${target.id}::uuid`;
    return { result: null, changed: true };
  });
  log.info("session.kicked", { sessionId, playerId: targetId, reason: "ZERO_BALANCE" });
  return { sessionId, version: out.version };
}
