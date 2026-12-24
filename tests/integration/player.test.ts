// Implements: FR-PLAY-001, FR-PLAY-002, FR-PLAY-003, FR-PLAY-004, FR-PLAY-005 — nhân vật.
import { beforeEach, describe, expect, it } from "vitest";
import { GET as list, POST as create } from "@/app/api/players/route";
import { PATCH as updateMe } from "@/app/api/players/me/route";
import { call, cookieFor, db, resetDb } from "../helpers/db";

describe("player", () => {
  beforeEach(resetDb);

  it("tạo mới → 201 + cookie có nhân vật; nickname được chuẩn hoá", async () => {
    const r = await call(create, "POST", "/api/players", { cookie: await cookieFor(), body: { nickname: "  Bố   Già ", avatar: "😎" } });
    expect(r.status).toBe(201);
    expect(r.body.player).toMatchObject({ nickname: "Bố Già", avatar: "😎", hasPin: false });
    expect(r.headers.get("set-cookie")).toMatch(/^bc_session=/);
  });

  it("chưa đăng nhập chung → 401", async () => {
    expect((await call(create, "POST", "/api/players", { body: { nickname: "Ai Đó", avatar: "😎" } })).status).toBe(401);
  });

  it("nickname/avatar/PIN sai định dạng → 422", async () => {
    const c = await cookieFor();
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "<b>", avatar: "😎" } })).body.error.code).toBe("INVALID_NICKNAME");
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Hợp Lệ", avatar: "💣" } })).body.error.code).toBe("INVALID_AVATAR");
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Hợp Lệ", avatar: "😎", pin: "12" } })).body.error.code).toBe("INVALID_PIN");
  });

  it("nhận lại nickname không PIN (khác hoa thường) → 200, cùng id", async () => {
    const c = await cookieFor();
    const a = await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Dev Ế", avatar: "🤓" } });
    const b = await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "dev ế", avatar: "😎" } });
    expect(b.status).toBe(200);
    expect(b.body.created).toBe(false);
    expect(b.body.player.id).toBe(a.body.player.id);
    expect(b.body.player.avatar).toBe("🤓");
  });

  it("nhân vật có PIN: thiếu → PIN_REQUIRED, sai → PIN_INVALID, đúng → nhận; sai 5 lần → 429", async () => {
    const c = await cookieFor();
    await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Bố Già", avatar: "😎", pin: "1234" } });
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "bố già", avatar: "😎" } })).body.error.code).toBe("PIN_REQUIRED");
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "bố già", avatar: "😎", pin: "0000" } })).body.error.code).toBe("PIN_INVALID");
    expect((await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "bố già", avatar: "😎", pin: "1234" } })).status).toBe(200);
    for (let i = 0; i < 5; i++) await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "bố già", avatar: "😎", pin: "9999" } });
    const r = await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "bố già", avatar: "😎", pin: "1234" } });
    expect(r.status).toBe(429);
  });

  it("danh sách không lộ pin_hash; có gợi ý tên chưa dùng", async () => {
    const c = await cookieFor();
    await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Bố Già", avatar: "😎", pin: "1234" } });
    const r = await call(list, "GET", "/api/players", { cookie: c });
    expect(JSON.stringify(r.body)).not.toMatch(/pinHash|scrypt/);
    expect(r.body.players[0]).toMatchObject({ nickname: "Bố Già", hasPin: true });
    expect(r.body.suggestions).not.toContain("Bố Già");
    expect(r.body.suggestions.length).toBeGreaterThan(0);
  });

  it("đổi avatar; đặt PIN; đổi/xoá PIN cần PIN hiện tại", async () => {
    const reg = await call(create, "POST", "/api/players", { cookie: await cookieFor(), body: { nickname: "Cá Mập", avatar: "🦈" } });
    const c = await cookieFor(reg.body.player.id);
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { avatar: "🐯" } })).body.player.avatar).toBe("🐯");
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { pin: "4321" } })).body.player.hasPin).toBe(true);
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { removePin: true } })).body.error.code).toBe("PIN_REQUIRED");
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { removePin: true, currentPin: "4321" } })).body.player.hasPin).toBe(false);
    const row = await db().player.findUniqueOrThrow({ where: { id: reg.body.player.id } });
    expect(row.pinHash).toBeNull();
  });
});

describe("rate limit dưới tải song song (review #2)", () => {
  beforeEach(resetDb);

  it("60 lần thử PIN sai song song → tối đa 5 lần được kiểm, còn lại 429", async () => {
    const c = await cookieFor();
    await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Bố Già", avatar: "😎", pin: "1234" } });
    const res = await Promise.all(
      Array.from({ length: 60 }, () => call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Bố Già", avatar: "😎", pin: "0000" } })),
    );
    const codes = res.map((r) => r.body.error.code);
    expect(codes.filter((x) => x === "PIN_INVALID").length).toBeLessThanOrEqual(5);
    expect(codes.filter((x) => x === "RATE_LIMITED").length).toBeGreaterThanOrEqual(55);
  });
});

describe("player hardening (review 2026-12-24)", () => {
  beforeEach(resetDb);

  it("form tạo mới với nickname đã có → NICKNAME_TAKEN, không nhận lại ngầm", async () => {
    const c = await cookieFor();
    await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "Dev Ế", avatar: "🤓" } });
    const r = await call(create, "POST", "/api/players", { cookie: c, body: { nickname: "dev ế", avatar: "😎", pin: "1234", mode: "create" } });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("NICKNAME_TAKEN");
  });

  it("đặt PIN thu hồi cookie cũ của nhân vật; người đổi nhận cookie mới", async () => {
    const reg = await call(create, "POST", "/api/players", { cookie: await cookieFor(), body: { nickname: "Bố Già", avatar: "😎" } });
    const id = reg.body.player.id;
    // Cookie cũ (phát 1 phút trước) — như máy của người đã "nhận" nhân vật khi chưa có PIN.
    const { SESSION_COOKIE, newSessionPayload, signSession } = await import("@/modules/auth/session-cookie");
    const old = `${SESSION_COOKIE}=${await signSession(newSessionPayload(id, Math.floor(Date.now() / 1000) - 60), process.env.SESSION_SECRET as string)}`;
    const set = await call(updateMe, "PATCH", "/api/players/me", { cookie: old, body: { pin: "2468" } });
    expect(set.status).toBe(200);
    const fresh = (set.headers.get("set-cookie") ?? "").split(";")[0];
    expect(fresh).toMatch(/^bc_session=/);
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: old, body: { avatar: "🐯" } })).body.error.code).toBe("PLAYER_REQUIRED");
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: fresh, body: { avatar: "🐯" } })).status).toBe(200);
  });
});
