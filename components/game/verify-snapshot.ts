// Implements: FR-RT-002, R11 — client chỉ áp snapshot broadcast có chữ ký hợp lệ của server (Web Crypto ECDSA P-256).
import type { TableSnapshot } from "@/modules/realtime/snapshot";
import type { PublicJwk } from "@/modules/realtime/signing";

const MAX_BYTES = 512_000;

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function importVerifyKey(jwk: PublicJwk): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
}

export async function verifySignedSnapshot(key: CryptoKey, message: unknown): Promise<TableSnapshot | null> {
  if (!message || typeof message !== "object") return null;
  const { data, sig } = message as { data?: unknown; sig?: unknown };
  if (typeof data !== "string" || typeof sig !== "string" || data.length > MAX_BYTES) return null;
  const signature = fromBase64Url(sig);
  if (!signature) return null;
  try {
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signature, new TextEncoder().encode(data));
    return ok ? (JSON.parse(data) as TableSnapshot) : null;
  } catch {
    return null;
  }
}
