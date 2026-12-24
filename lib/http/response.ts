// Implements: FR-UI-012 — envelope JSON chung: thành công trả object, lỗi trả `{ error: { code, message } }`.
import { AppError, ERROR_CATALOG, type ErrorCode } from "./errors";

const NO_STORE = { "cache-control": "no-store" };

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  for (const [k, v] of Object.entries(NO_STORE)) if (!headers.has(k)) headers.set(k, v);
  return Response.json(data, { ...init, headers });
}

export function jsonError(code: ErrorCode, details?: Record<string, unknown>): Response {
  const { retryAfterSec, ...rest } = (details ?? {}) as Record<string, unknown> & { retryAfterSec?: number };
  const headers = new Headers(NO_STORE);
  if (typeof retryAfterSec === "number") headers.set("retry-after", String(Math.max(1, Math.ceil(retryAfterSec))));
  const body: { error: { code: ErrorCode; message: string; details?: Record<string, unknown> } } = {
    error: { code, message: ERROR_CATALOG[code].message },
  };
  if (Object.keys(rest).length > 0) body.error.details = rest;
  return Response.json(body, { status: ERROR_CATALOG[code].status, headers });
}

export function errorResponse(err: AppError): Response {
  return jsonError(err.code, err.details);
}
