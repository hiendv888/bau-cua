// Implements: FR-ROUND-005, FR-RT-001 — dựng view công khai của một lượt từ dữ liệu cược (thuần, không DB).
import type { Animal } from "@/modules/game/animals";

export type RoundStatusView = "BETTING" | "LOCKED" | "SETTLED" | "CANCELLED";
export type Stake = { playerId: string; animal: Animal; amount: number };
export type PlayerRoundResult = { playerId: string; staked: number; payout: number; net: number };

export type RoundView = {
  id: string;
  number: number;
  status: RoundStatusView;
  startedAt: string;
  lockedAt: string | null;
  settledAt: string | null;
  dice: Animal[] | null;
  stakes: Stake[];
  results: PlayerRoundResult[] | null;
};

export type RoundRow = {
  id: string;
  roundNumber: number;
  status: RoundStatusView;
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

export function roundResults(bets: readonly BetRow[]): PlayerRoundResult[] {
  const map = new Map<string, PlayerRoundResult>();
  for (const b of bets) {
    if (b.status !== "WON" && b.status !== "LOST") continue;
    const cur = map.get(b.playerId) ?? { playerId: b.playerId, staked: 0, payout: 0, net: 0 };
    cur.staked += b.amount;
    cur.payout += b.payout ?? 0;
    cur.net = cur.payout - cur.staked;
    map.set(b.playerId, cur);
  }
  return [...map.values()].sort((a, b) => b.net - a.net);
}

export function toRoundView(round: RoundRow, bets: readonly BetRow[]): RoundView {
  const settled = round.status === "SETTLED";
  return {
    id: round.id,
    number: round.roundNumber,
    status: round.status,
    startedAt: round.startedAt.toISOString(),
    lockedAt: round.lockedAt?.toISOString() ?? null,
    settledAt: round.settledAt?.toISOString() ?? null,
    dice: settled && round.dice.length === 3 ? [...round.dice] : null,
    stakes: aggregateStakes(bets),
    results: settled ? roundResults(bets) : null,
  };
}
