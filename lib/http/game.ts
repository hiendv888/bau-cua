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
  extra: Record<string, unknown> = {},
  init?: ResponseInit,
): Promise<Response> {
  const snapshot = await loadSnapshot(db, sessionId);
  if (snapshot) schedulePublish(snapshot);
  return jsonOk({ snapshot, ...extra }, init);
}
