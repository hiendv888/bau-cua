// Implements: FR-SEC-006, R10 — config từ chối secret dán nhầm vào anon key (bundle client).
import { describe, expect, it } from "vitest";
import { ConfigError, looksLikeSecretKey, parseConfig } from "@/lib/config";

const base = {
  DATABASE_URL: "postgresql://x",
  SESSION_SECRET: "s".repeat(32),
  SHARED_LOGIN_PASSWORD_HASH: "scrypt:16384:8:1:a:b",
};
const env = (o: object) => o as unknown as NodeJS.ProcessEnv;
const jwt = (role: string) => `h.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.s`;

describe("config", () => {
  it("parse giá trị mặc định luật game", () => {
    expect(parseConfig(env(base)).game).toEqual({
      startingBalance: 100,
      maxBetPerRound: 30,
      hostIdleSeconds: 120,
      minBettingSeconds: 10,
      resultHoldSeconds: 12,
    });
  });
  it("thiếu biến → ConfigError liệt kê tên, không lộ giá trị", () => {
    try {
      parseConfig(env({ ...base, SESSION_SECRET: "ngan" }));
      throw new Error("không ném");
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      expect((e as ConfigError).missing).toEqual(["SESSION_SECRET"]);
      expect((e as Error).message).not.toContain("ngan");
    }
  });
  it("không có DATABASE_URL thì dùng POSTGRES_PRISMA_URL của Supabase integration", () => {
    const { DATABASE_URL: _omit, ...rest } = base;
    void _omit;
    expect(parseConfig(env({ ...rest, POSTGRES_PRISMA_URL: "postgresql://pooler" })).databaseUrl).toBe("postgresql://pooler");
    expect(() => parseConfig(env(rest))).toThrow(ConfigError);
  });
  it("anon key là service_role/secret → từ chối; anon thật → nhận", () => {
    expect(looksLikeSecretKey("sb_secret_abc")).toBe(true);
    expect(looksLikeSecretKey(jwt("service_role"))).toBe(true);
    expect(looksLikeSecretKey(jwt("anon"))).toBe(false);
    expect(looksLikeSecretKey("sb_publishable_abc")).toBe(false);
    expect(() => parseConfig(env({ ...base, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt("service_role") }))).toThrow(ConfigError);
  });
});
