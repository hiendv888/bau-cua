// Implements: FR-STAT-003, FR-STAT-005, FR-STAT-006, FR-LEDG-006 — đọc DB cho tổng kết, lịch sử, ledger của tôi.
import "server-only";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { formatDateOnly } from "@/lib/time";
import { assignTitles, computePlayerStats, computeTotals, type PlayerStats, type SummaryTotals, type Title } from "./compute";

export type SessionSummary = {
  session: { id: string; gameDate: string; status: string; startedAt: string | null; endedAt: string | null; hostPlayerId: string };
  provisional: boolean;
  roundsPlayed: number;
  ranking: PlayerStats[];
  podium: PlayerStats[];
  titles: Title[];
  totals: SummaryTotals;
  hostTransfers: { from: string | null; to: string; reason: string; at: string }[];
};

export async function loadSummary(db: Db, sessionId: string): Promise<SessionSummary> {
  const s = await db.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      players: { include: { player: { select: { nickname: true, avatar: true } } } },
      hostTransfers: {
        orderBy: { createdAt: "asc" },
        include: { fromPlayer: { select: { nickname: true } }, toPlayer: { select: { nickname: true } } },
      },
    },
  });
  if (!s) throw new AppError("SESSION_NOT_FOUND");
  const [bets, roundsPlayed, pending, banking] = await Promise.all([
    db.bet.findMany({
      where: { round: { sessionId }, status: { in: ["WON", "LOST"] } },
      select: { playerId: true, amount: true, status: true, payout: true, round: { select: { roundNumber: true } } },
    }),
    db.gameRound.count({ where: { sessionId, status: "SETTLED" } }),
    db.bet.groupBy({ by: ["playerId"], where: { round: { sessionId }, status: "PLACED" }, _sum: { amount: true } }),
    db.coinTransaction.groupBy({
      by: ["playerId"],
      where: { sessionId, type: { in: ["HOST_COLLECT", "HOST_PAYOUT"] } },
      _sum: { amount: true },
    }),
  ]);
  const bankerOf = new Map(banking.map((g) => [g.playerId, g._sum.amount ?? 0]));
  const pendingOf = new Map(pending.map((g) => [g.playerId, g._sum.amount ?? 0]));
  const players = s.players.map((sp) => ({
    playerId: sp.playerId,
    nickname: sp.player.nickname,
    avatar: sp.player.avatar,
    startingBalance: sp.startingBalance,
    balance: sp.balance,
    joinedAt: sp.joinedAt.toISOString(),
    pendingStake: pendingOf.get(sp.playerId) ?? 0,
    bankerNet: bankerOf.get(sp.playerId) ?? 0,
  }));
  const ranking = computePlayerStats(
    players,
    bets.map((b) => ({ playerId: b.playerId, roundNumber: b.round.roundNumber, amount: b.amount, status: b.status, payout: b.payout })),
  );
  return {
    session: {
      id: s.id,
      gameDate: formatDateOnly(s.gameDate),
      status: s.status,
      startedAt: s.startedAt?.toISOString() ?? null,
      endedAt: s.endedAt?.toISOString() ?? null,
      hostPlayerId: s.hostPlayerId,
    },
    provisional: s.status !== "FINISHED",
    roundsPlayed,
    ranking,
    podium: ranking.slice(0, 3),
    titles: assignTitles(ranking),
    totals: computeTotals(players),
    hostTransfers: s.hostTransfers.map((h) => ({
      from: h.fromPlayer?.nickname ?? null,
      to: h.toPlayer.nickname,
      reason: h.reason,
      at: h.createdAt.toISOString(),
    })),
  };
}

export type SessionListItem = {
  id: string;
  gameDate: string;
  status: string;
  players: number;
  roundsPlayed: number;
  leader: { nickname: string; avatar: string; net: number } | null;
};

/** Lịch sử các xới, mới nhất trước (FR-STAT-005). */
export async function listSessions(db: Db, take = 400): Promise<SessionListItem[]> {
  const sessions = await db.gameSession.findMany({
    orderBy: { gameDate: "desc" },
    take,
    include: {
      players: { select: { balance: true, startingBalance: true, joinedAt: true, player: { select: { nickname: true, avatar: true } } } },
      _count: { select: { rounds: { where: { status: "SETTLED" } } } },
    },
  });
  return sessions.map((s) => {
    const leader = [...s.players].sort(
      (a, b) => b.balance - b.startingBalance - (a.balance - a.startingBalance) || a.joinedAt.getTime() - b.joinedAt.getTime(),
    )[0];
    return {
      id: s.id,
      gameDate: formatDateOnly(s.gameDate),
      status: s.status,
      players: s.players.length,
      roundsPlayed: s._count.rounds,
      leader: leader
        ? { nickname: leader.player.nickname, avatar: leader.player.avatar, net: leader.balance - leader.startingBalance }
        : null,
    };
  });
}

export type LedgerItem = { id: string; type: string; amount: number; balanceAfter: number; roundNumber: number | null; at: string };

/** Giao dịch xu của CHÍNH player trong xới (R7: playerId từ cookie). */
export async function myLedger(db: Db, sessionId: string, playerId: string): Promise<LedgerItem[]> {
  const rows = await db.coinTransaction.findMany({
    where: { sessionId, playerId },
    orderBy: { id: "desc" },
    take: 2000,
    select: { id: true, type: true, amount: true, balanceAfter: true, createdAt: true, round: { select: { roundNumber: true } } },
  });
  return rows.map((r) => ({
    id: r.id.toString(),
    type: r.type,
    amount: r.amount,
    balanceAfter: r.balanceAfter,
    roundNumber: r.round?.roundNumber ?? null,
    at: r.createdAt.toISOString(),
  }));
}
