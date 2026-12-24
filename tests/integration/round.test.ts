// Implements: FR-ROUND-001..006, FR-LEDG-003, R1, R5 — lượt, lắc, settlement một lần (TC01, TC04).
import { beforeEach, describe, expect, it } from "vitest";
import { GET as getRound } from "@/app/api/rounds/[id]/route";
import { GET as listRounds, POST as startRound } from "@/app/api/sessions/[id]/rounds/route";
import { sequenceRandom } from "@/modules/game/random";
import { rollRound as rollService } from "@/modules/round/service";
import { call, db, resetDb } from "../helpers/db";
import { balanceOf, lockRound, openRound, openTable, placeBet, rollRound } from "../helpers/game";
import { assertLedgerInvariants } from "../helpers/invariants";

describe("round", () => {
  beforeEach(resetDb);

  it("settlement chủ xới làm cái, xúc xắc tất định Cá-Cá-Cua (golden 06 trên DB thật)", async () => {
    const { host, others, sessionId } = await openTable(5);
    const [bo, thanh, dev, sep] = others;
    const roundId = await openRound(host, sessionId);
    await placeBet(bo, roundId, "ca", 10);
    await placeBet(thanh, roundId, "ga", 5);
    await placeBet(dev, roundId, "cua", 5);
    await placeBet(sep, roundId, "bau", 10);
    await lockRound(host, roundId);
    // ANIMALS = nai, bau, ga, ca, cua, tom → 3 = ca, 4 = cua
    const out = await rollService(db(), host.id, roundId, sequenceRandom([3, 3, 4]));
    expect(out.dice).toEqual(["ca", "ca", "cua"]);
    const sps = await db().sessionPlayer.findMany({ where: { sessionId } });
    const bal = Object.fromEntries(sps.map((s) => [s.playerId, s.balance]));
    expect([bal[bo.id], bal[thanh.id], bal[dev.id], bal[sep.id]]).toEqual([120, 95, 105, 90]);
    // Nhà cái: ăn 5 + 10, trả 20 + 5 → −10.
    expect(bal[host.id]).toBe(90);
    expect(Object.values(bal).reduce((a, b) => a + b, 0)).toBe(500);
    const view = await call(getRound, "GET", "/x", { cookie: host.cookie, params: { id: roundId } });
    expect(view.body.round).toMatchObject({ status: "SETTLED", dice: ["ca", "ca", "cua"] });
    expect(view.body.round.results.find((r: { playerId: string }) => r.playerId === bo.id)).toEqual({ playerId: bo.id, staked: 10, payout: 30, net: 20 });
    await assertLedgerInvariants(sessionId);
  });

  it("10 lệnh lắc song song → 1 bộ xúc xắc, mỗi cược thắng đúng 1 PAYOUT (TC04)", async () => {
    const { host, others, sessionId } = await openTable(3);
    const roundId = await openRound(host, sessionId);
    for (const s of others) for (const a of ["nai", "bau", "ga", "ca", "cua", "tom"]) expect((await placeBet(s, roundId, a, 5)).status).toBe(201);
    await lockRound(host, roundId);
    const res = await Promise.all(Array.from({ length: 10 }, () => rollRound(host, roundId)));
    expect(res.every((r) => r.status === 200)).toBe(true);
    expect(res.filter((r) => r.body.alreadySettled === false)).toHaveLength(1);
    const dice = new Set(res.map((r) => JSON.stringify(r.body.snapshot.round.dice)));
    expect(dice.size).toBe(1);
    const won = await db().bet.count({ where: { roundId, status: "WON" } });
    expect(await db().coinTransaction.count({ where: { roundId, type: "PAYOUT" } })).toBe(won);
    await assertLedgerInvariants(sessionId);
  });

  it("lắc thẳng từ BETTING: khoá ngầm, ghi lockedAt", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "nai", 1);
    const r = await rollRound(host, roundId);
    expect(r.body.snapshot.round.status).toBe("SETTLED");
    expect(r.body.snapshot.round.lockedAt).not.toBeNull();
    expect(r.body.snapshot.round.dice).toHaveLength(3);
  });

  it("khoá: lượt LOCKED khoá lại là no-op; lượt SETTLED → ROUND_NOT_OPEN; có lượt mở thì không mở thêm", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    const again = await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(again.body.error.code).toBe("ROUND_IN_PROGRESS");
    const v1 = (await lockRound(host, roundId)).body.snapshot.version;
    const v2 = (await lockRound(host, roundId)).body.snapshot.version;
    expect(v2).toBe(v1);
    await rollRound(host, roundId);
    expect((await lockRound(host, roundId)).body.error.code).toBe("ROUND_NOT_OPEN");
    const next = await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(next.body.snapshot.round.number).toBe(2);
  });

  it("cược sau khi khoá → ROUND_NOT_OPEN, số dư không đổi", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await lockRound(host, roundId);
    const r = await placeBet(others[0], roundId, "ca", 5);
    expect(r.body.error.code).toBe("ROUND_NOT_OPEN");
    const sp = await db().sessionPlayer.findFirstOrThrow({ where: { sessionId, playerId: others[0].id } });
    expect(sp.balance).toBe(100);
  });

  it("lắc lượt không có cược vẫn được; lịch sử lượt có tổng cược/trả", async () => {
    const { host, others, sessionId } = await openTable(2);
    const r1 = await openRound(host, sessionId);
    await rollRound(host, r1);
    const r2 = await openRound(host, sessionId);
    await placeBet(others[0], r2, "tom", 10);
    await rollRound(host, r2);
    const list = await call(listRounds, "GET", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(list.body.rounds.map((r: { number: number }) => r.number)).toEqual([2, 1]);
    expect(list.body.rounds[0]).toMatchObject({ totalStaked: 10, players: 1 });
    expect(list.body.rounds[1]).toMatchObject({ totalStaked: 0, players: 0 });
    await assertLedgerInvariants(sessionId);
  });

  it("snapshot sau lắc có results, recentRounds; không chứa field xác thực (NFR-SEC-005)", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "ga", 2);
    const r = await rollRound(host, roundId);
    const snap = r.body.snapshot;
    expect(snap.recentRounds).toEqual([{ number: 1, dice: snap.round.dice }]);
    expect(snap.session.roundsPlayed).toBe(1);
    // Người cược + nhà cái; câu trêu có cho người thua.
    expect(snap.round.results).toHaveLength(2);
    expect(snap.round.results.find((r: { banker?: boolean }) => r.banker).playerId).toBe(host.id);
    expect(Array.isArray(snap.round.taunts)).toBe(true);
    const text = JSON.stringify(snap);
    for (const forbidden of ["pinHash", "pin_hash", "scrypt", "cookie", "requestId", "password", "secret"]) {
      expect(text).not.toContain(forbidden);
    }
    expect((balanceOf(snap, host.id) as number) + (balanceOf(snap, others[0].id) as number)).toBe(200);
  });
});
