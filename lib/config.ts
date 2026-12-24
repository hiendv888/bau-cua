// Implements: FR-OPS-005, FR-SEC-004, FR-SEC-006 — cấu hình server-only, validate bằng Zod.
// Không bao giờ đưa giá trị env vào message lỗi (R10).
import "server-only";
import { z } from "zod";

export class ConfigError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Cấu hình thiếu hoặc không hợp lệ: ${missing.join(", ")}`);
    this.name = "ConfigError";
  }
}

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const positiveInt = (def: number) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v.trim() === "") return def;
      const n = Number(v);
      if (!Number.isInteger(n) || n <= 0) {
        ctx.addIssue({ code: "custom", message: "invalid integer" });
        return z.NEVER;
      }
      return n;
    });

const nonNegativeInt = (def: number) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v.trim() === "") return def;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) {
        ctx.addIssue({ code: "custom", message: "invalid integer" });
        return z.NEVER;
      }
      return n;
    });

const envSchema = z.object({
  // Local/CI đặt DATABASE_URL; Vercel dùng biến do Supabase integration quản lý (tự cập nhật khi rotate).
  DATABASE_URL: optionalString,
  POSTGRES_PRISMA_URL: optionalString,
  DATABASE_CA_CERT: optionalString,
  SESSION_SECRET: z.string().min(32),
  SHARED_LOGIN_PASSWORD_HASH: z.string().startsWith("scrypt:"),
  STARTING_BALANCE: positiveInt(100),
  MAX_BET_PER_ROUND: positiveInt(30),
  HOST_IDLE_SECONDS: positiveInt(120),
  // Nhịp chơi (INPUT 2026-12-24 "chậm lại mỗi lượt"): mở cược tối thiểu, giữ kết quả tối thiểu trước lượt sau.
  MIN_BETTING_SECONDS: nonNegativeInt(10),
  RESULT_HOLD_SECONDS: nonNegativeInt(12),
  NEXT_PUBLIC_SUPABASE_URL: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  NODE_ENV: z.string().optional(),
});

export type AppConfig = {
  databaseUrl: string;
  databaseCaCert: string | undefined;
  sessionSecret: string;
  /** Hash mật khẩu chung — tên đăng nhập do mỗi người tự đặt (INPUT 2026-12-24). */
  sharedPasswordHash: string;
  game: {
    startingBalance: number;
    maxBetPerRound: number;
    hostIdleSeconds: number;
    minBettingSeconds: number;
    resultHoldSeconds: number;
  };
  realtime: { supabaseUrl: string; serviceKey: string } | null;
  secureCookies: boolean;
};

let cached: { env: NodeJS.ProcessEnv; config: AppConfig } | null = null;

export function looksLikeSecretKey(key: string | undefined): boolean {
  if (!key) return false;
  if (key.startsWith("sb_secret_")) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

export function parseConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError([...new Set(parsed.error.issues.map((i) => String(i.path[0])))]);
  }
  const e = parsed.data;
  const databaseUrl = e.DATABASE_URL ?? e.POSTGRES_PRISMA_URL;
  if (!databaseUrl) throw new ConfigError(["DATABASE_URL"]);
  // Anon key nằm trong bundle client: lỡ dán service key/secret key vào đây là lộ quyền ghi DB (review bảo mật #11).
  if (looksLikeSecretKey(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) throw new ConfigError(["NEXT_PUBLIC_SUPABASE_ANON_KEY"]);
  return {
    databaseUrl,
    databaseCaCert: e.DATABASE_CA_CERT,
    sessionSecret: e.SESSION_SECRET,
    sharedPasswordHash: e.SHARED_LOGIN_PASSWORD_HASH,
    game: {
      startingBalance: e.STARTING_BALANCE,
      maxBetPerRound: e.MAX_BET_PER_ROUND,
      hostIdleSeconds: e.HOST_IDLE_SECONDS,
      minBettingSeconds: e.MIN_BETTING_SECONDS,
      resultHoldSeconds: e.RESULT_HOLD_SECONDS,
    },
    realtime:
      e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY
        ? { supabaseUrl: e.NEXT_PUBLIC_SUPABASE_URL, serviceKey: e.SUPABASE_SERVICE_ROLE_KEY }
        : null,
    secureCookies: e.NODE_ENV === "production",
  };
}

/** Config của process hiện tại; parse lại khi object env đổi (test thay `process.env`). */
export function getConfig(): AppConfig {
  if (!cached || cached.env !== process.env) cached = { env: process.env, config: parseConfig(process.env) };
  return cached.config;
}

/** Xoá cache — test đổi giá trị env tại chỗ thì gọi hàm này. */
export function resetConfigCache(): void {
  cached = null;
}
