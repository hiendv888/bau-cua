// Implements: FR-SEC-002 — withApi: chặn mutation khác origin, map lỗi về envelope chuẩn.
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError } from "@/lib/http/errors";
import { isCrossSite, parseJson, withApi } from "@/lib/http/handler";
import { jsonOk } from "@/lib/http/response";

const ok = withApi(async () => jsonOk({ ok: true }));
const ctx = { params: Promise.resolve({}) };

describe("withApi", () => {
  it("POST từ origin lạ → 403 CSRF_REJECTED", async () => {
    const res = await ok(new Request("http://localhost:3000/api/x", { method: "POST", headers: { origin: "https://evil.test" } }), ctx);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("CSRF_REJECTED");
  });
  it("POST cùng origin → qua", async () => {
    const res = await ok(new Request("http://localhost:3000/api/x", { method: "POST", headers: { origin: "http://localhost:3000" } }), ctx);
    expect(res.status).toBe(200);
  });
  it("không có Origin nhưng Sec-Fetch-Site cross-site → chặn", () => {
    expect(isCrossSite(new Request("http://localhost/api", { method: "POST", headers: { "sec-fetch-site": "cross-site" } }))).toBe(true);
  });
  it("GET không cần Origin", async () => {
    const res = await ok(new Request("http://localhost:3000/api/x"), ctx);
    expect(res.status).toBe(200);
  });
  it("AppError → status + code; ZodError → 400; lỗi lạ → 500 không lộ message", async () => {
    const h1 = withApi(async () => {
      throw new AppError("INSUFFICIENT_BALANCE");
    });
    const r1 = await h1(new Request("http://localhost/api"), ctx);
    expect(r1.status).toBe(409);
    expect((await r1.json()).error.code).toBe("INSUFFICIENT_BALANCE");
    const h2 = withApi(async ({ req }) => jsonOk(await parseJson(req, z.object({ a: z.number() }))));
    const r2 = await h2(new Request("http://localhost/api", { method: "POST", body: "{\"a\":\"x\"}", headers: { origin: "http://localhost" } }), ctx);
    expect(r2.status).toBe(400);
    process.env.LOG_SILENT = "1";
    const h3 = withApi(async () => {
      throw new Error("db password=secret leaked");
    });
    const r3 = await h3(new Request("http://localhost/api"), ctx);
    expect(r3.status).toBe(500);
    expect(await r3.text()).not.toContain("secret");
  });
});
