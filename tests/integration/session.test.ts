// Implements: FR-SESS-001..009, R7, R8 — vòng đời xới, quyền host (TC05, TC07, TC08, TC10).
import { beforeEach, describe, expect, it } from "vitest";
import { GET as list, POST as createSession } from "@/app/api/sessions/route";
import { GET as current } from "@/app/api/sessions/current/route";
import { POST as join } from "@/app/api/sessions/[id]/join/route";
import { POST as start } from "@/app/api/sessions/[id]/start/route";
import { POST as end } from "@/app/api/sessions/[id]/end/route";
import { POST as transfer } from "@/app/api/sessions/[id]/transfer-host/route";
import { POST as claim } from "@/app/api/sessions/[id]/claim-host/route";
import { POST as startRound } from "@/app/api/sessions/[id]/rounds/route";
import { vnDate } from "@/lib/time";
import { call, db, resetDb } from "../helpers/db";
import { balanceOf, lockRound, openRound, openTable, placeBet, rollRound, seat } from "../helpers/game";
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

  it("nhận host: host online → HOST_ONLINE; host offline > 300 s → được nhận, ghi CLAIM", async () => {
    const { host, others, sessionId } = await openTable(2);
    expect((await call(claim, "POST", "/x", { cookie: others[0].cookie, params: { id: sessionId } })).body.error.code).toBe("HOST_ONLINE");
    await db().player.update({ where: { id: host.id }, data: { lastSeenAt: new Date(Date.now() - 301_000) } });
    const r = await call(claim, "POST", "/x", { cookie: others[0].cookie, params: { id: sessionId } });
    expect(r.body.snapshot.session.hostPlayerId).toBe(others[0].id);
    expect(await db().hostTransfer.count({ where: { reason: "CLAIM" } })).toBe(1);
    const outsider = await seat("Ngoài Xới");
    expect((await call(claim, "POST", "/x", { cookie: outsider.cookie, params: { id: sessionId } })).body.error.code).toBe("NOT_JOINED");
  });

  it("end xới khi lượt đang BETTING → lượt CANCELLED, hoàn đủ cược, xới không nhận lệnh ghi (TC07)", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "cua", 10);
    await placeBet(host, roundId, "bau", 5);
    const r = await call(end, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
    expect(r.body.snapshot.session.status).toBe("FINISHED");
    expect(r.body.snapshot.round.status).toBe("CANCELLED");
    expect(balanceOf(r.body.snapshot, others[0].id)).toBe(100);
    expect(balanceOf(r.body.snapshot, host.id)).toBe(100);
    expect(await db().coinTransaction.count({ where: { type: "REFUND" } })).toBe(2);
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
      await placeBet(host, roundId, "ca", 5);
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

  it("nhận host khi host chưa từng có heartbeat (lastSeenAt NULL) → được nhận", async () => {
    const { host, others, sessionId } = await openTable(2);
    await db().player.update({ where: { id: host.id }, data: { lastSeenAt: null } });
    const r = await call(claim, "POST", "/x", { cookie: others[0].cookie, params: { id: sessionId } });
    expect(r.body.snapshot.session.hostPlayerId).toBe(others[0].id);
  });

  it("chuyển host chạy song song với lắc → tuần tự hoá, settlement đúng một lần", async () => {
    const { host, others, sessionId } = await openTable(2);
    const roundId = await openRound(host, sessionId);
    await placeBet(others[0], roundId, "ca", 5);
    const [t, r] = await Promise.all([
      call(transfer, "POST", "/x", { cookie: host.cookie, params: { id: sessionId }, body: { toPlayerId: others[0].id } }),
      rollRound(host, roundId),
    ]);
    // Hoặc lắc trước (cả hai 200), hoặc chuyển trước (lắc bị NOT_HOST) — không có trạng thái nửa vời.
    expect(t.status).toBe(200);
    expect([200, 403]).toContain(r.status);
    const settled = await db().gameRound.findUniqueOrThrow({ where: { id: roundId } });
    expect(settled.status === "SETTLED" ? r.status : 403).toBe(r.status);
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
