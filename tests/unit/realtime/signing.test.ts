// Implements: FR-RT-002, R11, NFR-SEC-005 — snapshot broadcast có chữ ký ECDSA P-256 của server; client (Web Crypto)
// chỉ nhận bản ký đúng — chặn thành viên dùng anon key phát snapshot giả (review 2026-12-24 #1).
import { describe, expect, it } from "vitest";
import { importVerifyKey, verifySignedSnapshot } from "@/components/game/verify-snapshot";
import { deriveSigningKey, signSnapshot } from "@/modules/realtime/signing";

const SECRET = "x".repeat(40);
const snap = { version: 3, session: { id: "s1" }, players: [] };

describe("snapshot signing", () => {
  it("khoá dẫn xuất tất định từ secret; public JWK không chứa d", () => {
    const a = deriveSigningKey(SECRET);
    const b = deriveSigningKey(SECRET);
    expect(a.publicJwk).toEqual(b.publicJwk);
    expect(a.publicJwk).not.toHaveProperty("d");
    expect(deriveSigningKey(`${SECRET}y`).publicJwk).not.toEqual(a.publicJwk);
  });

  it("client verify được bản ký đúng, từ chối bản sửa/ký bằng khoá khác/rác", async () => {
    const { privateKey, publicJwk } = deriveSigningKey(SECRET);
    const key = await importVerifyKey(publicJwk);
    const signed = signSnapshot(snap, privateKey);
    expect(await verifySignedSnapshot(key, signed)).toEqual(snap);

    const tampered = { ...signed, data: signed.data.replace('"version":3', '"version":999') };
    expect(await verifySignedSnapshot(key, tampered)).toBeNull();
    const forged = signSnapshot({ ...snap, version: 999 }, deriveSigningKey("attacker".repeat(5)).privateKey);
    expect(await verifySignedSnapshot(key, forged)).toBeNull();
    for (const junk of [null, 1, "x", { data: 1, sig: "a" }, { ...snap }]) expect(await verifySignedSnapshot(key, junk)).toBeNull();
  });
});
