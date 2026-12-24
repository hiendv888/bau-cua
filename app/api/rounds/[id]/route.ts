// Implements: FR-ROUND-005 — chi tiết một lượt.
import { getDb } from "@/lib/db";
import { pathId } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { getRound } from "@/modules/round/service";

export const GET = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  await requirePlayer(req, db);
  return jsonOk({ round: await getRound(db, pathId(params.id, "ROUND_NOT_FOUND")) });
});
