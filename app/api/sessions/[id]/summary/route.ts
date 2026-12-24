// Implements: FR-STAT-002, FR-STAT-003, FR-STAT-004, FR-STAT-006 — tổng kết xới (tạm tính nếu chưa kết thúc).
import { getDb } from "@/lib/db";
import { pathId } from "@/lib/http/game";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { loadSummary } from "@/modules/stats/service";

export const GET = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  await requirePlayer(req, db);
  return jsonOk({ summary: await loadSummary(db, pathId(params.id, "SESSION_NOT_FOUND")) });
});
