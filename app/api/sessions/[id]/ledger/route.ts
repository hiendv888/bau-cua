// Implements: FR-LEDG-006, R7 — lịch sử xu của chính người gọi; playerId lấy từ cookie, không từ query.
import { getDb } from "@/lib/db";
import { pathId } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { myLedger } from "@/modules/stats/service";

export const GET = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  return jsonOk({ transactions: await myLedger(db, pathId(params.id, "SESSION_NOT_FOUND"), actor.playerId) });
});
