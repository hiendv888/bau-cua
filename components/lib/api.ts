// Implements: FR-UI-012 — gọi API cùng origin; lỗi trả `ApiError` mang mã lỗi chuẩn (DESIGN §7).
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const TIMEOUT_MS = 10_000;

export async function api<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("NETWORK", 0, "Mất kết nối mạng.");
  }
  let data: unknown = null;
  try {
    const text = await res.text();
    data = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    throw new ApiError("NETWORK", 0, "Mất kết nối mạng.");
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(err?.code ?? "INTERNAL_ERROR", res.status, err?.message ?? "Đã có lỗi xảy ra.");
  }
  return data as T;
}

/**
 * Gửi lại lệnh khi lỗi mạng/5xx với CÙNG body (cùng idempotency key) — server trả lại kết quả cũ nếu lần trước đã
 * commit, nên không bao giờ trừ xu hai lần (R6, review spec #2).
 */
export async function apiWithRetry<T>(method: "POST" | "DELETE", path: string, body?: unknown, retries = 2): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api<T>(method, path, body);
    } catch (e) {
      const retriable = e instanceof ApiError && (e.code === "NETWORK" || e.status >= 500);
      if (!retriable || attempt >= retries) throw e;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
}
