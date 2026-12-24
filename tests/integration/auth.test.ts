// Implements: FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005, FR-SEC-001, FR-SEC-002 — đăng nhập chung.
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/me/route";
import { GET as current } from "@/app/api/sessions/current/route";
import { TEST_LOGIN } from "../helpers/integration-env";
import { call, cookieFor, createPlayer, resetDb } from "../helpers/db";

const cookieOf = (h: Headers) => (h.get("set-cookie") ?? "").split(";")[0];

describe("auth", () => {
  beforeEach(resetDb);

  it("đúng credential → 200 + cookie HttpOnly SameSite=Lax; tên đăng nhập không phân biệt hoa thường", async () => {
    const r = await call(login, "POST", "/api/auth/login", { body: { username: " TEAM ", password: TEST_LOGIN.password } });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, hasPlayer: false });
    const sc = r.headers.get("set-cookie") ?? "";
    expect(sc).toMatch(/^bc_session=.+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+/);
    const m = await call(me, "GET", "/api/me", { cookie: cookieOf(r.headers) });
    expect(m.body).toEqual({ player: null });
  });

  it("sai mật khẩu hoặc sai tên → 401 cùng một thông báo", async () => {
    const a = await call(login, "POST", "/api/auth/login", { body: { username: "team", password: "sai" } });
    const b = await call(login, "POST", "/api/auth/login", { body: { username: "khac", password: TEST_LOGIN.password } });
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it("sai 10 lần → lần 11 bị 429 dù đúng mật khẩu", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await call(login, "POST", "/api/auth/login", { body: { username: "team", password: `x${i}` } })).status).toBe(401);
    }
    const r = await call(login, "POST", "/api/auth/login", { body: TEST_LOGIN });
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("đăng nhập từ origin lạ → 403 CSRF_REJECTED", async () => {
    const r = await call(login, "POST", "/api/auth/login", { body: TEST_LOGIN, origin: "https://evil.test" });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("CSRF_REJECTED");
  });

  it("API không cookie → 401; cookie chưa có nhân vật → 403 PLAYER_REQUIRED", async () => {
    expect((await call(current, "GET", "/api/sessions/current")).status).toBe(401);
    const r = await call(current, "GET", "/api/sessions/current", { cookie: await cookieFor() });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("PLAYER_REQUIRED");
  });

  it("cookie trỏ tới nhân vật không tồn tại → 403 PLAYER_REQUIRED", async () => {
    const r = await call(current, "GET", "/api/sessions/current", { cookie: await cookieFor(crypto.randomUUID()) });
    expect(r.body.error.code).toBe("PLAYER_REQUIRED");
  });

  it("đăng nhập lại trên máy đã chọn nhân vật giữ nhân vật; logout xoá cookie", async () => {
    const p = await createPlayer("Bố Già");
    const r = await call(login, "POST", "/api/auth/login", { body: TEST_LOGIN, cookie: await cookieFor(p.id) });
    expect(r.body.hasPlayer).toBe(true);
    const out = await call(logout, "POST", "/api/auth/logout");
    expect(out.headers.get("set-cookie")).toMatch(/^bc_session=; .*Max-Age=0/);
  });
});

describe("login rate limit song song (review #2)", () => {
  beforeEach(resetDb);
  it("40 lần đăng nhập sai song song → tối đa 10 lần được kiểm", async () => {
    const res = await Promise.all(Array.from({ length: 40 }, (_, i) => call(login, "POST", "/api/auth/login", { body: { username: "team", password: `sai${i}` } })));
    expect(res.filter((r) => r.status === 401).length).toBeLessThanOrEqual(10);
    expect(res.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(30);
  });
});
