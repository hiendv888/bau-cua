// Implements: FR-STAT-001, FR-STAT-002, FR-STAT-003, FR-STAT-004 — chỉ số, xếp hạng, danh hiệu. Chủ xới làm cái nên
// tổng xu của xới được bảo toàn (INPUT 2026-12-24); `bankerNet` = lãi/lỗ của người đó trong các lượt làm cái.
// Hàm thuần (golden test được); dữ liệu vào là cược đã settlement, không tính cược huỷ/hoàn.

export type StatPlayer = {
  playerId: string;
  nickname: string;
  avatar: string;
  startingBalance: number;
  balance: number;
  joinedAt: string;
  /** Xu đang nằm trong cược chưa lắc (tổng kết tạm tính) — vẫn là của người chơi. */
  pendingStake?: number;
  /** Lãi/lỗ khi làm cái (tổng HOST_COLLECT + HOST_PAYOUT). */
  bankerNet?: number;
};

export type StatBet = { playerId: string; roundNumber: number; amount: number; status: string; payout: number | null };

export type PlayerStats = StatPlayer & {
  rank: number;
  net: number;
  totalBet: number;
  totalReturned: number;
  totalWon: number;
  totalLost: number;
  rounds: number;
  roundsWon: number;
  winRate: number;
  biggestWin: number | null;
  blankRounds: number;
};

export type TitleKey = "king" | "shark" | "lucky" | "tycoon" | "sponsor" | "offering" | "banker";
export type Title = { key: TitleKey; emoji: string; label: string; description: string; playerId: string };

export const TITLE_DEFS: Record<TitleKey, { emoji: string; label: string; description: string }> = {
  king: { emoji: "👑", label: "Vua Bầu Cua", description: "Lãi ròng cao nhất" },
  shark: { emoji: "🦈", label: "Cá mập săn mồi", description: "Thắng đậm nhất một lượt" },
  lucky: { emoji: "🍀", label: "Thần may mắn", description: "Tỉ lệ lượt thắng cao nhất" },
  tycoon: { emoji: "🤑", label: "Đại gia xới làng", description: "Chịu chơi nhất — tổng cược cao nhất" },
  sponsor: { emoji: "💸", label: "Người tài trợ cuộc vui", description: "Lỗ nhiều nhất" },
  offering: { emoji: "🥲", label: "Thánh cúng xu", description: "Nhiều lượt trắng tay nhất" },
  banker: { emoji: "🏦", label: "Nhà cái phát tài", description: "Làm cái lãi nhiều nhất" },
};

export const LUCKY_MIN_ROUNDS = 3;

export function computePlayerStats(players: readonly StatPlayer[], bets: readonly StatBet[]): PlayerStats[] {
  const settled = bets.filter((b) => b.status === "WON" || b.status === "LOST");
  const stats = players.map((p) => {
    const mine = settled.filter((b) => b.playerId === p.playerId);
    const byRound = new Map<number, { staked: number; payout: number; anyWon: boolean; allLost: boolean }>();
    for (const b of mine) {
      const r = byRound.get(b.roundNumber) ?? { staked: 0, payout: 0, anyWon: false, allLost: true };
      r.staked += b.amount;
      r.payout += b.payout ?? 0;
      if (b.status === "WON") {
        r.anyWon = true;
        r.allLost = false;
      }
      byRound.set(b.roundNumber, r);
    }
    const roundNets = [...byRound.values()].map((r) => r.payout - r.staked);
    const best = roundNets.length ? Math.max(...roundNets) : 0;
    const rounds = byRound.size;
    const roundsWon = [...byRound.values()].filter((r) => r.anyWon).length;
    return {
      ...p,
      rank: 0,
      net: p.balance + (p.pendingStake ?? 0) - p.startingBalance,
      totalBet: mine.reduce((s, b) => s + b.amount, 0),
      totalReturned: mine.reduce((s, b) => s + (b.payout ?? 0), 0),
      totalWon: mine.filter((b) => b.status === "WON").reduce((s, b) => s + (b.payout ?? 0) - b.amount, 0),
      totalLost: mine.filter((b) => b.status === "LOST").reduce((s, b) => s + b.amount, 0),
      rounds,
      roundsWon,
      winRate: rounds > 0 ? roundsWon / rounds : 0,
      biggestWin: best > 0 ? best : null,
      blankRounds: [...byRound.values()].filter((r) => r.allLost).length,
    };
  });
  stats.sort((a, b) => b.net - a.net || b.balance - a.balance || a.joinedAt.localeCompare(b.joinedAt));
  stats.forEach((s, i) => (s.rank = i + 1));
  return stats;
}

/** Người tốt nhất theo `score` (lớn hơn tốt hơn), hoà → join sớm hơn; `eligible` lọc điều kiện. */
function pick(stats: readonly PlayerStats[], score: (s: PlayerStats) => number, eligible: (s: PlayerStats) => boolean) {
  const byJoin = [...stats].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  let best: PlayerStats | null = null;
  for (const s of byJoin) if (eligible(s) && (!best || score(s) > score(best))) best = s;
  return best;
}

export function assignTitles(stats: readonly PlayerStats[]): Title[] {
  const rules: [TitleKey, (s: PlayerStats) => number, (s: PlayerStats) => boolean][] = [
    ["king", (s) => s.net, (s) => s.net > 0],
    ["shark", (s) => s.biggestWin ?? 0, (s) => (s.biggestWin ?? 0) > 0],
    ["lucky", (s) => s.winRate, (s) => s.rounds >= LUCKY_MIN_ROUNDS && s.winRate > 0],
    ["tycoon", (s) => s.totalBet, (s) => s.totalBet > 0],
    ["sponsor", (s) => -s.net, (s) => s.net < 0],
    ["offering", (s) => s.blankRounds, (s) => s.blankRounds >= 1],
    ["banker", (s) => s.bankerNet ?? 0, (s) => (s.bankerNet ?? 0) > 0],
  ];
  const titles: Title[] = [];
  for (const [key, score, eligible] of rules) {
    const winner = pick(stats, score, eligible);
    if (winner) titles.push({ key, ...TITLE_DEFS[key], playerId: winner.playerId });
  }
  return titles;
}

/** Tổng xu hiện tại (gồm cược đang chờ) luôn bằng tổng xu khởi tạo — xu chỉ chuyển giữa người chơi và chủ xới. */
export type SummaryTotals = { players: number; totalStarting: number; totalCurrent: number };

export function computeTotals(players: readonly StatPlayer[]): SummaryTotals {
  const totalStarting = players.reduce((s, p) => s + p.startingBalance, 0);
  const totalCurrent = players.reduce((s, p) => s + p.balance + (p.pendingStake ?? 0), 0);
  return { players: players.length, totalStarting, totalCurrent };
}
