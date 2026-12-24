// Implements: FR-SESS-007, FR-LEDG-005 — route mỏng: actor từ cookie (R7) → service → snapshot.
import { getDb } from "@/lib/db";
import { pathId, snapshotResponse } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { endSession } from "@/modules/session/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  await endSession(db, actor.playerId, id);
  return snapshotResponse(db, id);
});
