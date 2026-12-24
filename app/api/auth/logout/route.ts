// Implements: FR-AUTH-003 — xoá session cookie.
import { withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";
import { clearSessionCookieHeader } from "@/modules/auth/actor";

export const POST = withApi(async () => jsonOk({ ok: true }, { headers: { "set-cookie": clearSessionCookieHeader() } }));
