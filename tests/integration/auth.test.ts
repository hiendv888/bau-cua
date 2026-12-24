// Implements: FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005, FR-SEC-001, FR-SEC-002 — đăng nhập:
// mỗi người tự đặt tên (= định danh người chơi), server chỉ kiểm mật khẩu chung (INPUT 2026-12-24).
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/me/route";
import { GET as current } from "@/app/api/sessions/current/route";
import { TEST_LOGIN } from "../helpers/integration-env";
import { call, cookieFor, db, resetDb } from "../helpers/db";

const cookieOf = (h: Headers) => (h.get("set-cookie") ?? "").split(";")[0];
const loginAs = (username: string, password = TEST_LOGIN.password) =>
  call(login, "POST", "/api/auth/login", { body: { username, password } });

describe("auth", () => {
  beforeEach(resetDb);

  it("đúng mật khẩu + tên mới → tạo người chơi, cookie HttpOnly SameSite=Lax gắn người chơi đó", async () => {
    const r = await loginAs("Bố Già");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, created: true, player: { nickname: "Bố Già" } });
    expect(r.headers.get("set-cookie")).toMatch(/^bc_session=.+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+/);
    const m = await call(me, "GET", "/api/me", { cookie: cookieOf(r.headers) });
    expect(m.body.player).toMatchObject({ id: r.body.player.id, nickname: "Bố Già" });
  });

  it("tên là định danh: đăng nhập lại cùng tên (khác hoa thường, khoảng trắng) → đúng người chơi cũ", async () => {
    const a = await loginAs("Bố Già");
    const b = await loginAs("  bố   GIÀ ");
    expect(b.body).toMatchObject({ created: false, player: { id: a.body.player.id, nickname: "Bố Già" } });
    expect(await db().player.count()).toBe(1);
  });

  it("chỉ kiểm mật khẩu: sai mật khẩu → 401, không tạo người chơi", async () => {
    const r = await loginAs("Ai Đó", "sai");
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(await db().player.count()).toBe(0);
  });

  it("tên sai định dạng (dù đúng mật khẩu) → 422 INVALID_NICKNAME", async () => {
    expect((await loginAs("<b>")).body.error.code).toBe("INVALID_NICKNAME");
    expect((await loginAs("A")).body.error.code).toBe("INVALID_NICKNAME");
  });

  it("hai máy cùng đăng nhập một tên mới đồng thời → đúng một người chơi", async () => {
    const res = await Promise.all([loginAs("Cá Mập"), loginAs("cá mập")]);
    expect(new Set(res.map((r) => r.body.player.id)).size).toBe(1);
    expect(await db().player.count()).toBe(1);
  });

  it("sai 10 lần → lần 11 bị 429 dù đúng mật khẩu", async () => {
    for (let i = 0; i < 10; i++) expect((await loginAs("Thánh Nhọ", `x${i}`)).status).toBe(401);
    const r = await loginAs("Thánh Nhọ");
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("40 lần sai song song → tối đa 10 lần được kiểm (review #2)", async () => {
    const res = await Promise.all(Array.from({ length: 40 }, (_, i) => loginAs("Dev Ế", `sai${i}`)));
    expect(res.filter((r) => r.status === 401).length).toBeLessThanOrEqual(10);
    expect(res.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(30);
  });

  it("đăng nhập từ origin lạ → 403 CSRF_REJECTED", async () => {
    const r = await call(login, "POST", "/api/auth/login", { body: { username: "Ai Đó", password: TEST_LOGIN.password }, origin: "https://evil.test" });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("CSRF_REJECTED");
  });

  it("API không cookie → 401; cookie không có người chơi hoặc người chơi không tồn tại → 403 PLAYER_REQUIRED", async () => {
    expect((await call(current, "GET", "/api/sessions/current")).status).toBe(401);
    expect((await call(current, "GET", "/api/sessions/current", { cookie: await cookieFor() })).body.error.code).toBe("PLAYER_REQUIRED");
    expect((await call(current, "GET", "/api/sessions/current", { cookie: await cookieFor(crypto.randomUUID()) })).body.error.code).toBe("PLAYER_REQUIRED");
  });

  it("logout xoá cookie", async () => {
    const out = await call(logout, "POST", "/api/auth/logout");
    expect(out.headers.get("set-cookie")).toMatch(/^bc_session=; .*Max-Age=0/);
  });
});
