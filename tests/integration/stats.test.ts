// Implements: FR-STAT-001..006, FR-LEDG-006, FR-RT-004, R7, R8 — tổng kết, lịch sử, ledger của tôi, heartbeat (TC11).
import { beforeEach, describe, expect, it } from "vitest";
import { GET as list, POST as createSession } from "@/app/api/sessions/route";
import { GET as current } from "@/app/api/sessions/current/route";
import { POST as end } from "@/app/api/sessions/[id]/end/route";
import { POST as join } from "@/app/api/sessions/[id]/join/route";
import { GET as ledger } from "@/app/api/sessions/[id]/ledger/route";
import { GET as summary } from "@/app/api/sessions/[id]/summary/route";
import { POST as transfer } from "@/app/api/sessions/[id]/transfer-host/route";
import { sequenceRandom } from "@/modules/game/random";
import { rollRound as rollService } from "@/modules/round/service";
import { call, db, resetDb } from "../helpers/db";
import { balanceOf, lockRound, openRound, openTable, placeBet, seat } from "../helpers/game";
import { assertLedgerInvariants } from "../helpers/invariants";

describe("stats", () => {
  beforeEach(resetDb);

  it("tổng kết: xếp hạng theo net, podium, danh hiệu, nhà cái, lịch sử host; tạm tính khi chưa end", async () => {
    const { host, others, sessionId } = await openTable(3);
    const [a, b] = others;
    // lượt 1: Cá-Cá-Gà
    let r = await openRound(host, sessionId);
    await placeBet(a, r, "ca", 10);
    await placeBet(b, r, "tom", 10);
    await lockRound(host, r);
    await rollService(db(), host.id, r, sequenceRandom([3, 3, 2]));
    // lượt 2: Tôm-Tôm-Tôm
    r = await openRound(host, sessionId);
    await placeBet(a, r, "ca", 5);
    await placeBet(b, r, "tom", 1);
    await rollService(db(), host.id, r, sequenceRandom([5, 5, 5]));
    await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: a.id } });

    const tmp = await call(summary, "GET", "/x", { cookie: b.cookie, params: { id: sessionId } });
    expect(tmp.body.summary.provisional).toBe(true);
    await call(end, "POST", "/x", { cookie: a.cookie, params: { id: sessionId } });
    const s = (await call(summary, "GET", "/x", { cookie: b.cookie, params: { id: sessionId } })).body.summary;
    expect(s.provisional).toBe(false);
    expect(s.roundsPlayed).toBe(2);
    // a: +20 −5 = +15 · b: −10 +3 = −7 · chủ xới làm cái: −(15 − 7) = −8 (xu chỉ đổi tay, tổng giữ 300)
    expect(s.ranking.map((x: { playerId: string; net: number }) => [x.playerId, x.net])).toEqual([
      [a.id, 15],
      [b.id, -7],
      [host.id, -8],
    ]);
    expect(s.ranking.find((x: { playerId: string }) => x.playerId === host.id).bankerNet).toBe(-8);
    expect(s.podium).toHaveLength(3);
    expect(s.totals).toEqual({ players: 3, totalStarting: 300, totalCurrent: 300 });
    const titles = Object.fromEntries(s.titles.map((t: { key: string; playerId: string }) => [t.key, t.playerId]));
    expect(titles).toMatchObject({ king: a.id, shark: a.id, sponsor: host.id });
    expect(titles.banker).toBeUndefined();
    expect(s.hostTransfers.map((h: { reason: string }) => h.reason)).toEqual(["CREATE", "TRANSFER"]);
    await assertLedgerInvariants(sessionId);
  });

  it("ledger: chỉ trả giao dịch của chính người gọi", async () => {
    const { host, others, sessionId } = await openTable(2);
    const r = await openRound(host, sessionId);
    await placeBet(others[0], r, "ga", 5);
    const mine = await call(ledger, "GET", "/x", { cookie: others[0].cookie, params: { id: sessionId } });
    expect(mine.body.transactions.map((t: { type: string; amount: number }) => [t.type, t.amount])).toEqual([
      ["BET", -5],
      ["INITIAL", 100],
    ]);
    const hosts = await call(ledger, "GET", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(hosts.body.transactions).toHaveLength(1);
  });

  it("ngày mới: xới hôm qua giữ nguyên số liệu, xới hôm nay mọi người bắt đầu lại 100 xu", async () => {
    const { host, others, sessionId } = await openTable(2);
    const r = await openRound(host, sessionId);
    await placeBet(others[0], r, "ca", 10);
    await rollService(db(), host.id, r, sequenceRandom([0, 0, 0]));
    await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    // Đẩy xới vừa chơi về hôm qua.
    await db().$executeRaw`UPDATE "game_sessions" SET "game_date" = "game_date" - 1 WHERE "id" = ${sessionId}::uuid`;
    const created = await call(createSession, "POST", "/api/sessions", { cookie: others[0].cookie });
    expect(created.status).toBe(201);
    const today = created.body.snapshot;
    expect(balanceOf(today, others[0].id)).toBe(100);
    const j = await call(join, "POST", "/x", { cookie: host.cookie, params: { id: today.session.id } });
    expect(balanceOf(j.body.snapshot, host.id)).toBe(100);
    const old = await db().sessionPlayer.findFirstOrThrow({ where: { sessionId, playerId: others[0].id } });
    expect(old.balance).toBe(90);
    const history = await call(list, "GET", "/api/sessions", { cookie: host.cookie });
    expect(history.body.sessions.map((s: { id: string }) => s.id)).toEqual([today.session.id, sessionId]);
    expect(history.body.sessions[1]).toMatchObject({ status: "FINISHED", roundsPlayed: 1, players: 2 });
  });

  it("heartbeat: GET current ghi last_seen_at, throttle 10 giây", async () => {
    const p = await seat("Online", { lastSeenAt: null });
    await call(current, "GET", "/api/sessions/current", { cookie: p.cookie });
    const t1 = (await db().player.findUniqueOrThrow({ where: { id: p.id } })).lastSeenAt;
    expect(t1).not.toBeNull();
    await call(current, "GET", "/api/sessions/current", { cookie: p.cookie });
    const t2 = (await db().player.findUniqueOrThrow({ where: { id: p.id } })).lastSeenAt;
    expect(t2?.getTime()).toBe(t1?.getTime());
  });
});

describe("stats — bổ sung sau review 2026-12-24", () => {
  beforeEach(resetDb);

  it("tổng kết tạm tính: xu đang nằm trong cược chưa lắc vẫn tính là của người chơi", async () => {
    const { host, others, sessionId } = await openTable(2);
    const r = await openRound(host, sessionId);
    await placeBet(others[0], r, "ca", 10);
    const s = (await call(summary, "GET", "/x", { cookie: host.cookie, params: { id: sessionId } })).body.summary;
    expect(s.provisional).toBe(true);
    expect(s.ranking.find((x: { playerId: string }) => x.playerId === others[0].id).net).toBe(0);
    expect(s.totals).toEqual({ players: 2, totalStarting: 200, totalCurrent: 200 });
  });
});
