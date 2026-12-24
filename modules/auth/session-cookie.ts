// Implements: FR-SEC-001, FR-AUTH-001, FR-AUTH-005 — cookie `bc_session` ký HMAC-SHA256 bằng Web Crypto,
// chạy được cả ở proxy lẫn route handler. Chữ ký sai/hết hạn → null (coi như chưa đăng nhập).
export const SESSION_COOKIE = "bc_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export type SessionPayload = { v: 1; iat: number; exp: number; pid?: string };

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  const padded = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  try {
    const bin = atob(padded);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function signSession(payload: SessionPayload, secret: string): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifySession(
  token: string | undefined | null,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return null;
  const body = token.slice(0, dot);
  const sig = fromBase64Url(token.slice(dot + 1));
  if (!sig) return null;
  // crypto.subtle.verify so sánh constant-time.
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), sig, encoder.encode(body));
  if (!ok) return null;
  const raw = fromBase64Url(body);
  if (!raw) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(raw)) as Partial<SessionPayload>;
    if (p.v !== 1 || typeof p.iat !== "number" || typeof p.exp !== "number" || p.exp <= nowSec) return null;
    if (p.pid !== undefined && typeof p.pid !== "string") return null;
    return { v: 1, iat: p.iat, exp: p.exp, ...(p.pid ? { pid: p.pid } : {}) };
  } catch {
    return null;
  }
}

export function newSessionPayload(pid?: string, nowSec = Math.floor(Date.now() / 1000)): SessionPayload {
  return { v: 1, iat: nowSec, exp: nowSec + SESSION_TTL_SECONDS, ...(pid ? { pid } : {}) };
}

/** Đọc giá trị một cookie từ header `cookie`. */
export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}
