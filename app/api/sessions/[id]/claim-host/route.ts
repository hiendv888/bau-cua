// Implements: FR-SESS-009 — route mỏng: actor từ cookie (R7) → service → snapshot.
import { getDb } from "@/lib/db";
import { pathId, gameRules, snapshotResponse } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { claimHost } from "@/modules/session/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  await claimHost(db, actor.playerId, id, gameRules());
  return snapshotResponse(db, id);
});
