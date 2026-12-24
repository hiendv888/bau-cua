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
  // (c) Bảo toàn xu (chủ xới làm cái): tổng số dư + tổng cược đang chờ = tổng xu khởi tạo.
  const [agg] = await db().$queryRaw<{ bal: bigint | null; start: bigint | null; pending: bigint | null }[]>`
    SELECT (SELECT SUM(sp."balance") FROM "session_players" sp WHERE sp."session_id" = ${sessionId}::uuid) AS bal,
           (SELECT SUM(sp."starting_balance") FROM "session_players" sp WHERE sp."session_id" = ${sessionId}::uuid) AS start,
           (SELECT SUM(b."amount") FROM "bets" b JOIN "game_rounds" r ON r."id" = b."round_id"
              WHERE r."session_id" = ${sessionId}::uuid AND b."status" = 'PLACED') AS pending`;
  expect(Number(agg.bal ?? 0) + Number(agg.pending ?? 0)).toBe(Number(agg.start ?? 0));
  // (d) Mỗi cược WON: đúng một PAYOUT (= payout) cho người chơi + một HOST_PAYOUT (= −(payout − amount)) cho nhà cái;
  // mỗi cược LOST: đúng một HOST_COLLECT (= amount).
  const bad = await db().$queryRaw<{ id: string }[]>`
    SELECT b."id" FROM "bets" b JOIN "game_rounds" r ON r."id" = b."round_id"
    WHERE r."session_id" = ${sessionId}::uuid AND (
      (b."status" = 'WON' AND (
        (SELECT COUNT(*) FROM "coin_transactions" ct WHERE ct."bet_id" = b."id" AND ct."type" = 'PAYOUT' AND ct."amount" = b."payout") <> 1 OR
        (SELECT COUNT(*) FROM "coin_transactions" ct WHERE ct."bet_id" = b."id" AND ct."type" = 'HOST_PAYOUT' AND ct."amount" = -(b."payout" - b."amount")) <> 1))
      OR (b."status" = 'LOST' AND
        (SELECT COUNT(*) FROM "coin_transactions" ct WHERE ct."bet_id" = b."id" AND ct."type" = 'HOST_COLLECT' AND ct."amount" = b."amount") <> 1))`;
  expect(bad).toEqual([]);
}
