// Implements: FR-AUTH-005 — bỏ nhân vật khỏi cookie, giữ trạng thái đăng nhập chung.
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { requireMember, sessionCookieHeader } from "@/modules/auth/actor";

export const POST = withApi(async ({ req }) => {
  await requireMember(req);
  return jsonOk({ ok: true }, { headers: { "set-cookie": await sessionCookieHeader() } });
});
