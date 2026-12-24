// Implements: FR-RT-001, R11 — chọn publisher theo cấu hình: có Supabase → broadcast snapshot đã ký, không → noop
// (client polling). Khoá ký dẫn xuất từ SESSION_SECRET, cache theo secret.
import "server-only";
import { getConfig } from "@/lib/config";
import { noopPublisher, supabasePublisher, type SnapshotPublisher } from "./publisher";
import { deriveSigningKey, signSnapshot, type PublicJwk } from "./signing";

let keyCache: { secret: string; key: ReturnType<typeof deriveSigningKey> } | null = null;
let pubCache: { key: string; publisher: SnapshotPublisher } | null = null;

function signingKey() {
  const secret = getConfig().sessionSecret;
  if (!keyCache || keyCache.secret !== secret) keyCache = { secret, key: deriveSigningKey(secret) };
  return keyCache.key;
}

/** Khoá công khai để client verify snapshot broadcast. */
export function snapshotVerifyKey(): PublicJwk {
  return signingKey().publicJwk;
}

export function getPublisher(): SnapshotPublisher {
  const rt = getConfig().realtime;
  const cacheKey = rt ? `${rt.supabaseUrl}|${getConfig().sessionSecret.length}` : "";
  if (!pubCache || pubCache.key !== cacheKey) {
    pubCache = {
      key: cacheKey,
      publisher: rt ? supabasePublisher(rt.supabaseUrl, rt.serviceKey, (s) => signSnapshot(s, signingKey().privateKey)) : noopPublisher,
    };
  }
  return pubCache.publisher;
}
