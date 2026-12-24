// Implements: FR-ROUND-001, FR-ROUND-002, FR-ROUND-003, FR-ROUND-004, FR-ROUND-005, FR-ROUND-006, FR-LEDG-003,
// FR-LEDG-005 — state machine lượt (DESIGN §3) và settlement đúng một lần (R1, R5).
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { log } from "@/lib/log";
import type { Animal } from "@/modules/game/animals";
import { rollDice } from "@/modules/game/dice";
import { settleBets } from "@/modules/game/payout";
import { cryptoRandom, type RandomSource } from "@/modules/game/random";
import { applyEntries, type LedgerEntry, type Tx } from "@/modules/ledger/ledger";
import { assertHost, assertNotFinished, withSessionLock } from "@/modules/session/lock";
import { toRoundView, type RoundView } from "./view";

const OPEN: ("BETTING" | "LOCKED")[] = ["BETTING", "LOCKED"];

async function sessionOfRound(db: Db, roundId: string): Promise<string> {
  const r = await db.gameRound.findUnique({ where: { id: roundId }, select: { sessionId: true } });
  if (!r) throw new AppError("ROUND_NOT_FOUND");
  return r.sessionId;
}

/** Host mở lượt mới trong xới ACTIVE không có lượt đang mở. */
export async function startRound(db: Db, actorId: string, sessionId: string) {
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    if (s.status !== "ACTIVE") throw new AppError("SESSION_NOT_ACTIVE");
    const open = await tx.gameRound.findFirst({ where: { sessionId, status: { in: OPEN } }, select: { id: true } });
    if (open) throw new AppError("ROUND_IN_PROGRESS");
    const last = await tx.gameRound.aggregate({ where: { sessionId }, _max: { roundNumber: true } });
    const round = await tx.gameRound.create({
      data: { sessionId, roundNumber: (last._max.roundNumber ?? 0) + 1, startedById: actorId },
      select: { id: true, roundNumber: true },
    });
    return { result: round, changed: true };
  });
  log.info("round.started", { sessionId, roundId: out.result.id, playerId: actorId, count: out.result.roundNumber });
  return { sessionId, roundId: out.result.id, version: out.version };
}

/** BETTING → LOCKED; khoá lại lượt đã LOCKED là no-op. */
export async function lockRound(db: Db, actorId: string, roundId: string) {
  const sessionId = await sessionOfRound(db, roundId);
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    const r = await tx.gameRound.findUniqueOrThrow({ where: { id: roundId }, select: { status: true } });
    if (r.status === "LOCKED") return { result: null, changed: false };
    if (r.status !== "BETTING") throw new AppError("ROUND_NOT_OPEN");
    await tx.gameRound.update({ where: { id: roundId }, data: { status: "LOCKED", lockedAt: new Date() } });
    return { result: null, changed: true };
  });
  if (out.changed) log.info("round.locked", { sessionId, roundId, playerId: actorId });
  return { sessionId, roundId, version: out.version, changed: out.changed };
}

/**
 * Lắc: sinh 3 mặt bằng CSPRNG, lưu vào lượt và trả thưởng trong CÙNG transaction (A9). Lượt đã SETTLED → trả
 * kết quả cũ, không sinh lại, không trả thưởng lần hai (R5). `rng` chỉ thay được trong test.
 */
export async function rollRound(db: Db, actorId: string, roundId: string, rng: RandomSource = cryptoRandom) {
  const sessionId = await sessionOfRound(db, roundId);
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    assertNotFinished(s);
    assertHost(s, actorId);
    const r = await tx.gameRound.findUniqueOrThrow({ where: { id: roundId }, select: { status: true, dice: true } });
    if (r.status === "SETTLED") return { result: { dice: r.dice as Animal[], alreadySettled: true }, changed: false };
    if (r.status !== "BETTING" && r.status !== "LOCKED") throw new AppError("ROUND_NOT_OPEN");

    const dice = rollDice(rng);
    const now = new Date();
    const updated = await tx.$executeRaw`
      UPDATE "game_rounds" SET "status" = 'SETTLED', "dice" = ARRAY[${dice[0]}, ${dice[1]}, ${dice[2]}]::"Animal"[],
        "locked_at" = COALESCE("locked_at", ${now}), "settled_at" = ${now}
      WHERE "id" = ${roundId}::uuid AND "status" IN ('BETTING', 'LOCKED')`;
    if (updated !== 1) throw new Error("round: conditional settle failed");
    await settleRoundBets(tx, roundId, dice, now);
    return { result: { dice: [...dice] as Animal[], alreadySettled: false }, changed: true };
  });
  if (out.changed) log.info("round.rolled", { sessionId, roundId, playerId: actorId, result: out.result.dice.join("-") });
  return { sessionId, roundId, version: out.version, ...out.result };
}

async function settleRoundBets(tx: Tx, roundId: string, dice: readonly Animal[], now: Date): Promise<void> {
  const bets = await tx.bet.findMany({
    where: { roundId, status: "PLACED" },
    select: { id: true, animal: true, amount: true, sessionPlayerId: true },
    orderBy: { createdAt: "asc" },
  });
  if (bets.length === 0) return;
  const settled = settleBets(
    bets.map((b) => ({ betId: b.id, animal: b.animal as Animal, amount: b.amount })),
    dice,
  );
  const values = Prisma.join(
    settled.map((x) => Prisma.sql`(${x.betId}::uuid, ${x.status}::"BetStatus", ${x.matchCount}::int, ${x.payout}::int)`),
  );
  await tx.$executeRaw`
    UPDATE "bets" AS b SET "status" = v.status, "match_count" = v.match_count, "payout" = v.payout, "resolved_at" = ${now}
    FROM (VALUES ${values}) AS v(id, status, match_count, payout)
    WHERE b."id" = v.id AND b."status" = 'PLACED'`;
  const byId = new Map(bets.map((b) => [b.id, b]));
  const entries: LedgerEntry[] = settled
    .filter((x) => x.payout > 0)
    .map((x) => ({
      sessionPlayerId: (byId.get(x.betId) as (typeof bets)[number]).sessionPlayerId,
      type: "PAYOUT",
      amount: x.payout,
      roundId,
      betId: x.betId,
    }));
  await applyEntries(tx, entries);
}

/**
 * Huỷ lượt đang mở của xới (khi end xới — A13): lượt → CANCELLED, cược PLACED → REFUNDED + ledger REFUND.
 * Caller đang giữ khoá xới.
 */
export async function cancelOpenRound(tx: Tx, sessionId: string): Promise<string | null> {
  const open = await tx.gameRound.findFirst({ where: { sessionId, status: { in: OPEN } }, select: { id: true } });
  if (!open) return null;
  const now = new Date();
  await tx.gameRound.update({ where: { id: open.id }, data: { status: "CANCELLED", cancelledAt: now } });
  const bets = await tx.bet.findMany({
    where: { roundId: open.id, status: "PLACED" },
    select: { id: true, amount: true, sessionPlayerId: true },
  });
  if (bets.length > 0) {
    await tx.bet.updateMany({
      where: { id: { in: bets.map((b) => b.id) }, status: "PLACED" },
      data: { status: "REFUNDED", resolvedAt: now },
    });
    await applyEntries(
      tx,
      bets.map((b) => ({ sessionPlayerId: b.sessionPlayerId, type: "REFUND", amount: b.amount, roundId: open.id, betId: b.id })),
    );
  }
  log.info("round.cancelled", { sessionId, roundId: open.id, count: bets.length });
  return open.id;
}

export async function getRound(db: Db, roundId: string): Promise<RoundView & { sessionId: string }> {
  const r = await db.gameRound.findUnique({
    where: { id: roundId },
    include: { bets: { select: { playerId: true, animal: true, amount: true, status: true, payout: true } } },
  });
  if (!r) throw new AppError("ROUND_NOT_FOUND");
  return { sessionId: r.sessionId, ...toRoundView({ ...r, dice: r.dice as Animal[] }, r.bets.map((b) => ({ ...b, animal: b.animal as Animal }))) };
}

export type RoundSummaryRow = {
  id: string;
  number: number;
  status: string;
  dice: Animal[] | null;
  settledAt: string | null;
  totalStaked: number;
  totalPayout: number;
  players: number;
};

/** Lịch sử lượt của xới, mới nhất trước (FR-ROUND-006). */
export async function listRounds(db: Db, sessionId: string): Promise<RoundSummaryRow[]> {
  const rounds = await db.gameRound.findMany({
    where: { sessionId },
    orderBy: { roundNumber: "desc" },
    include: { bets: { where: { status: { in: ["WON", "LOST"] } }, select: { playerId: true, amount: true, payout: true } } },
  });
  return rounds.map((r) => ({
    id: r.id,
    number: r.roundNumber,
    status: r.status,
    dice: r.status === "SETTLED" ? (r.dice as Animal[]) : null,
    settledAt: r.settledAt?.toISOString() ?? null,
    totalStaked: r.bets.reduce((s, b) => s + b.amount, 0),
    totalPayout: r.bets.reduce((s, b) => s + (b.payout ?? 0), 0),
    players: new Set(r.bets.map((b) => b.playerId)).size,
  }));
}
