// Implements: FR-BET-001..007, R4, R6 — đặt/huỷ cược, idempotency, race (TC02, TC03, TC08).
import { beforeEach, describe, expect, it } from "vitest";
import { DELETE as cancel } from "@/app/api/rounds/[id]/bets/route";
import { call, db, newRequestId, resetDb } from "../helpers/db";
import { balanceOf, lockRound, openRound, openTable, placeBet, rollRound, seat, withStartingBalance } from "../helpers/game";
import { assertLedgerInvariants } from "../helpers/invariants";

describe("betting", () => {
  beforeEach(resetDb);

  it("đặt cược trừ xu ngay, snapshot có stake gộp", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    await placeBet(host, roundId, "ca", 5);
    const r = await placeBet(host, roundId, "ca", 2);
    expect(r.status).toBe(201);
    expect(balanceOf(r.body.snapshot, host.id)).toBe(93);
    expect(r.body.snapshot.round.stakes).toEqual([{ playerId: host.id, animal: "ca", amount: 7 }]);
  });

  it("mã lỗi luật cược: chip, con vật, chưa join, lượt không tồn tại", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    expect((await placeBet(host, roundId, "ca", 3)).body.error.code).toBe("INVALID_CHIP");
    expect((await placeBet(host, roundId, "ca", 2.5)).body.error.code).toBe("INVALID_CHIP");
    expect((await placeBet(host, roundId, "rong", 5)).body.error.code).toBe("INVALID_ANIMAL");
    const outsider = await seat("Ngoài");
    expect((await placeBet(outsider, roundId, "ca", 5)).body.error.code).toBe("NOT_JOINED");
    expect((await placeBet(host, crypto.randomUUID(), "ca", 5)).body.error.code).toBe("ROUND_NOT_FOUND");
    const sp = await db().sessionPlayer.findFirstOrThrow({ where: { sessionId, playerId: host.id } });
    expect(sp.balance).toBe(100);
  });

  it("trần 30 xu/lượt: 10+10+10 được, thêm 1 → ROUND_LIMIT_EXCEEDED; huỷ rồi đặt lại được", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    for (const a of ["ca", "ga", "tom"]) expect((await placeBet(host, roundId, a, 10)).status).toBe(201);
    expect((await placeBet(host, roundId, "nai", 1)).body.error.code).toBe("ROUND_LIMIT_EXCEEDED");
    await call(cancel, "DELETE", `/x?animal=ca`, { cookie: host.cookie, params: { id: roundId } });
    expect((await placeBet(host, roundId, "nai", 10)).status).toBe(201);
  });

  it("không cược quá số dư: còn 4 xu, chip 5 → INSUFFICIENT_BALANCE, số dư giữ nguyên", async () => {
    const { host, sessionId } = await withStartingBalance(4, () => openTable(1));
    const roundId = await openRound(host, sessionId);
    expect((await placeBet(host, roundId, "cua", 5)).body.error.code).toBe("INSUFFICIENT_BALANCE");
    expect((await placeBet(host, roundId, "cua", 2)).status).toBe(201);
    expect((await placeBet(host, roundId, "cua", 2)).status).toBe(201);
    expect((await placeBet(host, roundId, "cua", 1)).body.error.code).toBe("INSUFFICIENT_BALANCE");
    await rollRound(host, roundId);
    await assertLedgerInvariants(sessionId);
  });

  it("cùng requestId gửi 2 lần (double-click) → 1 cược, trừ xu 1 lần (TC02)", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    const rid = newRequestId();
    const [a, b] = await Promise.all([placeBet(host, roundId, "ca", 10, rid), placeBet(host, roundId, "ca", 10, rid)]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(await db().bet.count({ where: { roundId } })).toBe(1);
    const sp = await db().sessionPlayer.findFirstOrThrow({ where: { sessionId, playerId: host.id } });
    expect(sp.balance).toBe(90);
    // retry sau khi khoá vẫn nhận lại kết quả thành công
    await lockRound(host, roundId);
    const retry = await placeBet(host, roundId, "ca", 10, rid);
    expect(retry.status).toBe(200);
    expect(retry.body.duplicate).toBe(true);
  });

  it("3 cược 5 xu song song khi chỉ có 10 xu → đúng 2 thành công, số dư 0 (TC03)", async () => {
    const { host, sessionId } = await withStartingBalance(10, () => openTable(1));
    const roundId = await openRound(host, sessionId);
    const res = await Promise.all([1, 2, 3].map(() => placeBet(host, roundId, "ca", 5)));
    expect(res.filter((r) => r.status === 201)).toHaveLength(2);
    expect(res.filter((r) => r.status === 409).map((r) => r.body.error.code)).toEqual(["INSUFFICIENT_BALANCE"]);
    const sp = await db().sessionPlayer.findFirstOrThrow({ where: { sessionId, playerId: host.id } });
    expect(sp.balance).toBe(0);
    await rollRound(host, roundId);
    await assertLedgerInvariants(sessionId);
  });

  it("trần lượt dưới tải song song: 5 cược 10 xu cùng lúc → đúng 3 thành công", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    const res = await Promise.all([1, 2, 3, 4, 5].map(() => placeBet(host, roundId, "bau", 10)));
    expect(res.filter((r) => r.status === 201)).toHaveLength(3);
    expect(new Set(res.filter((r) => r.status === 409).map((r) => r.body.error.code))).toEqual(new Set(["ROUND_LIMIT_EXCEEDED"]));
  });

  it("20 người cược song song + khoá chen giữa: mọi cược được chấp nhận đều được settlement (FR-BET-007)", async () => {
    const { host, others, sessionId } = await openTable(20);
    const roundId = await openRound(host, sessionId);
    const bets = others.map((o, i) => placeBet(o, roundId, ["nai", "bau", "ga", "ca", "cua", "tom"][i % 6], 5));
    const lock = lockRound(host, roundId);
    await Promise.all([...bets, lock]);
    await rollRound(host, roundId);
    expect(await db().bet.count({ where: { roundId, status: "PLACED" } })).toBe(0);
    await assertLedgerInvariants(sessionId);
  });

  it("huỷ cược theo con vật và tất cả; sau khoá không huỷ được", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    await placeBet(host, roundId, "ca", 5);
    await placeBet(host, roundId, "ca", 2);
    await placeBet(host, roundId, "ga", 1);
    const c1 = await call(cancel, "DELETE", "/x?animal=ca", { cookie: host.cookie, params: { id: roundId } });
    expect(c1.body.cancelled).toBe(2);
    expect(balanceOf(c1.body.snapshot, host.id)).toBe(99);
    const c2 = await call(cancel, "DELETE", "/x", { cookie: host.cookie, params: { id: roundId } });
    expect(c2.body.cancelled).toBe(1);
    expect(balanceOf(c2.body.snapshot, host.id)).toBe(100);
    const c3 = await call(cancel, "DELETE", "/x", { cookie: host.cookie, params: { id: roundId } });
    expect(c3.body.cancelled).toBe(0);
    await placeBet(host, roundId, "tom", 5);
    await lockRound(host, roundId);
    expect((await call(cancel, "DELETE", "/x", { cookie: host.cookie, params: { id: roundId } })).body.error.code).toBe("ROUND_NOT_OPEN");
    expect(await db().coinTransaction.count({ where: { type: "BET_CANCEL" } })).toBe(3);
  });

  it("chỉ huỷ được cược của chính mình", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "ca", 5);
    const r = await call(cancel, "DELETE", "/x", { cookie: host.cookie, params: { id: roundId } });
    expect(r.body.cancelled).toBe(0);
    expect(balanceOf(r.body.snapshot, others[0].id)).toBe(95);
  });
});

describe("betting — bổ sung sau review 2026-12-24", () => {
  beforeEach(resetDb);

  it("cùng requestId nhưng khác con vật/số xu → IDEMPOTENCY_MISMATCH, không tạo cược", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    const rid = newRequestId();
    await placeBet(host, roundId, "ca", 5, rid);
    expect((await placeBet(host, roundId, "ga", 5, rid)).body.error.code).toBe("IDEMPOTENCY_MISMATCH");
    expect((await placeBet(host, roundId, "ca", 10, rid)).body.error.code).toBe("IDEMPOTENCY_MISMATCH");
    expect(await db().bet.count({ where: { roundId } })).toBe(1);
  });
});
