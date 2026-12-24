// Implements: FR-OPS-005, NFR-OPS-001 — logger chỉ ghi field trong allowlist.
import { describe, expect, it } from "vitest";
import { formatLogLine } from "@/lib/log";

describe("log allowlist", () => {
  it("bỏ field ngoài allowlist (password, pin, cookie)", () => {
    const line = formatLogLine("info", "auth.login", {
      result: "ok",
      ...({ password: "x", pin: "1234", cookie: "bc_session=..." } as Record<string, string>),
    } as never);
    const o = JSON.parse(line);
    expect(o).toMatchObject({ level: "info", event: "auth.login", result: "ok" });
    expect(o).not.toHaveProperty("password");
    expect(o).not.toHaveProperty("pin");
    expect(o).not.toHaveProperty("cookie");
  });
});
