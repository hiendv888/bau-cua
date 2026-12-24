// Implements: FR-PLAY-001, FR-PLAY-003, FR-SEC-005 — người chơi tạo qua đăng nhập: avatar ngẫu nhiên trong danh sách,
// đổi avatar của chính mình.
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { PATCH as updateMe } from "@/app/api/players/me/route";
import { AVATARS } from "@/modules/player/avatars";
import { TEST_LOGIN } from "../helpers/integration-env";
import { call, cookieFor, resetDb } from "../helpers/db";

describe("player", () => {
  beforeEach(resetDb);

  it("người mới nhận avatar trong danh sách có sẵn", async () => {
    const r = await call(login, "POST", "/api/auth/login", { body: { username: "Sếp Tổng", password: TEST_LOGIN.password } });
    expect(AVATARS as readonly string[]).toContain(r.body.player.avatar);
  });

  it("đổi avatar của chính mình; avatar ngoài danh sách → 422", async () => {
    const r = await call(login, "POST", "/api/auth/login", { body: { username: "Cá Mập", password: TEST_LOGIN.password } });
    const c = await cookieFor(r.body.player.id);
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { avatar: "🐯" } })).body.player.avatar).toBe("🐯");
    expect((await call(updateMe, "PATCH", "/api/players/me", { cookie: c, body: { avatar: "💣" } })).body.error.code).toBe("INVALID_AVATAR");
    expect((await call(updateMe, "PATCH", "/api/players/me", { body: { avatar: "🐯" } })).status).toBe(401);
  });
});
