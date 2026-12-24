// Implements: FR-SESS-001, FR-RT-003, FR-RT-004, FR-RT-005 — snapshot xới hiện tại + phần riêng của người xem;
// mỗi lần gọi là một heartbeat (throttle 10 s).
import { getDb } from "@/lib/db";
import { gameRules, loadSnapshot, publishSnapshot } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { onlinePlayers, touchPresence } from "@/modules/player/presence";
import { ONLINE_WINDOW_SECONDS } from "@/modules/realtime/snapshot";
import { snapshotVerifyKey } from "@/modules/realtime/server";
import { enforceHostRules, getCurrentSessionId } from "@/modules/session/service";

export const GET = withApi(async ({ req }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  await touchPresence(db, actor.playerId);
  const sessionId = await getCurrentSessionId(db);
  // Mỗi lần client đồng bộ là một lần kiểm hạn 2 phút của chủ xới (không có cron phút trên Vercel Hobby).
  const handedOver = sessionId ? await enforceHostRules(db, sessionId, gameRules()) : false;
  const [snapshot, online] = await Promise.all([
    sessionId ? loadSnapshot(db, sessionId) : Promise.resolve(null),
    onlinePlayers(db, ONLINE_WINDOW_SECONDS),
  ]);
  if (handedOver && snapshot) publishSnapshot(snapshot);
  return jsonOk({
    snapshot,
    me: {
      playerId: actor.playerId,
      nickname: actor.nickname,
      avatar: actor.avatar,
      joined: snapshot ? snapshot.players.some((p) => p.playerId === actor.playerId) : false,
      kicked: sessionId
        ? Boolean(
            await db.sessionPlayer.findFirst({
              where: { sessionId, playerId: actor.playerId, kickedAt: { not: null } },
              select: { id: true },
            }),
          )
        : false,
    },
    online,
    // Khoá công khai để client verify snapshot broadcast (R11).
    realtime: { verifyKey: snapshotVerifyKey() },
  });
});
