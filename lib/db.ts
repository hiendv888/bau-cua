// Implements: FR-OPS-003, FR-OPS-004 — PrismaClient singleton (server-only). Domain service nhận client qua tham số.
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getConfig } from "@/lib/config";
import { buildPgConfig } from "@/lib/db-connection";
import { log } from "@/lib/log";

export type Db = PrismaClient;

const globalForDb = globalThis as unknown as { bauCuaDb?: PrismaClient };

export function createDb(url: string, caCert?: string): PrismaClient {
  const conn = buildPgConfig(url, caCert);
  if (conn.tls && !conn.verified) log.warn("db.tls_unverified", { result: "set DATABASE_CA_CERT" });
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: conn.connectionString, ssl: conn.ssl }) });
}

export function getDb(): PrismaClient {
  if (!globalForDb.bauCuaDb) {
    const cfg = getConfig();
    globalForDb.bauCuaDb = createDb(cfg.databaseUrl, cfg.databaseCaCert);
  }
  return globalForDb.bauCuaDb;
}
