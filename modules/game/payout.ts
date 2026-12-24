// Implements: FR-LEDG-003, BR-LEDG-001 — luật trả thưởng (DOC §3.1), hàm thuần dùng cho settlement và golden.
import type { Animal } from "./animals";

export function countMatches(dice: readonly Animal[], animal: Animal): number {
  return dice.filter((d) => d === animal).length;
}

/** Số xu cộng lại khi lượt kết thúc: hoàn tiền cược + thưởng bằng tiền cược × số mặt trùng. */
export function payoutFor(amount: number, matches: number): number {
  return matches > 0 ? amount * (matches + 1) : 0;
}

export type BetToSettle = { betId: string; animal: Animal; amount: number };
export type SettledBet = { betId: string; status: "WON" | "LOST"; matchCount: number; payout: number };

export function settleBets(bets: readonly BetToSettle[], dice: readonly Animal[]): SettledBet[] {
  if (dice.length !== 3) throw new RangeError("dice must have 3 faces");
  return bets.map((b) => {
    const matchCount = countMatches(dice, b.animal);
    const payout = payoutFor(b.amount, matchCount);
    return { betId: b.betId, status: matchCount > 0 ? "WON" : "LOST", matchCount, payout };
  });
}
