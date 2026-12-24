// Implements: FR-SEC-002, FR-OPS-005 — lớp chung cho mọi route handler: request id, kiểm Origin cho
// mutation (CSRF), parse Zod, map lỗi theo DESIGN §7/§9.
import { randomUUID } from "node:crypto";
import { ZodError, type ZodType } from "zod";
import { ConfigError } from "@/lib/config";
import { log } from "@/lib/log";
import { AppError } from "./errors";
import { getClientIp } from "./ip";
import { errorResponse, jsonError } from "./response";

const MUTATIONS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export type ApiContext<P> = { req: Request; params: P; requestId: string; ip: string };
type RouteContext<P> = { params: Promise<P> };

class InvalidJsonError extends Error {}

/** Parse body JSON theo schema; lỗi parse hoặc schema → 400 VALIDATION_ERROR. */
export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    const text = await req.text();
    raw = text.trim() === "" ? {} : JSON.parse(text);
  } catch {
    throw new InvalidJsonError("invalid json");
  }
  return schema.parse(raw);
}

export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(new URL(req.url).searchParams.entries()));
}

function allowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>([new URL(req.url).origin]);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
    origins.add(`${proto}://${host}`);
  }
  for (const v of [process.env.APP_URL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (!v) continue;
    try {
      origins.add(new URL(v.startsWith("http") ? v : `https://${v}`).origin);
    } catch {
      log.warn("config.invalid_origin", { route: "withApi" });
    }
  }
  return origins;
}

/** true khi request ghi đến từ site khác (FR-SEC-002). */
export function isCrossSite(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (origin) return !allowedOrigins(req).has(origin);
  return req.headers.get("sec-fetch-site") === "cross-site";
}

export function withApi<P = Record<string, never>>(handler: (ctx: ApiContext<P>) => Promise<Response>) {
  return async (req: Request, routeCtx: RouteContext<P>): Promise<Response> => {
    const requestId = randomUUID();
    const route = new URL(req.url).pathname;
    let res: Response;
    try {
      if (MUTATIONS.has(req.method) && isCrossSite(req)) {
        res = jsonError("CSRF_REJECTED");
      } else {
        const params = (await routeCtx?.params) ?? ({} as P);
        res = await handler({ req, params, requestId, ip: getClientIp(req) });
      }
    } catch (err) {
      res = toErrorResponse(err, { requestId, route, method: req.method });
    }
    res.headers.set("x-request-id", requestId);
    return res;
  };
}

export function toErrorResponse(err: unknown, meta: { requestId: string; route: string; method: string }): Response {
  if (err instanceof AppError) return errorResponse(err);
  if (err instanceof ZodError || err instanceof InvalidJsonError) {
    const fields = err instanceof ZodError ? [...new Set(err.issues.map((i) => i.path.join(".")))] : [];
    return jsonError("VALIDATION_ERROR", fields.length ? { fields } : undefined);
  }
  if (err instanceof ConfigError) {
    log.error("config.invalid", { ...meta, errorName: "ConfigError", count: err.missing.length });
    return jsonError("SERVICE_UNAVAILABLE");
  }
  // Không log message gốc: lỗi Prisma có thể chứa giá trị dữ liệu.
  log.error("api.unhandled_error", { ...meta, errorName: err instanceof Error ? err.name : typeof err });
  return jsonError("INTERNAL_ERROR");
}
