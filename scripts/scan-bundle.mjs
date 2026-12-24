#!/usr/bin/env node
// Implements: FR-SEC-006, NFR-SEC-001
// Quét bundle client (.next/static) tìm secret: tên biến secret, chuỗi dạng API key, và giá trị thật của
// biến secret có trong môi trường build. Có hit → exit 1. Không in giá trị secret ra output.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SECRET_NAMES = /\b(SESSION_SECRET|SHARED_LOGIN_PASSWORD_HASH|DATABASE_URL|DIRECT_URL|POSTGRES_(PRISMA_URL|URL_NON_POOLING|URL|PASSWORD)|SUPABASE_(SECRET_KEY|SERVICE_ROLE_KEY|JWT_SECRET))\b/;
const KEY_LITERAL = /\b(sb_secret_[A-Za-z0-9_-]{20,}|scrypt:\d+:\d+:\d+:)/;
const SECRET_ENV = /(KEY|SECRET|PASSWORD|PASSWORD_HASH|TOKEN|DATABASE_URL|DIRECT_URL|POSTGRES_.*URL)$/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(js|mjs|css|html|json|txt|map)$/.test(name)) yield p;
  }
}

/**
 * @param {string} dir
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ file: string; rule: string; name?: string }[]}
 */
export function scanDirectory(dir, env = process.env) {
  // Giá trị đã công khai có chủ đích qua NEXT_PUBLIC_* (vd anon key Supabase, cũng nằm ở SUPABASE_ANON_KEY) không
  // phải secret — bỏ qua để không báo động giả.
  const publicValues = new Set(
    Object.entries(env)
      .filter(([k, v]) => k.startsWith("NEXT_PUBLIC_") && typeof v === "string" && v.length > 0)
      .map(([, v]) => v),
  );
  const values = Object.entries(env)
    .filter(
      ([k, v]) =>
        SECRET_ENV.test(k) && !k.startsWith("NEXT_PUBLIC_") && typeof v === "string" && v.length >= 16 && !publicValues.has(v),
    )
    .map(([k, v]) => ({ name: k, value: v }));
  const hits = [];
  for (const file of walk(dir)) {
    const text = readFileSync(file, "utf8");
    const rel = relative(dir, file);
    if (SECRET_NAMES.test(text)) hits.push({ file: rel, rule: "secret-name" });
    if (KEY_LITERAL.test(text)) hits.push({ file: rel, rule: "key-literal" });
    for (const { name, value } of values) if (text.includes(value)) hits.push({ file: rel, rule: "env-value", name });
  }
  return hits;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2] ?? ".next/static";
  try {
    statSync(dir);
  } catch {
    console.error(`scan-bundle: không thấy ${dir} — chạy npm run build trước`);
    process.exit(2);
  }
  const hits = scanDirectory(dir);
  for (const h of hits) console.error(`scan-bundle: ${h.rule}${h.name ? ` (${h.name})` : ""} trong ${h.file}`);
  console.log(`scan-bundle: ${hits.length} hit`);
  process.exit(hits.length ? 1 : 0);
}
