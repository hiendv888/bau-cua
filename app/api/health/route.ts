// Implements: FR-OPS-002 — health check: DB truy vấn được → 200, không thì 503; không lộ chi tiết lỗi.
import { getDb } from "@/lib/db";
import { log } from "@/lib/log";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    log.error("health.db_failed", { errorName: err instanceof Error ? err.name : typeof err });
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
