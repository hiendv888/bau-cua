// Implements: FR-OPS-004 — env cho project integration: DB test riêng, secret sinh ngẫu nhiên mỗi lần chạy,
// hash mật khẩu chung của test (credential chỉ dùng trong test).
import { randomBytes, scryptSync } from "node:crypto";

export const TEST_LOGIN = { username: "team", password: "xucxaclaixucxac" };

const url = process.env.TEST_DATABASE_URL ?? "postgresql://bau_cua:bau_cua@localhost:54330/bau_cua_test";
const salt = randomBytes(16);
const key = scryptSync(TEST_LOGIN.password, salt, 32, { N: 16384, r: 8, p: 1 });

process.env.DATABASE_URL = url;
process.env.SESSION_SECRET = randomBytes(32).toString("hex");
process.env.SHARED_LOGIN_PASSWORD_HASH = ["scrypt", 16384, 8, 1, salt.toString("base64url"), key.toString("base64url")].join(":");
process.env.STARTING_BALANCE = "100";
process.env.MAX_BET_PER_ROUND = "30";
process.env.HOST_IDLE_SECONDS = "120";
// Nhịp chờ tắt mặc định trong integration; test nhịp riêng bật lại bằng withEnv.
process.env.MIN_BETTING_SECONDS = "0";
process.env.RESULT_HOLD_SECONDS = "0";
process.env.LOG_SILENT = "1";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
