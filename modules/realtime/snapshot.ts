// Implements: FR-RT-001, FR-RT-005, FR-STAT-001, FR-ROUND-006, R11, NFR-SEC-005 — snapshot công khai của bàn.
// Đọc trong một transaction Repeatable Read để mọi phần cùng một thời điểm. Không chứa PIN, cookie, bet id.
import "server-only";
import type { Db } from "@/lib/db";
import { formatDateOnly } from "@/lib/time";
import type { Animal } from "@/modules/game/animals";
import { CHIP_VALUES } from "@/modules/game/chips";
import { roundTaunts } from "@/modules/game/taunts";
import { toRoundView, type RoundView } from "@/modules/round/view";

export const ONLINE_WINDOW_SECONDS = 45;
export const RECENT_ROUNDS = 10;

export type SnapshotPlayer = {
  playerId: string;
  nickname: string;
  avatar: string;
  balance: number;
  startingBalance: number;
  joinedAt: string;
  lastSeenAt: string | null;
};

export type TableSnapshot = {
  version: number;
  serverTime: string;
  session: {
    id: string;
    gameDate: string;
    status: "WAITING" | "ACTIVE" | "FINISHED";
    hostPlayerId: string;
    /** Quá mốc này mà chủ xới chưa thao tác → quyền chủ xới tự chuyển (FR-SESS-009). */
    hostDeadlineAt: string;
    startedAt: string | null;
    endedAt: string | null;
    roundsPlayed: number;
  };
  config: {
    chips: number[];
    maxBetPerRound: number;
    startingBalance: number;
    hostIdleSeconds: number;
    minBettingSeconds: number;
    resultHoldSeconds: number;
    onlineWindowSeconds: number;
  };
  players: SnapshotPlayer[];
  /** playerId theo thứ hạng (net giảm dần → số dư → join sớm) — client không tự xếp hạng (R2). */
  ranking: string[];
  round: RoundView | null;
  recentRounds: { number: number; dice: Animal[] }[];
};

export type SnapshotRules = {
  maxBetPerRound: number;
  startingBalance: number;
  hostIdleSeconds: number;
  minBettingSeconds: number;
  resultHoldSeconds: number;
};

/** Gắn câu trêu cho lượt đã lắc (server dựng một lần, cả bàn thấy giống nhau — FR-UI-014). */
function withTaunts(view: RoundView, players: { playerId: string; nickname: string; balance: number }[]): RoundView {
  if (view.status !== "SETTLED" || !view.dice || !view.results) return view;
  return {
    ...view,
    taunts: roundTaunts({
      roundId: view.id,
      dice: view.dice,
      bankerPlayerId: view.bankerPlayerId,
      results: view.results,
      stakes: view.stakes,
      players,
    }),
  };
}

export async function buildSnapshot(db: Db, sessionId: string, rules: SnapshotRules): Promise<TableSnapshot | null> {
  return db.$transaction(
    async (tx) => {
      const s = await tx.gameSession.findUnique({
        where: { id: sessionId },
        include: {
          players: {
            where: { kickedAt: null },
            orderBy: { joinedAt: "asc" },
            include: { player: { select: { nickname: true, avatar: true, lastSeenAt: true } } },
          },
        },
      });
      if (!s) return null;
      const [current, recent, roundsPlayed] = await Promise.all([
        tx.gameRound.findFirst({
          where: { sessionId },
          orderBy: { roundNumber: "desc" },
          include: { bets: { select: { playerId: true, animal: true, amount: true, status: true, payout: true } } },
        }),
        tx.gameRound.findMany({
          where: { sessionId, status: "SETTLED" },
          orderBy: { roundNumber: "desc" },
          take: RECENT_ROUNDS,
          select: { roundNumber: true, dice: true },
        }),
        tx.gameRound.count({ where: { sessionId, status: "SETTLED" } }),
      ]);
      return {
        version: s.version,
        serverTime: new Date().toISOString(),
        session: {
          id: s.id,
          gameDate: formatDateOnly(s.gameDate),
          status: s.status,
          hostPlayerId: s.hostPlayerId,
          hostDeadlineAt: new Date(s.hostActionAt.getTime() + rules.hostIdleSeconds * 1000).toISOString(),
          startedAt: s.startedAt?.toISOString() ?? null,
          endedAt: s.endedAt?.toISOString() ?? null,
          roundsPlayed,
        },
        config: {
          chips: [...CHIP_VALUES],
          maxBetPerRound: rules.maxBetPerRound,
          startingBalance: rules.startingBalance,
          hostIdleSeconds: rules.hostIdleSeconds,
          minBettingSeconds: rules.minBettingSeconds,
          resultHoldSeconds: rules.resultHoldSeconds,
          onlineWindowSeconds: ONLINE_WINDOW_SECONDS,
        },
        players: s.players.map((sp) => ({
          playerId: sp.playerId,
          nickname: sp.player.nickname,
          avatar: sp.player.avatar,
          balance: sp.balance,
          startingBalance: sp.startingBalance,
          joinedAt: sp.joinedAt.toISOString(),
          lastSeenAt: sp.player.lastSeenAt?.toISOString() ?? null,
        })),
        ranking: [...s.players]
          .sort(
            (a, b) =>
              b.balance - b.startingBalance - (a.balance - a.startingBalance) ||
              b.balance - a.balance ||
              a.joinedAt.getTime() - b.joinedAt.getTime(),
          )
          .map((sp) => sp.playerId),
        round: current ? withTaunts(
          toRoundView(
            { ...current, dice: current.dice as Animal[] },
            current.bets.map((b) => ({ ...b, animal: b.animal as Animal })),
          ),
          s.players.map((sp) => ({ playerId: sp.playerId, nickname: sp.player.nickname, balance: sp.balance })),
        ) : null,
        recentRounds: recent.map((r) => ({ number: r.roundNumber, dice: r.dice as Animal[] })),
      } satisfies TableSnapshot;
    },
    { isolationLevel: "RepeatableRead" },
  );
}
