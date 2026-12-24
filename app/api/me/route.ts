// Implements: FR-AUTH-005 — nhân vật hiện tại của trình duyệt (null nếu chưa chọn hoặc đã bị xoá).
import { getDb } from "@/lib/db";
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requireMember } from "@/modules/auth/actor";

export const GET = withApi(async ({ req }) => {
  const m = await requireMember(req);
  const p = m.playerId
    ? await getDb().player.findUnique({
        where: { id: m.playerId },
        select: { id: true, nickname: true, avatar: true, pinHash: true },
      })
    : null;
  return jsonOk({ player: p ? { id: p.id, nickname: p.nickname, avatar: p.avatar, hasPin: p.pinHash !== null } : null });
});
