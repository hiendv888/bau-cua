// Implements: FR-BET-001, FR-BET-002, FR-BET-004, FR-BET-005 — đặt cược (idempotency key bắt buộc) và huỷ cược.
// Số tiền/con vật chỉ là lệnh; luật áp ở server (R4). Actor từ cookie (R7).
import { z } from "zod";
import { getDb } from "@/lib/db";
import { gameRules, pathId, snapshotResponse } from "@/lib/http/game";
import { parseJson, parseQuery, withApi } from "@/lib/http/handler";
import { requirePlayer } from "@/modules/auth/actor";
import { cancelBets, placeBet } from "@/modules/betting/service";

const placeSchema = z.object({ animal: z.string().max(8), amount: z.number(), requestId: z.uuid() });
const cancelSchema = z.object({ animal: z.string().max(8).optional() });

export const POST = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const roundId = pathId(params.id, "ROUND_NOT_FOUND");
  const body = await parseJson(req, placeSchema);
  const out = await placeBet(db, actor.playerId, { roundId, ...body }, gameRules().maxBetPerRound);
  return snapshotResponse(db, out.sessionId, {
    extra: { duplicate: out.duplicate },
    init: { status: out.duplicate ? 200 : 201 },
    changed: !out.duplicate,
  });
});

export const DELETE = withApi<{ id: string }>(async ({ req, params }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const roundId = pathId(params.id, "ROUND_NOT_FOUND");
  const { animal } = parseQuery(req, cancelSchema);
  const out = await cancelBets(db, actor.playerId, roundId, animal);
  return snapshotResponse(db, out.sessionId, { extra: { cancelled: out.cancelled }, changed: out.cancelled > 0 });
});
