// Implements: FR-ROUND-002 — host khoá cược.
import { getDb } from "@/lib/db";
import { gameRules, pathId, snapshotResponse } from "@/lib/http/game";
import { enforceHostRules } from "@/modules/session/service";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { lockRound } from "@/modules/round/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const roundId = pathId(params.id, "ROUND_NOT_FOUND");
  const r = await db.gameRound.findUnique({ where: { id: roundId }, select: { sessionId: true } });
  if (r) await enforceHostRules(db, r.sessionId, gameRules());
  const out = await lockRound(db, actor.playerId, roundId, gameRules());
  return snapshotResponse(db, out.sessionId, { changed: out.changed });
});
