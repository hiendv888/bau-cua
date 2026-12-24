// Implements: FR-SESS-004, FR-SESS-005 — route mỏng: actor từ cookie (R7) → service → snapshot.
import { getDb } from "@/lib/db";
import { pathId, gameRules, snapshotResponse } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { joinSession } from "@/modules/session/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  const out = await joinSession(db, actor.playerId, id, gameRules());
  return snapshotResponse(db, id, { changed: out.joined });
});
