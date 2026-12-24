// Implements: FR-LEDG-002, FR-LEDG-004, FR-SESS-002, FR-ROUND-001, R3, R4, R8 — ràng buộc ở tầng DB (TC06).
import { beforeEach, describe, expect, it } from "vitest";
import { createPlayer, db, resetDb } from "../helpers/db";

async function seedSession() {
  const p = await createPlayer();
  const s = await db().gameSession.create({
    data: { gameDate: new Date("2026-12-24T00:00:00Z"), hostPlayerId: p.id, createdById: p.id, status: "ACTIVE" },
  });
  const sp = await db().sessionPlayer.create({ data: { sessionId: s.id, playerId: p.id, startingBalance: 100, balance: 100 } });
  await db().coinTransaction.create({
    data: { sessionId: s.id, sessionPlayerId: sp.id, playerId: p.id, type: "INITIAL", amount: 100, balanceAfter: 100 },
  });
  return { p, s, sp };
}

describe("schema constraints", () => {
  beforeEach(resetDb);

  it("ledger không UPDATE/DELETE được (trigger)", async () => {
    await seedSession();
    await expect(db().$executeRawUnsafe(`UPDATE "coin_transactions" SET "amount" = 999`)).rejects.toThrow();
    await expect(db().$executeRawUnsafe(`DELETE FROM "coin_transactions"`)).rejects.toThrow();
    expect(await db().coinTransaction.count()).toBe(1);
  });

  it("số dư âm bị CHECK chặn", async () => {
    const { sp } = await seedSession();
    await expect(db().$executeRawUnsafe(`UPDATE "session_players" SET "balance" = -1 WHERE "id" = '${sp.id}'`)).rejects.toThrow();
  });

  it("chip ngoài 1/2/5/10 bị CHECK chặn", async () => {
    const { p, s, sp } = await seedSession();
    const r = await db().gameRound.create({ data: { sessionId: s.id, roundNumber: 1, startedById: p.id, bankerPlayerId: p.id } });
    await expect(
      db().bet.create({
        data: { roundId: r.id, sessionPlayerId: sp.id, playerId: p.id, animal: "ca", amount: 3, requestId: crypto.randomUUID() },
      }),
    ).rejects.toThrow();
  });

  it("tối đa một xới chưa kết thúc; tối đa một lượt mở mỗi xới", async () => {
    const { p, s } = await seedSession();
    await expect(
      db().gameSession.create({ data: { gameDate: new Date("2026-12-25T00:00:00Z"), hostPlayerId: p.id, createdById: p.id } }),
    ).rejects.toThrow();
    await db().gameRound.create({ data: { sessionId: s.id, roundNumber: 1, startedById: p.id, bankerPlayerId: p.id } });
    await expect(db().gameRound.create({ data: { sessionId: s.id, roundNumber: 2, startedById: p.id, bankerPlayerId: p.id } })).rejects.toThrow();
  });

  it("lượt SETTLED phải có đủ 3 mặt", async () => {
    const { p, s } = await seedSession();
    await expect(
      db().gameRound.create({ data: { sessionId: s.id, roundNumber: 1, startedById: p.id, bankerPlayerId: p.id, status: "SETTLED", dice: ["ca"] } }),
    ).rejects.toThrow();
  });

  it("role anon/authenticated không đọc được bảng (Supabase Data API bị khoá)", async () => {
    const rows = await db().$queryRaw<{ ok: boolean }[]>`
      SELECT has_table_privilege('anon', 'players', 'SELECT') OR has_table_privilege('authenticated', 'coin_transactions', 'SELECT') AS ok`;
    expect(rows[0].ok).toBe(false);
  });
});

describe("schema hardening (review 2026-12-24)", () => {
  beforeEach(resetDb);

  it("lượt SETTLED với dice NULL bị chặn (NOT NULL)", async () => {
    const { p, s } = await seedSession();
    await expect(
      db().$executeRawUnsafe(
        `INSERT INTO "game_rounds" ("id","session_id","round_number","status","dice","started_by_id","banker_player_id") VALUES (gen_random_uuid(), '${s.id}', 1, 'SETTLED', NULL, '${p.id}', '${p.id}')`,
      ),
    ).rejects.toThrow();
  });

  it("xới FINISHED: DB từ chối thêm lượt / cược / giao dịch", async () => {
    const { p, s, sp } = await seedSession();
    const r = await db().gameRound.create({ data: { sessionId: s.id, roundNumber: 1, startedById: p.id, bankerPlayerId: p.id } });
    await db().gameSession.update({ where: { id: s.id }, data: { status: "FINISHED" } });
    await expect(db().gameRound.create({ data: { sessionId: s.id, roundNumber: 2, startedById: p.id, bankerPlayerId: p.id } })).rejects.toThrow();
    await expect(
      db().bet.create({ data: { roundId: r.id, sessionPlayerId: sp.id, playerId: p.id, animal: "ca", amount: 5, requestId: crypto.randomUUID() } }),
    ).rejects.toThrow();
  });

  it("sửa số dư lệch tổng ledger → commit bị từ chối", async () => {
    const { sp } = await seedSession();
    await expect(db().$executeRawUnsafe(`UPDATE "session_players" SET "balance" = 150 WHERE "id" = '${sp.id}'`)).rejects.toThrow();
    expect((await db().sessionPlayer.findUniqueOrThrow({ where: { id: sp.id } })).balance).toBe(100);
  });
});
