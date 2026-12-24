// Implements: FR-RT-004, BR-RT-001 — heartbeat: ghi players.last_seen_at tối đa một lần mỗi 10 giây/player.
// Nằm ở modules/player (chủ bảng players); modules/realtime chỉ đọc (DESIGN §1).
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

/** Người chơi online toàn hệ thống (kể cả chưa join xới) cho lobby — FR-UI-003. */
export async function onlinePlayers(db: Db, windowSeconds: number): Promise<{ nickname: string; avatar: string }[]> {
  return db.player.findMany({
    where: { lastSeenAt: { gte: new Date(Date.now() - windowSeconds * 1000) } },
    select: { nickname: true, avatar: true },
    orderBy: { lastSeenAt: "desc" },
    take: 50,
  });
}
