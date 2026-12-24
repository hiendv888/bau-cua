// Implements: FR-PLAY-003 — đổi avatar, đặt/đổi/xoá PIN của chính mình.
import { z } from "zod";
import { getDb } from "@/lib/db";
import { parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer, sessionCookieHeader } from "@/modules/auth/actor";
import { updatePlayer } from "@/modules/player/service";

const bodySchema = z.object({
  avatar: z.string().max(16).optional(),
  pin: z.string().max(8).optional(),
  currentPin: z.string().max(8).optional(),
  removePin: z.boolean().optional(),
});

export const PATCH = withApi(async ({ req }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const body = await parseJson(req, bodySchema);
  const player = await updatePlayer(db, actor.playerId, body);
  // Đổi PIN thu hồi mọi cookie cũ của nhân vật → cấp cookie mới cho chính người vừa đổi.
  const pinChanged = body.pin !== undefined || body.removePin;
  return jsonOk({ player }, pinChanged ? { headers: { "set-cookie": await sessionCookieHeader(actor.playerId) } } : undefined);
});
