// Implements: FR-PLAY-003 — đổi avatar của chính mình.
import { z } from "zod";
import { getDb } from "@/lib/db";
import { parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requirePlayer } from "@/modules/auth/actor";
import { updateAvatar } from "@/modules/player/service";

const bodySchema = z.object({ avatar: z.string().max(16) });

export const PATCH = withApi(async ({ req }) => {
  const db = getDb();
  const actor = await requirePlayer(req, db);
  const { avatar } = await parseJson(req, bodySchema);
  return jsonOk({ player: await updateAvatar(db, actor.playerId, avatar) });
});
