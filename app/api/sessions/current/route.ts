// Implements: FR-SESS-001, FR-RT-003, FR-RT-004, FR-RT-005 — snapshot xới hiện tại + phần riêng của người xem;
// mỗi lần gọi là một heartbeat (throttle 10 s).
import { getDb } from "@/lib/db";
import { loadSnapshot } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { onlinePlayers, touchPresence } from "@/modules/player/presence";
import { ONLINE_WINDOW_SECONDS } from "@/modules/realtime/snapshot";
import { snapshotVerifyKey } from "@/modules/realtime/server";
import { getCurrentSessionId } from "@/modules/session/service";

export const GET = withApi(async ({ req }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  await touchPresence(db, actor.playerId);
  const sessionId = await getCurrentSessionId(db);
  const [snapshot, online] = await Promise.all([
    sessionId ? loadSnapshot(db, sessionId) : Promise.resolve(null),
    onlinePlayers(db, ONLINE_WINDOW_SECONDS),
  ]);
  return jsonOk({
    snapshot,
    me: {
      playerId: actor.playerId,
      nickname: actor.nickname,
      avatar: actor.avatar,
      hasPin: actor.hasPin,
      joined: snapshot ? snapshot.players.some((p) => p.playerId === actor.playerId) : false,
    },
    online,
    // Khoá công khai để client verify snapshot broadcast (R11).
    realtime: { verifyKey: snapshotVerifyKey() },
  });
});
