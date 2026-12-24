// Implements: FR-OPS-004 — tiện ích DB cho integration test: reset, factory, cookie, gọi route handler.
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE, newSessionPayload, signSession } from "@/modules/auth/session-cookie";

export const db = () => getDb();

const TABLES = [
  "coin_transactions",
  "bets",
  "game_rounds",
  "host_transfers",
  "session_players",
  "game_sessions",
  "players",
  "rate_limit_buckets",
];

export async function resetDb(): Promise<void> {
  await db().$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

let seq = 0;
export async function createPlayer(nickname?: string, opts: { lastSeenAt?: Date | null } = {}) {
  seq += 1;
  const name = nickname ?? `Người ${seq}`;
  return db().player.create({
    data: {
      nickname: name,
      nicknameKey: name.toLocaleLowerCase("vi-VN"),
      avatar: "😎",
      lastSeenAt: opts.lastSeenAt === undefined ? new Date() : opts.lastSeenAt,
    },
  });
}

export async function cookieFor(playerId?: string): Promise<string> {
  return `${SESSION_COOKIE}=${await signSession(newSessionPayload(playerId), process.env.SESSION_SECRET as string)}`;
}

export const ORIGIN = "http://localhost:3000";

type CallOpts = { cookie?: string; body?: unknown; origin?: string | null; headers?: Record<string, string> };

export function makeRequest(method: string, path: string, opts: CallOpts = {}): Request {
  const headers = new Headers(opts.headers);
  if (opts.cookie) headers.set("cookie", opts.cookie);
  if (opts.origin !== null && method !== "GET") headers.set("origin", opts.origin ?? ORIGIN);
  if (opts.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

type Handler<P> = (req: Request, ctx: { params: Promise<P> }) => Promise<Response>;

export async function call<P = Record<string, never>>(
  handler: Handler<P>,
  method: string,
  path: string,
  opts: CallOpts & { params?: P } = {},
): Promise<{ status: number; body: any; headers: Headers }> { // eslint-disable-line @typescript-eslint/no-explicit-any -- body JSON tuỳ route, test tự kiểm
  const res = await handler(makeRequest(method, path, opts), { params: Promise.resolve((opts.params ?? {}) as P) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

export const newRequestId = () => randomUUID();
