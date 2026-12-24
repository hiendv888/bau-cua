// Implements: FR-SEC-003 — header bảo mật cho mọi response. 'unsafe-inline' cho script/style là cần cho script
// hydrate của Next khi không dùng nonce. connect-src mở thêm Supabase Realtime (https + wss) khi có cấu hình.
export type HeaderPair = { key: string; value: string };

function supabaseOrigins(url: string | undefined): string[] {
  if (!url) return [];
  try {
    const u = new URL(url);
    return [`https://${u.host}`, `wss://${u.host}`];
  } catch {
    return [];
  }
}

export function buildSecurityHeaders({ dev, supabaseUrl }: { dev: boolean; supabaseUrl?: string }): HeaderPair[] {
  const connect = ["'self'", ...supabaseOrigins(supabaseUrl), ...(dev ? ["ws:", "wss:"] : [])];
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "media-src 'self' blob: data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "same-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}
