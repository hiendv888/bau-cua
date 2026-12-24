// Implements: FR-OPS-004 — dựng bàn chơi qua API thật cho integration test.
import { expect } from "vitest";
import { POST as createSession } from "@/app/api/sessions/route";
import { POST as join } from "@/app/api/sessions/[id]/join/route";
import { POST as start } from "@/app/api/sessions/[id]/start/route";
import { POST as startRound } from "@/app/api/sessions/[id]/rounds/route";
import { POST as bet } from "@/app/api/rounds/[id]/bets/route";
import { POST as lock } from "@/app/api/rounds/[id]/lock/route";
import { POST as roll } from "@/app/api/rounds/[id]/roll/route";
import { resetConfigCache } from "@/lib/config";
import { call, cookieFor, createPlayer, newRequestId } from "./db";

export type Seat = { id: string; cookie: string };

export async function seat(nickname?: string, opts?: { lastSeenAt?: Date | null }): Promise<Seat> {
  const p = await createPlayer(nickname, opts);
  return { id: p.id, cookie: await cookieFor(p.id) };
}

/** Host tạo + start xới, `others` join. */
export async function openTable(playerCount = 2) {
  const host = await seat("Chủ Xới");
  const others: Seat[] = [];
  for (let i = 1; i < playerCount; i++) others.push(await seat(`Khách ${i}`));
  const created = await call(createSession, "POST", "/api/sessions", { cookie: host.cookie });
  expect(created.status).toBe(201);
  const sessionId: string = created.body.snapshot.session.id;
  for (const o of others) expect((await call(join, "POST", "/x", { cookie: o.cookie, params: { id: sessionId } })).status).toBe(200);
  expect((await call(start, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } })).status).toBe(200);
  return { host, others, sessionId };
}

export async function openRound(host: Seat, sessionId: string): Promise<string> {
  const r = await call(startRound, "POST", "/x", { cookie: host.cookie, params: { id: sessionId } });
  expect(r.status).toBe(201);
  return r.body.snapshot.round.id;
}

export function placeBet(s: Seat, roundId: string, animal: string, amount: number, requestId = newRequestId()) {
  return call(bet, "POST", "/x", { cookie: s.cookie, params: { id: roundId }, body: { animal, amount, requestId } });
}

export const lockRound = (s: Seat, roundId: string) => call(lock, "POST", "/x", { cookie: s.cookie, params: { id: roundId } });
export const rollRound = (s: Seat, roundId: string) => call(roll, "POST", "/x", { cookie: s.cookie, params: { id: roundId } });

export const balanceOf = (snapshot: { players: { playerId: string; balance: number }[] }, playerId: string) =>
  snapshot.players.find((p) => p.playerId === playerId)?.balance;

/** Chạy `fn` với vài biến env khác (config đọc lại), khôi phục sau. */
export async function withEnv<T>(vars: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  resetConfigCache();
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    resetConfigCache();
  }
}

/** Chạy `fn` với số dư khởi tạo khác (chỉ ảnh hưởng xới/join tạo trong `fn`). */
export async function withStartingBalance<T>(n: number, fn: () => Promise<T>): Promise<T> {
  const prev = process.env.STARTING_BALANCE;
  process.env.STARTING_BALANCE = String(n);
  resetConfigCache();
  try {
    return await fn();
  } finally {
    process.env.STARTING_BALANCE = prev;
    resetConfigCache();
  }
}
