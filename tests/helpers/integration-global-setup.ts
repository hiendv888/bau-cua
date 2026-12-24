// Implements: FR-OPS-004 — tạo role giả lập Supabase (anon/authenticated) rồi áp migration vào DB test.
import { execSync } from "node:child_process";

export default async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://bau_cua:bau_cua@localhost:54330/bau_cua_test";
  execSync("npx tsx tests/helpers/supabase-roles.mts", { stdio: "pipe", env: { ...process.env, ROLE_DB_URL: url } });
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, DIRECT_URL: url, DATABASE_URL: url } });
}
