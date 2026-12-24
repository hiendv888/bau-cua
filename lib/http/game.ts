// Implements: FR-RT-001, FR-RT-005 — tiện ích chung cho route game: id trong path, luật từ config, trả snapshot
// sau commit và phát realtime bằng `after()` (không chặn response).
import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { getConfig } from "@/lib/config";
import type { Db } from "@/lib/db";
import { buildSnapshot, type TableSnapshot } from "@/modules/realtime/snapshot";
import { getPublisher } from "@/modules/realtime/server";
import type { GameRules } from "@/modules/session/service";
import { AppError, type ErrorCode } from "./errors";
import { jsonOk } from "./response";
import { log } from "@/lib/log";

const uuid = z.uuid();

/** Id trong path phải là UUID; sai định dạng → 404 tương ứng (không để Prisma ném 500). */
export function pathId(value: string, notFound: ErrorCode): string {
  if (!uuid.safeParse(value).success) throw new AppError(notFound);
  return value;
}

export function gameRules(): GameRules {
  return getConfig().game;
}

export async function loadSnapshot(db: Db, sessionId: string): Promise<TableSnapshot | null> {
  return buildSnapshot(db, sessionId, getConfig().game);
}

/** Phát snapshot cho mọi client của xới (không chặn response). */
export function publishSnapshot(snapshot: TableSnapshot): void {
  schedulePublish(snapshot);
}

function schedulePublish(snapshot: TableSnapshot): void {
  const publisher = getPublisher();
  if (!publisher.enabled) return;
  const task = () => publisher.publish(snapshot);
  try {
    after(task);
  } catch {
    // Ngoài request scope (test gọi handler trực tiếp): phát luôn, không chờ.
    void task();
  }
}

/** Response chuẩn của lệnh ghi: snapshot mới nhất + phát cho mọi client của xới. */
export async function snapshotResponse(
  db: Db,
  sessionId: string,
  opts: { extra?: Record<string, unknown>; init?: ResponseInit; changed?: boolean } = {},
): Promise<Response> {
  const { extra = {}, init, changed = true } = opts;
  // Lệnh đã commit: lỗi khi dựng snapshot không được biến thành 500 (client tưởng thất bại rồi bấm lại) — trả
  // snapshot null, client tự poll lại (review spec #2).
  let snapshot: TableSnapshot | null = null;
  try {
    snapshot = await loadSnapshot(db, sessionId);
  } catch (err) {
    log.error("snapshot.build_failed", { sessionId, errorName: err instanceof Error ? err.name : typeof err });
  }
  // Lệnh no-op (join lại, cược trùng, khoá lại, lắc trùng) không phát — không đốt quota realtime (review #7).
  if (snapshot && changed) schedulePublish(snapshot);
  return jsonOk({ snapshot, ...extra }, init);
}
