// Implements: FR-ROUND-005, FR-RT-001, FR-LEDG-007 — dựng view công khai của một lượt từ dữ liệu cược (thuần, không DB).
// Kết quả gồm cả nhà cái (chủ xới): net nhà cái = −(tổng net người cược).
import type { Animal } from "@/modules/game/animals";

export type RoundStatusView = "BETTING" | "LOCKED" | "SETTLED" | "CANCELLED";
export type Stake = { playerId: string; animal: Animal; amount: number };
export type PlayerRoundResult = { playerId: string; staked: number; payout: number; net: number; banker?: boolean };
export type Taunt = { playerId: string; tone: "lose" | "win"; text: string };

export type RoundView = {
  id: string;
  number: number;
  status: RoundStatusView;
  /** Chủ xới làm cái của lượt. */
  bankerPlayerId: string;
  startedAt: string;
  lockedAt: string | null;
  settledAt: string | null;
  dice: Animal[] | null;
  stakes: Stake[];
  results: PlayerRoundResult[] | null;
  /** Câu trêu người thua (cả bàn cùng thấy) — chỉ có khi SETTLED. */
  taunts: Taunt[] | null;
};

export type RoundRow = {
  id: string;
  roundNumber: number;
  status: RoundStatusView;
  bankerPlayerId: string;
  dice: Animal[];
  startedAt: Date;
  lockedAt: Date | null;
  settledAt: Date | null;
};

export type BetRow = { playerId: string; animal: Animal; amount: number; status: string; payout: number | null };

/** Cược còn hiệu lực trong lượt (chưa huỷ/hoàn). */
const LIVE = new Set(["PLACED", "WON", "LOST"]);

export function aggregateStakes(bets: readonly BetRow[]): Stake[] {
  const map = new Map<string, Stake>();
  for (const b of bets) {
    if (!LIVE.has(b.status)) continue;
    const key = `${b.playerId}|${b.animal}`;
    const cur = map.get(key);
    if (cur) cur.amount += b.amount;
    else map.set(key, { playerId: b.playerId, animal: b.animal, amount: b.amount });
  }
  return [...map.values()];
}

export function roundResults(bets: readonly BetRow[], bankerPlayerId?: string): PlayerRoundResult[] {
  const map = new Map<string, PlayerRoundResult>();
  for (const b of bets) {
    if (b.status !== "WON" && b.status !== "LOST") continue;
    const cur = map.get(b.playerId) ?? { playerId: b.playerId, staked: 0, payout: 0, net: 0 };
    cur.staked += b.amount;
    cur.payout += b.payout ?? 0;
    cur.net = cur.payout - cur.staked;
    map.set(b.playerId, cur);
  }
  const results = [...map.values()];
  if (bankerPlayerId) {
    const bankerNet = -results.reduce((s, r) => s + r.net, 0);
    results.push({ playerId: bankerPlayerId, staked: 0, payout: 0, net: bankerNet, banker: true });
  }
  return results.sort((a, b) => b.net - a.net);
}

export function toRoundView(round: RoundRow, bets: readonly BetRow[]): RoundView {
  const settled = round.status === "SETTLED";
  return {
    id: round.id,
    number: round.roundNumber,
    status: round.status,
    bankerPlayerId: round.bankerPlayerId,
    startedAt: round.startedAt.toISOString(),
    lockedAt: round.lockedAt?.toISOString() ?? null,
    settledAt: round.settledAt?.toISOString() ?? null,
    dice: settled && round.dice.length === 3 ? [...round.dice] : null,
    stakes: aggregateStakes(bets),
    results: settled ? roundResults(bets, round.bankerPlayerId) : null,
    taunts: null,
  };
}
