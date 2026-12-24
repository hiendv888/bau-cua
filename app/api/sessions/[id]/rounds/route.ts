// Implements: FR-ROUND-001, FR-ROUND-006 — host mở lượt; lịch sử lượt của xới.
import { getDb } from "@/lib/db";
import { gameRules, pathId, snapshotResponse } from "@/lib/http/game";
import { enforceHostRules } from "@/modules/session/service";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { listRounds, startRound } from "@/modules/round/service";

export const GET = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  await requirePlayer(req, db);
  return jsonOk({ rounds: await listRounds(db, pathId(params.id, "SESSION_NOT_FOUND")) });
});

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  // Quá hạn 2 phút thì quyền chủ xới đã chuyển trước khi xét lệnh (FR-SESS-009).
  await enforceHostRules(db, id, gameRules());
  await startRound(db, actor.playerId, id, gameRules());
  return snapshotResponse(db, id, { init: { status: 201 } });
});
