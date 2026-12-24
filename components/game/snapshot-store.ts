// Implements: FR-RT-002, FR-RT-003, FR-UI-006 — logic thuần phía client: chọn snapshot mới nhất theo version, chu kỳ
// poll theo trạng thái realtime, diff stake để chạy hiệu ứng chip bay. Không tự tính số dư (R2).
import type { Animal } from "@/modules/game/animals";
import type { TableSnapshot } from "@/modules/realtime/snapshot";
import type { PublicJwk } from "@/modules/realtime/signing";
import type { RoundView } from "@/modules/round/view";

export type Me = { playerId: string; nickname: string; avatar: string; joined: boolean; kicked?: boolean };
export type CurrentResponse = {
  snapshot: TableSnapshot | null;
  me: Me;
  online: { nickname: string; avatar: string }[];
  realtime: { verifyKey: PublicJwk };
};

/**
 * `authoritative` = kết quả GET /api/sessions/current (server nói xới hiện tại là gì). Broadcast/response lệnh chỉ
 * được thay snapshot của cùng xới và không lùi version.
 */
export function pickSnapshot(
  current: TableSnapshot | null,
  incoming: TableSnapshot | null,
  authoritative: boolean,
): TableSnapshot | null {
  if (!incoming) return authoritative ? null : current;
  if (!current) return incoming;
  if (incoming.session.id !== current.session.id) return authoritative ? incoming : current;
  return incoming.version >= current.version ? incoming : current;
}

export const POLL_FAST_MS = 2_000;
export const POLL_DEGRADED_MS = 3_000;
export const POLL_SLOW_MS = 15_000;
export const POLL_MAX_BACKOFF_MS = 10_000;
export const REALTIME_STALE_MS = 60_000;

export function pollDelay(opts: { subscribed: boolean; staleUntil: number; now: number; failures: number }): number {
  if (opts.failures > 0) return Math.min(POLL_FAST_MS * 2 ** (opts.failures - 1), POLL_MAX_BACKOFF_MS);
  if (!opts.subscribed) return POLL_FAST_MS;
  if (opts.now < opts.staleUntil) return POLL_DEGRADED_MS;
  return POLL_SLOW_MS;
}

/** Poll thấy version mới hơn bản đang giữ trong khi realtime đang kết nối ⇒ realtime đã bỏ lỡ tin. */
export function realtimeMissed(heldVersion: number | null, polled: TableSnapshot | null, subscribed: boolean): boolean {
  return subscribed && heldVersion !== null && polled !== null && polled.version > heldVersion;
}

export type StakeEvent = { key: string; playerId: string; animal: Animal; amount: number };

/** Stake tăng lên giữa hai snapshot cùng lượt → danh sách chip bay. */
export function diffStakes(prev: RoundView | null, next: RoundView | null): StakeEvent[] {
  if (!next || !prev || prev.id !== next.id) return [];
  const before = new Map(prev.stakes.map((s) => [`${s.playerId}|${s.animal}`, s.amount]));
  const out: StakeEvent[] = [];
  for (const s of next.stakes) {
    const k = `${s.playerId}|${s.animal}`;
    const delta = s.amount - (before.get(k) ?? 0);
    if (delta > 0) out.push({ key: `${next.id}|${k}|${s.amount}`, playerId: s.playerId, animal: s.animal, amount: delta });
  }
  return out;
}

/** Lượt vừa chuyển sang SETTLED dưới mắt người xem (không phải lúc mở trang đã thấy kết quả). */
export function justSettled(prev: TableSnapshot | null, next: TableSnapshot | null): boolean {
  const a = prev?.round;
  const b = next?.round;
  return Boolean(a && b && a.id === b.id && a.status !== "SETTLED" && b.status === "SETTLED");
}

export function myStakeTotal(round: RoundView | null, playerId: string | undefined): number {
  if (!round || !playerId) return 0;
  return round.stakes.filter((s) => s.playerId === playerId).reduce((sum, s) => sum + s.amount, 0);
}

/** Số giây còn lại tới mốc (theo giờ server); `now` = 0 nghĩa là chưa có đồng hồ. */
export function secondsUntil(iso: string | null | undefined, now: number): number | null {
  if (!iso || now === 0) return null;
  return Math.max(0, Math.ceil((Date.parse(iso) - now) / 1000));
}

export function isOnline(lastSeenAt: string | null, serverTime: string, windowSeconds: number, nowSkewMs = 0): boolean {
  if (!lastSeenAt) return false;
  return Date.parse(serverTime) + nowSkewMs - Date.parse(lastSeenAt) <= windowSeconds * 1000;
}
