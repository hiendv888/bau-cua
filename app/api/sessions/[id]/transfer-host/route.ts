// Implements: FR-SESS-006 — host chuyển quyền cho player đã join.
import { z } from "zod";
import { getDb } from "@/lib/db";
import { pathId, snapshotResponse } from "@/lib/http/game";
import { parseJson, withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { transferHost } from "@/modules/session/service";

const bodySchema = z.object({ toPlayerId: z.uuid() });

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  const { toPlayerId } = await parseJson(req, bodySchema);
  await transferHost(db, actor.playerId, id, toPlayerId);
  return snapshotResponse(db, id);
});
