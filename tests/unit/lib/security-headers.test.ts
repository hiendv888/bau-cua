// Implements: FR-SEC-003 — CSP mở connect-src cho Supabase khi có cấu hình, chặn frame.
import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "@/lib/security-headers";

const csp = (h: { key: string; value: string }[]) => h.find((x) => x.key === "Content-Security-Policy")?.value ?? "";

describe("security headers", () => {
  it("có Supabase → connect-src https + wss", () => {
    const v = csp(buildSecurityHeaders({ dev: false, supabaseUrl: "https://abc.supabase.co" }));
    expect(v).toContain("connect-src 'self' https://abc.supabase.co wss://abc.supabase.co");
    expect(v).toContain("frame-ancestors 'none'");
    expect(v).not.toContain("unsafe-eval");
  });
  it("không Supabase → connect-src chỉ self", () => {
    expect(csp(buildSecurityHeaders({ dev: false }))).toContain("connect-src 'self';");
  });
});
