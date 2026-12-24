// Implements: FR-RT-004, BR-RT-001 — heartbeat: ghi last_seen_at tối đa một lần mỗi 10 giây/player.
import type { Db } from "@/lib/db";

export const HEARTBEAT_THROTTLE_SECONDS = 10;

export async function touchPresence(db: Db, playerId: string): Promise<void> {
  await db.$executeRaw`
    UPDATE "players" SET "last_seen_at" = now()
    WHERE "id" = ${playerId}::uuid
      AND ("last_seen_at" IS NULL OR "last_seen_at" < now() - make_interval(secs => ${HEARTBEAT_THROTTLE_SECONDS}))`;
}

/** Online khi heartbeat trong cửa sổ (tính theo giờ server của snapshot). */
export function isOnline(lastSeenAt: string | null, serverTime: string, windowSeconds: number): boolean {
  if (!lastSeenAt) return false;
  return Date.parse(serverTime) - Date.parse(lastSeenAt) <= windowSeconds * 1000;
}
