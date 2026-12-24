// Implements: FR-RT-001, FR-RT-002, R11 — ký snapshot broadcast bằng ECDSA P-256. Kênh Supabase Broadcast public cho
// phép bất kỳ ai có anon key GỬI tin; chữ ký server là cách để client chỉ tin snapshot do server phát.
// Khoá dẫn xuất tất định từ SESSION_SECRET (HKDF) → không thêm env; đổi secret là đổi khoá.
import { createECDH, createPrivateKey, hkdfSync, sign, type KeyObject } from "node:crypto";

export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };
export type SignedSnapshot = { data: string; sig: string };

export function deriveSigningKey(secret: string): { privateKey: KeyObject; publicJwk: PublicJwk } {
  const d = Buffer.from(hkdfSync("sha256", secret, "bau-cua", "snapshot-signing-v1", 32));
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(d);
  const pub = ecdh.getPublicKey(); // 0x04 || X(32) || Y(32)
  const x = pub.subarray(1, 33).toString("base64url");
  const y = pub.subarray(33, 65).toString("base64url");
  const privateKey = createPrivateKey({ key: { kty: "EC", crv: "P-256", d: d.toString("base64url"), x, y }, format: "jwk" });
  return { privateKey, publicJwk: { kty: "EC", crv: "P-256", x, y } };
}

/** Chữ ký dạng IEEE P1363 (r||s) — đúng định dạng Web Crypto verify. */
export function signSnapshot(snapshot: unknown, privateKey: KeyObject): SignedSnapshot {
  const data = JSON.stringify(snapshot);
  const sig = sign("sha256", Buffer.from(data), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return { data, sig };
}
