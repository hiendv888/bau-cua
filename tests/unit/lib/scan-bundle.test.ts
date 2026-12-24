// Implements: FR-SEC-006, NFR-SEC-001 — quét bundle: bắt giá trị secret, bỏ qua giá trị đã công khai qua NEXT_PUBLIC_*.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanDirectory } from "../../../scripts/scan-bundle.mjs";

describe("scan-bundle", () => {
  it("anon key trùng NEXT_PUBLIC_* không bị báo; service key thật thì bị báo", () => {
    const dir = mkdtempSync(join(tmpdir(), "scan-"));
    const anon = "eyJhbGciOiJIUzI1NiJ9.anon-public-value-xyz";
    const service = "eyJhbGciOiJIUzI1NiJ9.service-role-secret-abc";
    writeFileSync(join(dir, "a.js"), `const k="${anon}";`);
    const env = { NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service };
    expect(scanDirectory(dir, env)).toEqual([]);
    writeFileSync(join(dir, "b.js"), `const s="${service}";`);
    expect(scanDirectory(dir, env)).toEqual([{ file: "b.js", rule: "env-value", name: "SUPABASE_SERVICE_ROLE_KEY" }]);
  });
});
