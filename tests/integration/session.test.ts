// Implements: FR-SESS-001..009, R7, R8 — vòng đời xới, quyền host (TC05, TC07, TC08, TC10).
import { beforeEach, describe, expect, it } from "vitest";
import { GET as list, POST as createSession } from "@/app/api/sessions/route";
import { GET as current } from "@/app/api/sessions/current/route";
import { POST as join } from "@/app/api/sessions/[id]/join/route";
import { POST as start } from "@/app/api/sessions/[id]/start/route";
import { POST as end } from "@/app/api/sessions/[id]/end/route";
import { POST as transfer } from "@/app/api/sessions/[id]/transfer-host/route";
import { POST as kick } from "@/app/api/sessions/[id]/kick/route";
import { enforceHostRules } from "@/modules/session/service";
import { gameRules } from "@/lib/http/game";
import { POST as startRound } from "@/app/api/sessions/[id]/rounds/route";
import { vnDate } from "@/lib/time";
import { call, db, resetDb } from "../helpers/db";
import { balanceOf, lockRound, openRound, openTable, placeBet, rollRound, seat, withStartingBalance } from "../helpers/game";
import { assertLedgerInvariants } from "../helpers/invariants";

describe("session", () => {
  beforeEach(resetDb);

  it("tạo xới: người tạo là host, có 100 xu, trạng thái WAITING, ngày theo giờ VN", async () => {
    const host = await seat("Chủ");
    const r = await call(createSession, "POST", "/api/sessions", { cookie: host.cookie });
    expect(r.status).toBe(201);
    const snap = r.body.snapshot;
    expect(snap.session).toMatchObject({ status: "WAITING", hostPlayerId: host.id, gameDate: vnDate() });
    expect(balanceOf(snap, host.id)).toBe(100);
    const transfers = await db().hostTransfer.findMany();
    expect(transfers).toMatchObject([{ reason: "CREATE", toPlayerId: host.id, fromPlayerId: null }]);
  });

  it("hai người cùng tạo xới đồng thời → đúng một xới, người kia 409", async () => {
    const [a, b] = [await seat("A A"), await seat("B B")];
    const res = await Promise.all([a, b].map((s) => call(createSession, "POST", "/api/sessions", { cookie: s.cookie })));
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await db().gameSession.count()).toBe(1);
  });

  it("còn xới chưa kết thúc → UNFINISHED_SESSION; hôm nay đã có xới kết thúc → SESSION_EXISTS_TODAY", async () => {
    const { host, sessionId } = await openTable(1);
    expect((await call(createSession, "POST", "/api/sessions", { cookie: host.cookie })).body.error.code).toBe("UNFINISHED_SESSION");
    await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect((await call(createSession, "POST", "/api/sessions", { cookie: host.cookie })).body.error.code).toBe("SESSION_EXISTS_TODAY");
  });

  it("join idempotent: join lần hai không cộng thêm xu", async () => {
    const { others, sessionId } = await openTable(2);
    const r = await call(join, "POST", "/x", { cookie: others[0].cookie, params: { id: sessionId } });
    expect(balanceOf(r.body.snapshot, others[0].id)).toBe(100);
    expect(await db().coinTransaction.count({ where: { playerId: others[0].id, type: "INITIAL" } })).toBe(1);
  });

  it("player thường gọi API host → 403 NOT_HOST (start, end, mở lượt, chuyển host, khoá, lắc)", async () => {
    const { host, others, sessionId } = await openTable(2);
    const guest = others[0];
    const roundId = await openRound(host, sessionId);
    const results = [
      await call(start, "POST", "/x", { cookie: guest.cookie, params: { id: sessionId } }),
      await call(end, "POST", "/x", { cookie: guest.cookie, params: { id: sessionId } }),
      await call(transfer, "POST", "/x", { cookie: guest.cookie, params: { id: sessionId }, body: { toPlayerId: guest.id } }),
      await lockRound(guest, roundId),
      await rollRound(guest, roundId),
    ];
    for (const r of results) expect(r.body.error.code).toBe("NOT_HOST");
    await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    const s2 = await call(startRound, "POST", "/x", { cookie: guest.cookie, params: { id: sessionId } });
    expect(s2.body.error.code).toBe("SESSION_FINISHED");
  });

  it("join giữa chừng: người mới nhận 100 xu và cược được lượt đang mở", async () => {
    const { host, sessionId } = await openTable(1);
    const roundId = await openRound(host, sessionId);
    const late = await seat("Đến Muộn");
    await call(join, "POST", "/x", { cookie: late.cookie, params: { id: sessionId } });
    const b = await placeBet(late, roundId, "ca", 5);
    expect(b.status).toBe(201);
    expect(balanceOf(b.body.snapshot, late.id)).toBe(95);
  });

  it("chuyển host: chỉ cho người đã join, không cho chính mình; host mới điều khiển được", async () => {
    const { host, others, sessionId } = await openTable(2);
    const outsider = await seat("Người Ngoài");
    expect((await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: outsider.id } })).body.error.code).toBe("TARGET_NOT_JOINED");
    expect((await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: host.id } })).body.error.code).toBe("INVALID_TARGET");
    const ok = await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: others[0].id } });
    expect(ok.body.snapshot.session.hostPlayerId).toBe(others[0].id);
    expect((await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } })).body.error.code).toBe("NOT_HOST");
    expect((await call(startRound, "POST", "/x", { cookie: others[0].cookie, params: { id: sessionId } })).status).toBe(201);
  });

  it("end xới khi lượt đang BETTING → lượt CANCELLED, hoàn đủ cược, xới không nhận lệnh ghi (TC07)", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "cua", 10);
    const r = await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(r.body.snapshot.session.status).toBe("FINISHED");
    expect(r.body.snapshot.round.status).toBe("CANCELLED");
    expect(balanceOf(r.body.snapshot, others[0].id)).toBe(100);
    expect(balanceOf(r.body.snapshot, host.id)).toBe(100);
    expect(await db().coinTransaction.count({ where: { type: "REFUND" } })).toBe(1);
    expect((await placeBet(others[0], roundId, "cua", 1)).body.error.code).toBe("SESSION_FINISHED");
    expect((await call(join, "POST", "/x", { cookie: (await seat("Muộn Quá")).cookie, params: { id: sessionId } })).body.error.code).toBe("SESSION_FINISHED");
    await assertLedgerInvariants(sessionId);
  });

  it("current: không có xới → null; có xới → snapshot + me.joined; lịch sử liệt kê xới", async () => {
    const lone = await seat("Một Mình");
    expect((await call(current, "GET", "/api/sessions/current", { cookie: lone.cookie })).body).toMatchObject({ snapshot: null, me: { joined: false } });
    const { host, sessionId } = await openTable(1);
    const r = await call(current, "GET", "/api/sessions/current", { cookie: host.cookie });
    expect(r.body.snapshot.session.id).toBe(sessionId);
    expect(r.body.me).toMatchObject({ playerId: host.id, joined: true });
    expect((await call(current, "GET", "/api/sessions/current", { cookie: lone.cookie })).body.me.joined).toBe(false);
    const h = await call(list, "GET", "/api/sessions", { cookie: host.cookie });
    expect(h.body.sessions).toMatchObject([{ id: sessionId, status: "ACTIVE", players: 1 }]);
  });

  it("xới chưa start: mở lượt → SESSION_NOT_ACTIVE", async () => {
    const host = await seat("Chủ");
    const s = await call(createSession, "POST", "/api/sessions", { cookie: host.cookie });
    const r = await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: s.body.snapshot.session.id } });
    expect(r.body.error.code).toBe("SESSION_NOT_ACTIVE");
  });

  it("id xới sai định dạng → 404", async () => {
    const host = await seat("Chủ");
    expect((await call(join, "POST", "/x", { cookie: host.cookie, params: { id: "abc" } })).status).toBe(404);
    expect((await call(join, "POST", "/x", { cookie: host.cookie, params: { id: crypto.randomUUID() } })).status).toBe(404);
  });

  it("settlement giữ bất biến sau nhiều lượt", async () => {
    const { host, others, sessionId } = await openTable(3);
    for (let i = 0; i < 4; i++) {
      const roundId = await openRound(host, sessionId);
      await placeBet(others[0], roundId, "tom", 2);
      await placeBet(others[1], roundId, "ga", 10);
      await lockRound(host, roundId);
      expect((await rollRound(host, roundId)).status).toBe(200);
    }
    await assertLedgerInvariants(sessionId);
  });
});

describe("session — bổ sung sau review 2026-12-24", () => {
  beforeEach(resetDb);

  it("xới hôm qua còn ACTIVE sau nửa đêm vẫn là xới hiện tại và chặn tạo xới mới (FR-SESS-001)", async () => {
    const { host, sessionId } = await openTable(1);
    await db().$executeRaw`UPDATE "game_sessions" SET "game_date" = "game_date" - 1 WHERE "id" = ${sessionId}::uuid`;
    const cur = await call(current, "GET", "/api/sessions/current", { cookie: host.cookie });
    expect(cur.body.snapshot.session.id).toBe(sessionId);
    expect((await call(createSession, "POST", "/api/sessions", { cookie: host.cookie })).body.error.code).toBe("UNFINISHED_SESSION");
  });

  it("end xới khi lượt đang LOCKED → CANCELLED + hoàn cược", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "tom", 10);
    await lockRound(host, roundId);
    const r = await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(r.body.snapshot.round.status).toBe("CANCELLED");
    expect(balanceOf(r.body.snapshot, others[0].id)).toBe(100);
    await assertLedgerInvariants(sessionId);
  });

  it("chuyển host chạy song song với lắc → tuần tự hoá, settlement đúng một lần", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "ca", 5);
    const [t, r] = await Promise.all([
      call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: others[0].id } }),
      rollRound(host, roundId),
    ]);
    // Tuần tự hoá: lắc trước → chuyển được (200); chuyển trước → bị chặn vì lượt đang mở (ROUND_IN_PROGRESS), lắc 200.
    expect(r.status).toBe(200);
    expect([200, 409]).toContain(t.status);
    if (t.status === 409) expect(t.body.error.code).toBe("ROUND_IN_PROGRESS");
    await assertLedgerInvariants(sessionId);
  });

  it("snapshot có ranking do server tính (net → số dư → join sớm)", async () => {
    const { host, others, sessionId } = await openTable(3);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[1], roundId, "ca", 10);
    const r = await call(current, "GET", "/api/sessions/current", { cookie: host.cookie });
    // others[1] đang có 10 xu trong cược chưa lắc → số dư 90 → xếp cuối.
    expect(r.body.snapshot.ranking).toEqual([host.id, others[0].id, others[1].id]);
    expect(r.body.online.length).toBeGreaterThan(0);
  });
});

describe("chủ xới làm cái: chuyển quyền thủ công/tự động, mời người hết xu ra (INPUT 2026-12-24)", () => {
  beforeEach(resetDb);

  it("chuyển chủ xới thủ công bị chặn khi lượt đang mở; lắc xong thì chuyển được", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    const t1 = await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: others[0].id } });
    expect(t1.body.error.code).toBe("ROUND_IN_PROGRESS");
    await rollRound(host, roundId);
    const t2 = await call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: others[0].id } });
    expect(t2.body.snapshot.session.hostPlayerId).toBe(others[0].id);
  });

  it("2 phút không thao tác → quyền chủ xới tự chuyển cho người nhiều xu nhất; lượt đang mở bị huỷ + hoàn cược", async () => {
    const { host, others, sessionId } = await openTable(3);
    const [poor, rich] = others;
    // Lượt 1: người nghèo thua 10 (xúc xắc tất định không chứa Tôm).
    const r1 = await openRound(host, sessionId);
    await placeBet(poor, r1, "tom", 10);
    const { rollRound: rollService } = await import("@/modules/round/service");
    const { sequenceRandom } = await import("@/modules/game/random");
    await rollService(db(), host.id, r1, sequenceRandom([0, 1, 2]));
    // Lượt 2 đang mở với một cược, rồi chủ xới im lặng quá hạn.
    const r2 = await openRound(host, sessionId);
    await placeBet(rich, r2, "ca", 5);
    await db().$executeRaw`UPDATE "game_sessions" SET "host_action_at" = now() - interval '121 seconds' WHERE "id" = ${sessionId}::uuid`;
    const cur = await call(current, "GET", "/api/sessions/current", { cookie: poor.cookie });
    expect(cur.body.snapshot.session.hostPlayerId).toBe(rich.id);
    expect(cur.body.snapshot.round.status).toBe("CANCELLED");
    expect(balanceOf(cur.body.snapshot, rich.id)).toBe(100);
    expect(await db().hostTransfer.count({ where: { reason: "IDLE" } })).toBe(1);
    // Chủ xới cũ hết quyền.
    expect((await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } })).body.error.code).toBe("NOT_HOST");
    await assertLedgerInvariants(sessionId);
  });

  it("chưa quá hạn hoặc không còn ai khác có xu → không chuyển", async () => {
    const { sessionId } = await openTable(1);
    expect(await enforceHostRules(db(), sessionId, gameRules())).toBe(false);
    await db().$executeRaw`UPDATE "game_sessions" SET "host_action_at" = now() - interval '200 seconds' WHERE "id" = ${sessionId}::uuid`;
    await enforceHostRules(db(), sessionId, gameRules());
    expect(await db().hostTransfer.count({ where: { reason: "IDLE" } })).toBe(0);
  });

  it("chủ xới về 0 xu sau khi trả thưởng → tự chuyển cho người nhiều xu nhất", async () => {
    const { host, sessionId } = await withStartingBalance(30, () => openTable(1));
    const g = await seat("Khách Sộp");
    await call(join, "POST", "/x", { cookie: g.cookie, params: { id: sessionId } });
    const roundId = await openRound(host, sessionId);
    await placeBet(g, roundId, "ca", 10);
    const { rollRound: rollService } = await import("@/modules/round/service");
    const { sequenceRandom } = await import("@/modules/game/random");
    await rollService(db(), host.id, roundId, sequenceRandom([3, 3, 3])); // Cá-Cá-Cá: nhà cái trả 30
    const s = await db().gameSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(s.hostPlayerId).toBe(g.id);
    expect(await db().hostTransfer.count({ where: { reason: "ZERO_BALANCE" } })).toBe(1);
    await assertLedgerInvariants(sessionId);
  });

  it("mời người hết xu ra: chỉ chủ xới, chỉ người 0 xu không còn cược chờ; người bị mời ra không cược/join lại được", async () => {
    const { host, others, sessionId } = await openTable(3);
    const [broke, other] = others;
    await withStartingBalance(5, async () => {
      const late = await seat("Cháy Túi");
      await call(join, "POST", "/x", { cookie: late.cookie, params: { id: sessionId } });
      const roundId = await openRound(host, sessionId);
      await placeBet(late, roundId, "tom", 5);
      // Còn cược chờ → chưa mời ra được.
      expect((await call(kick, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { playerId: late.id } })).body.error.code).toBe("TARGET_HAS_COINS");
      const { rollRound: rollService } = await import("@/modules/round/service");
      const { sequenceRandom } = await import("@/modules/game/random");
      await rollService(db(), host.id, roundId, sequenceRandom([0, 1, 2])); // không có Tôm → thua sạch
      expect((await call(kick, "POST", "/x", { cookie: other.cookie, params: { id: sessionId }, body: { playerId: late.id } })).body.error.code).toBe("NOT_HOST");
      expect((await call(kick, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { playerId: broke.id } })).body.error.code).toBe("TARGET_HAS_COINS");
      const k = await call(kick, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { playerId: late.id } });
      expect(k.status).toBe(200);
      expect(k.body.snapshot.players.some((p: { playerId: string }) => p.playerId === late.id)).toBe(false);
      expect((await call(join, "POST", "/x", { cookie: late.cookie, params: { id: sessionId } })).body.error.code).toBe("KICKED");
      const cur = await call(current, "GET", "/api/sessions/current", { cookie: late.cookie });
      expect(cur.body.me).toMatchObject({ joined: false, kicked: true });
      const r2 = await openRound(host, sessionId);
      expect((await placeBet(late, r2, "ca", 1)).body.error.code).toBe("KICKED");
    });
    // Tổng kết vẫn có người bị mời ra.
    const { GET: summary } = await import("@/app/api/sessions/[id]/summary/route");
    const sum = await call(summary, "GET", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(sum.body.summary.ranking.some((p: { nickname: string }) => p.nickname === "Cháy Túi")).toBe(true);
  });
});
