// Implements: FR-SEC-004 — scrypt hash/verify.
import { describe, expect, it } from "vitest";
import { hashSecret, verifySecret } from "@/modules/auth/password";

describe("password scrypt", () => {
  it("hash có salt, verify đúng/sai", async () => {
    const h1 = await hashSecret("xucxaclaixucxac");
    const h2 = await hashSecret("xucxaclaixucxac");
    expect(h1).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(h1).not.toBe(h2);
    expect(await verifySecret("xucxaclaixucxac", h1)).toBe(true);
    expect(await verifySecret("xucxac", h1)).toBe(false);
    expect(await verifySecret("x", "not-a-hash")).toBe(false);
  });
});
