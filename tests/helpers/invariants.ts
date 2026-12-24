// Implements: NFR-REL-002, FR-LEDG-004 — bất biến ledger, chạy cuối mỗi test integration game.
import { expect } from "vitest";
import { db } from "./db";

export async function assertLedgerInvariants(sessionId: string): Promise<void> {
  // (a) balance = tổng ledger; (b) không âm.
  const rows = await db().$queryRaw<{ id: string; balance: number; ledger: bigint | null }[]>`
    SELECT sp."id", sp."balance", (SELECT SUM(ct."amount") FROM "coin_transactions" ct WHERE ct."session_player_id" = sp."id") AS ledger
    FROM "session_players" sp WHERE sp."session_id" = ${sessionId}::uuid`;
  for (const r of rows) {
    expect(r.balance).toBeGreaterThanOrEqual(0);
    expect(Number(r.ledger ?? 0)).toBe(r.balance);
  }
  // (c) khi không còn cược PLACED: tổng net người chơi = tổng (payout − amount) của cược đã settlement.
  const open = await db().bet.count({ where: { round: { sessionId }, status: "PLACED" } });
  if (open === 0) {
    const [agg] = await db().$queryRaw<{ net: bigint | null; bets: bigint | null }[]>`
      SELECT (SELECT SUM(sp."balance" - sp."starting_balance") FROM "session_players" sp WHERE sp."session_id" = ${sessionId}::uuid) AS net,
             (SELECT SUM(COALESCE(b."payout", 0) - b."amount") FROM "bets" b JOIN "game_rounds" r ON r."id" = b."round_id"
                WHERE r."session_id" = ${sessionId}::uuid AND b."status" IN ('WON', 'LOST')) AS bets`;
    expect(Number(agg.net ?? 0)).toBe(Number(agg.bets ?? 0));
  }
  // (d) mỗi cược WON có đúng một PAYOUT bằng payout của cược.
  const bad = await db().$queryRaw<{ id: string }[]>`
    SELECT b."id" FROM "bets" b JOIN "game_rounds" r ON r."id" = b."round_id"
    WHERE r."session_id" = ${sessionId}::uuid AND b."status" = 'WON'
      AND (SELECT COUNT(*) FROM "coin_transactions" ct WHERE ct."bet_id" = b."id" AND ct."type" = 'PAYOUT' AND ct."amount" = b."payout") <> 1`;
  expect(bad).toEqual([]);
}
