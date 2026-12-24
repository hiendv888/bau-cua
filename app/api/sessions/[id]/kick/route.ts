// Implements: FR-SESS-012 — chủ xới mời thành viên hết xu ra khỏi xới.
import { z } from "zod";
import { getDb } from "@/lib/db";
import { pathId, snapshotResponse } from "@/lib/http/game";
import { parseJson, withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { kickPlayer } from "@/modules/session/service";

const bodySchema = z.object({ playerId: z.uuid() });

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const id = pathId(params.id, "SESSION_NOT_FOUND");
  const { playerId } = await parseJson(req, bodySchema);
  await kickPlayer(db, actor.playerId, id, playerId);
  return snapshotResponse(db, id);
});
