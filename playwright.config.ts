// Implements: FR-OPS-001, FR-UI-008 — Playwright e2e trên bản build production (`next start`), DB Docker riêng
// `bau_cua_e2e`, realtime tắt (polling). Secret + hash mật khẩu chung sinh ngẫu nhiên mỗi lần nạp config (R10).
// Chạy tuần tự (workers 1): game có ràng buộc "một xới chưa kết thúc" toàn hệ thống nên test không song song được.
import { randomBytes, scryptSync } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

export const E2E_LOGIN = { username: "team", password: "xucxaclaixucxac" };

const port = Number(process.env.E2E_PORT ?? 3200);
const baseURL = `http://localhost:${port}`;
const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgresql://bau_cua:bau_cua@localhost:54330/bau_cua_e2e";
const isCI = Boolean(process.env.CI);
const salt = randomBytes(16);
const passwordHash = ["scrypt", 16384, 8, 1, salt.toString("base64url"), scryptSync(E2E_LOGIN.password, salt, 32, { N: 16384, r: 8, p: 1 }).toString("base64url")].join(":");

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: { baseURL, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next start -p ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      NODE_ENV: "production",
      DATABASE_URL: databaseUrl,
      DIRECT_URL: databaseUrl,
      SESSION_SECRET: randomBytes(32).toString("hex"),
      SHARED_LOGIN_PASSWORD_HASH: passwordHash,
      NEXT_PUBLIC_SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      APP_URL: baseURL,
      LOG_SILENT: "1",
      // Nhịp chờ (mở cược/giữ kết quả) có test integration riêng; e2e tắt để chạy nhanh.
      MIN_BETTING_SECONDS: "0",
      RESULT_HOLD_SECONDS: "0",
    },
  },
});
