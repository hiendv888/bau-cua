// Implements: FR-ROUND-002 — host khoá cược.
import { getDb } from "@/lib/db";
import { pathId, snapshotResponse } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { lockRound } from "@/modules/round/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const out = await lockRound(db, actor.playerId, pathId(params.id, "ROUND_NOT_FOUND"));
  return snapshotResponse(db, out.sessionId, { changed: out.changed });
});
