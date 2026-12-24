// Implements: FR-BET-001, FR-BET-002, FR-BET-003, FR-BET-004, FR-BET-005, FR-BET-006, FR-BET-007, R4, R6 —
// đặt/huỷ cược dưới khoá xới: mọi kiểm tra luật và trừ xu cùng một transaction.
import "server-only";
import type { Db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/http/errors";
import { isAnimal, type Animal } from "@/modules/game/animals";
import { addStake, bankerWorstLoss, type StakeByAnimal } from "@/modules/game/banker";
import { isChip } from "@/modules/game/chips";
import { applyEntries } from "@/modules/ledger/ledger";
import type { Tx } from "@/modules/ledger/ledger";
import { withSessionLock } from "@/modules/session/lock";

export type PlaceBetInput = { roundId: string; animal: unknown; amount: unknown; requestId: string };

/** Cược đang chờ của cả lượt theo con vật + số dư nhà cái — để kiểm nhà cái trả nổi kết quả xấu nhất (FR-BET-008). */
async function bankerExposure(tx: Tx, sessionId: string, roundId: string, bankerPlayerId: string) {
  const grouped = await tx.bet.groupBy({ by: ["animal"], where: { roundId, status: "PLACED" }, _sum: { amount: true } });
  const stakes: StakeByAnimal = {};
  for (const g of grouped) stakes[g.animal as Animal] = g._sum.amount ?? 0;
  const banker = await tx.sessionPlayer.findUniqueOrThrow({
    where: { sessionId_playerId: { sessionId, playerId: bankerPlayerId } },
    select: { balance: true },
  });
  return { stakes, bankerBalance: banker.balance };
}

async function sessionOfRound(db: Db, roundId: string): Promise<string> {
  const r = await db.gameRound.findUnique({ where: { id: roundId }, select: { sessionId: true } });
  if (!r) throw new AppError("ROUND_NOT_FOUND");
  return r.sessionId;
}

export async function placeBet(db: Db, actorId: string, input: PlaceBetInput, maxBetPerRound: number) {
  if (!isAnimal(input.animal)) throw new AppError("INVALID_ANIMAL");
  if (!isChip(input.amount)) throw new AppError("INVALID_CHIP");
  const animal: Animal = input.animal;
  const amount: number = input.amount;
  const { roundId, requestId } = input;
  const sessionId = await sessionOfRound(db, roundId);

  const run = () =>
    withSessionLock(db, sessionId, async (tx, s) => {
      // Idempotency trước kiểm trạng thái: retry sau khi khoá vẫn nhận lại kết quả thành công (R6).
      const dup = await tx.bet.findUnique({
        where: { roundId_playerId_requestId: { roundId, playerId: actorId, requestId } },
        select: { id: true, animal: true, amount: true },
      });
      if (dup) {
        // Cùng key nhưng khác nội dung → không coi là retry (review spec #10).
        if (dup.animal !== animal || dup.amount !== amount) throw new AppError("IDEMPOTENCY_MISMATCH");
        return { result: { betId: dup.id, duplicate: true }, changed: false };
      }
      if (s.status === "FINISHED") throw new AppError("SESSION_FINISHED");
      const r = await tx.gameRound.findUniqueOrThrow({ where: { id: roundId }, select: { status: true, bankerPlayerId: true } });
      if (r.status !== "BETTING") throw new AppError("ROUND_NOT_OPEN");
      // Chủ xới đang làm cái — không đặt cược vào chính mình (INPUT 2026-12-24).
      if (actorId === r.bankerPlayerId) throw new AppError("HOST_CANNOT_BET");
      const sp = await tx.sessionPlayer.findUnique({
        where: { sessionId_playerId: { sessionId, playerId: actorId } },
        select: { id: true, balance: true, kickedAt: true },
      });
      if (!sp) throw new AppError("NOT_JOINED");
      if (sp.kickedAt) throw new AppError("KICKED");
      const placed = await tx.bet.aggregate({
        where: { roundId, playerId: actorId, status: "PLACED" },
        _sum: { amount: true },
      });
      if ((placed._sum.amount ?? 0) + amount > maxBetPerRound) {
        throw new AppError("ROUND_LIMIT_EXCEEDED", { limit: maxBetPerRound });
      }
      if (sp.balance < amount) throw new AppError("INSUFFICIENT_BALANCE");
      const exp = await bankerExposure(tx, sessionId, roundId, r.bankerPlayerId);
      if (bankerWorstLoss(addStake(exp.stakes, animal, amount)) > exp.bankerBalance) throw new AppError("HOST_CANNOT_COVER");
      const bet = await tx.bet.create({
        data: { roundId, sessionPlayerId: sp.id, playerId: actorId, animal, amount, requestId },
        select: { id: true },
      });
      await applyEntries(tx, [{ sessionPlayerId: sp.id, type: "BET", amount: -amount, roundId, betId: bet.id }]);
      return { result: { betId: bet.id, duplicate: false }, changed: true };
    });

  try {
    const out = await run();
    return { sessionId, version: out.version, ...out.result };
  } catch (err) {
    // Không thể xảy ra khi đã khoá xới, nhưng unique (round, player, request) vẫn là lưới cuối.
    if (isUniqueViolation(err)) {
      const out = await run();
      return { sessionId, version: out.version, ...out.result };
    }
    throw err;
  }
}

/** Huỷ cược của chính mình trong lượt BETTING — theo một con vật hoặc tất cả (FR-BET-005). */
export async function cancelBets(db: Db, actorId: string, roundId: string, animal?: unknown) {
  if (animal !== undefined && !isAnimal(animal)) throw new AppError("INVALID_ANIMAL");
  const sessionId = await sessionOfRound(db, roundId);
  const out = await withSessionLock(db, sessionId, async (tx, s) => {
    if (s.status === "FINISHED") throw new AppError("SESSION_FINISHED");
    const r = await tx.gameRound.findUniqueOrThrow({ where: { id: roundId }, select: { status: true, bankerPlayerId: true } });
    if (r.status !== "BETTING") throw new AppError("ROUND_NOT_OPEN");
    const bets = await tx.bet.findMany({
      where: { roundId, playerId: actorId, status: "PLACED", ...(animal ? { animal: animal as Animal } : {}) },
      select: { id: true, amount: true, animal: true, sessionPlayerId: true },
    });
    if (bets.length === 0) return { result: 0, changed: false };
    // Rút cược có thể làm lỗ xấu nhất của nhà cái TĂNG (cược khác không còn bù) → cũng phải kiểm.
    const exp = await bankerExposure(tx, sessionId, roundId, r.bankerPlayerId);
    let after = exp.stakes;
    for (const b of bets) after = addStake(after, b.animal as Animal, -b.amount);
    if (bankerWorstLoss(after) > exp.bankerBalance) throw new AppError("HOST_CANNOT_COVER");
    await tx.bet.updateMany({
      where: { id: { in: bets.map((b) => b.id) }, status: "PLACED" },
      data: { status: "CANCELLED", resolvedAt: new Date() },
    });
    await applyEntries(
      tx,
      bets.map((b) => ({ sessionPlayerId: b.sessionPlayerId, type: "BET_CANCEL", amount: b.amount, roundId, betId: b.id })),
    );
    return { result: bets.length, changed: true };
  });
  return { sessionId, version: out.version, cancelled: out.result };
}
