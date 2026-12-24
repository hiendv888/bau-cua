// Implements: FR-ROUND-003, FR-ROUND-004, R1, R5 — host lắc: server sinh xúc xắc + trả thưởng một lần.
// Không nhận bất kỳ dữ liệu kết quả nào từ client.
import { getDb } from "@/lib/db";
import { gameRules, pathId, snapshotResponse } from "@/lib/http/game";
import { cryptoRandom } from "@/modules/game/random";
import { enforceHostRules } from "@/modules/session/service";
import { withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { rollRound } from "@/modules/round/service";

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const roundId = pathId(params.id, "ROUND_NOT_FOUND");
  const r = await db.gameRound.findUnique({ where: { id: roundId }, select: { sessionId: true } });
  if (r) await enforceHostRules(db, r.sessionId, gameRules());
  const out = await rollRound(db, actor.playerId, roundId, cryptoRandom, gameRules());
  return snapshotResponse(db, out.sessionId, { extra: { alreadySettled: out.alreadySettled }, changed: !out.alreadySettled });
});
