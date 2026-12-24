// Implements: FR-SESS-006, FR-SESS-009, FR-SESS-010, R7, R12 — giao quyền chủ xới (= nhà cái). Chọn người kế nhiệm:
// nhiều xu nhất trong xới (ưu tiên người đang online), hoà → join sớm hơn. Caller đang giữ khoá xới.
import type { HostTransferReason } from "@/generated/prisma/enums";
import type { Tx } from "@/modules/ledger/ledger";
import { ONLINE_WINDOW_SECONDS } from "@/modules/realtime/snapshot";

export async function pickNextHost(
  tx: Tx,
  sessionId: string,
  excludePlayerId: string,
  opts: { minBalance?: number; now?: Date } = {},
): Promise<string | null> {
  const now = opts.now ?? new Date();
  const rows = await tx.sessionPlayer.findMany({
    where: { sessionId, playerId: { not: excludePlayerId }, kickedAt: null, balance: { gte: opts.minBalance ?? 0 } },
    select: { playerId: true, balance: true, joinedAt: true, player: { select: { lastSeenAt: true } } },
  });
  if (rows.length === 0) return null;
  const online = (r: (typeof rows)[number]) =>
    r.player.lastSeenAt !== null && now.getTime() - r.player.lastSeenAt.getTime() <= ONLINE_WINDOW_SECONDS * 1000;
  const pool = rows.some(online) ? rows.filter(online) : rows;
  pool.sort((a, b) => b.balance - a.balance || a.joinedAt.getTime() - b.joinedAt.getTime());
  return pool[0].playerId;
}

/** Đổi chủ xới, reset đồng hồ 2 phút cho chủ xới mới, ghi lịch sử. */
export async function assignHost(
  tx: Tx,
  sessionId: string,
  fromPlayerId: string | null,
  toPlayerId: string,
  reason: HostTransferReason,
  now = new Date(),
): Promise<void> {
  await tx.gameSession.update({ where: { id: sessionId }, data: { hostPlayerId: toPlayerId, hostActionAt: now } });
  await tx.hostTransfer.create({ data: { sessionId, fromPlayerId, toPlayerId, reason } });
}

/** Chủ xới vừa thao tác → đồng hồ 2 phút tính lại. */
export async function touchHost(tx: Tx, sessionId: string, now = new Date()): Promise<void> {
  await tx.gameSession.update({ where: { id: sessionId }, data: { hostActionAt: now } });
}
