// Implements: FR-LEDG-001, FR-LEDG-004, R3 — module DUY NHẤT ghi `coin_transactions` và `session_players.balance`.
// Mọi hàm nhận `tx` của caller (đang giữ khoá xới) — không tự mở transaction. Số câu SQL cố định, không phụ
// thuộc số entry (settlement 200 cược vẫn 3 câu).
import { Prisma } from "@/generated/prisma/client";
import type { LedgerType } from "@/generated/prisma/enums";
import { AppError } from "@/lib/http/errors";

export type Tx = Prisma.TransactionClient;

export type LedgerEntry = {
  sessionPlayerId: string;
  type: LedgerType;
  amount: number;
  roundId?: string;
  betId?: string;
};

type AccountRow = { id: string; balance: number; session_id: string; player_id: string };

/**
 * Ghi một loạt biến động xu: khoá các dòng session_players (thứ tự id cố định, tránh deadlock), tính
 * `balance_after` tuần tự, số dư âm → INSUFFICIENT_BALANCE (caller rollback), rồi cập nhật số dư + insert ledger.
 * Trả số dư mới theo session_player.
 */
export async function applyEntries(tx: Tx, entries: readonly LedgerEntry[]): Promise<Map<string, number>> {
  if (entries.length === 0) return new Map();
  const ids = [...new Set(entries.map((e) => e.sessionPlayerId))].sort();
  const rows = await tx.$queryRaw<AccountRow[]>`
    SELECT "id", "balance", "session_id", "player_id" FROM "session_players"
    WHERE "id" = ANY(${ids}::uuid[]) ORDER BY "id" FOR UPDATE`;
  if (rows.length !== ids.length) throw new Error("ledger: session_player not found");
  const accounts = new Map(rows.map((r) => [r.id, r]));
  const balances = new Map(rows.map((r) => [r.id, r.balance]));

  const data = entries.map((e) => {
    if (!Number.isInteger(e.amount) || e.amount === 0) throw new Error("ledger: invalid amount");
    const next = (balances.get(e.sessionPlayerId) as number) + e.amount;
    if (next < 0) throw new AppError("INSUFFICIENT_BALANCE");
    balances.set(e.sessionPlayerId, next);
    const acc = accounts.get(e.sessionPlayerId) as AccountRow;
    return {
      sessionId: acc.session_id,
      sessionPlayerId: e.sessionPlayerId,
      playerId: acc.player_id,
      roundId: e.roundId ?? null,
      betId: e.betId ?? null,
      type: e.type,
      amount: e.amount,
      balanceAfter: next,
    };
  });

  const values = Prisma.join([...balances.entries()].map(([id, b]) => Prisma.sql`(${id}::uuid, ${b}::int)`));
  await tx.$executeRaw`
    UPDATE "session_players" AS sp SET "balance" = v.balance
    FROM (VALUES ${values}) AS v(id, balance) WHERE sp."id" = v.id`;
  await tx.coinTransaction.createMany({ data });
  return balances;
}

/**
 * Mở "tài khoản" của player trong xới: session_players balance 0 + ledger INITIAL +starting ⇒ balance luôn
 * bằng tổng ledger. Idempotent: đã có → trả bản ghi cũ, không cộng xu lần hai (FR-SESS-004).
 */
export async function openAccount(
  tx: Tx,
  input: { sessionId: string; playerId: string; startingBalance: number },
): Promise<{ sessionPlayerId: string; created: boolean }> {
  const existing = await tx.sessionPlayer.findUnique({
    where: { sessionId_playerId: { sessionId: input.sessionId, playerId: input.playerId } },
    select: { id: true },
  });
  if (existing) return { sessionPlayerId: existing.id, created: false };
  const sp = await tx.sessionPlayer.create({
    data: {
      sessionId: input.sessionId,
      playerId: input.playerId,
      startingBalance: input.startingBalance,
      balance: 0,
    },
    select: { id: true },
  });
  await applyEntries(tx, [{ sessionPlayerId: sp.id, type: "INITIAL", amount: input.startingBalance }]);
  return { sessionPlayerId: sp.id, created: true };
}
