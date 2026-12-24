// Implements: FR-SEC-001, NFR-SEC-003 — cookie ký HMAC: sửa 1 byte hay hết hạn → không hợp lệ.
import { describe, expect, it } from "vitest";
import { newSessionPayload, readCookie, signSession, verifySession } from "@/modules/auth/session-cookie";

const SECRET = "0123456789abcdef0123456789abcdef-test";

describe("session cookie", () => {
  it("ký rồi verify trả lại payload", async () => {
    const t = await signSession(newSessionPayload("p1", 1000), SECRET);
    expect(await verifySession(t, SECRET, 1001)).toMatchObject({ v: 1, pid: "p1" });
  });
  it("sửa một ký tự ở payload hoặc chữ ký → null", async () => {
    const t = await signSession(newSessionPayload("p1", 1000), SECRET);
    const flip = (s: string, i: number) => s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1);
    expect(await verifySession(flip(t, 3), SECRET, 1001)).toBeNull();
    expect(await verifySession(flip(t, t.length - 2), SECRET, 1001)).toBeNull();
  });
  it("sai secret hoặc hết hạn → null", async () => {
    const t = await signSession(newSessionPayload(undefined, 1000), SECRET);
    expect(await verifySession(t, `${SECRET}x`, 1001)).toBeNull();
    expect(await verifySession(t, SECRET, 1000 + 31 * 24 * 3600)).toBeNull();
  });
  it("rác → null, không ném", async () => {
    for (const bad of ["", "abc", "a.b.c", ".x", "%%%.%%%"]) expect(await verifySession(bad, SECRET)).toBeNull();
  });
  it("readCookie lấy đúng cookie theo tên", () => {
    expect(readCookie("a=1; bc_session=xyz; b=2", "bc_session")).toBe("xyz");
    expect(readCookie(null, "bc_session")).toBeUndefined();
  });
});
