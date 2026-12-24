// Implements: FR-PLAY-001, FR-PLAY-002, FR-PLAY-004, FR-PLAY-005, FR-AUTH-005 — danh sách + tạo/nhận nhân vật.
import { z } from "zod";
import { getDb } from "@/lib/db";
import { parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requireMember, sessionCookieHeader } from "@/modules/auth/actor";
import { createOrClaimPlayer, listPlayers, suggestNicknames } from "@/modules/player/service";

const bodySchema = z.object({
  nickname: z.string().max(60),
  avatar: z.string().max(16),
  pin: z.string().max(8).optional(),
  mode: z.enum(["create", "claim"]).optional(),
});

export const GET = withApi(async ({ req }) => {
  await requireMember(req);
  const db = getDb();
  const [players, suggestions] = await Promise.all([listPlayers(db), suggestNicknames(db)]);
  return jsonOk({ players, suggestions });
});

export const POST = withApi(async ({ req }) => {
  await requireMember(req);
  const body = await parseJson(req, bodySchema);
  const { player, created } = await createOrClaimPlayer(getDb(), body);
  return jsonOk(
    { player, created },
    { status: created ? 201 : 200, headers: { "set-cookie": await sessionCookieHeader(player.id) } },
  );
});
