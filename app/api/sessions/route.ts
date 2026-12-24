// Implements: FR-SESS-002, FR-STAT-005 — tạo xới hôm nay; lịch sử các xới.
import { getDb } from "@/lib/db";
import { gameRules, snapshotResponse } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { createSession } from "@/modules/session/service";
import { listSessions } from "@/modules/stats/service";

export const GET = withApi(async ({ req }) => {
  const db = getDb();
  await requirePlayer(req, db);
  return jsonOk({ sessions: await listSessions(db) });
});

export const POST = withApi(async ({ req }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const sessionId = await createSession(db, actor.playerId, gameRules());
  return snapshotResponse(db, sessionId, { init: { status: 201 } });
});
