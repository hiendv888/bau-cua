// Implements: FR-BET-006, FR-BET-007, FR-SESS-006, R5 — điểm tuần tự hoá duy nhất của mọi lệnh ghi lên một xới:
// khoá dòng game_sessions (SELECT … FOR UPDATE) đầu transaction, bump version khi có thay đổi (DESIGN §1, §5).
import type { SessionStatus } from "@/generated/prisma/enums";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import type { Tx } from "@/modules/ledger/ledger";

export type LockedSession = {
  id: string;
  status: SessionStatus;
  hostPlayerId: string;
  version: number;
};

export type LockedResult<T> = { result: T; changed: boolean };

export async function withSessionLock<T>(
  db: Db,
  sessionId: string,
  fn: (tx: Tx, session: LockedSession) => Promise<LockedResult<T>>,
): Promise<{ result: T; changed: boolean; version: number }> {
  return db.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; status: SessionStatus; host_player_id: string; version: number }[]>`
        SELECT "id", "status", "host_player_id", "version" FROM "game_sessions" WHERE "id" = ${sessionId}::uuid FOR UPDATE`;
      const row = rows[0];
      if (!row) throw new AppError("SESSION_NOT_FOUND");
      const session: LockedSession = {
        id: row.id,
        status: row.status,
        hostPlayerId: row.host_player_id,
        version: row.version,
      };
      const { result, changed } = await fn(tx, session);
      if (!changed) return { result, changed, version: session.version };
      const bumped = await tx.gameSession.update({
        where: { id: sessionId },
        data: { version: { increment: 1 } },
        select: { version: true },
      });
      return { result, changed, version: bumped.version };
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

/** Mọi lệnh ghi lên xới đã kết thúc bị từ chối (FR-SESS-008, R8). */
export function assertNotFinished(session: LockedSession): void {
  if (session.status === "FINISHED") throw new AppError("SESSION_FINISHED");
}

/** Quyền host đọc từ DB trong transaction, không từ client (R7). */
export function assertHost(session: LockedSession, actorPlayerId: string): void {
  if (session.hostPlayerId !== actorPlayerId) throw new AppError("NOT_HOST");
}
