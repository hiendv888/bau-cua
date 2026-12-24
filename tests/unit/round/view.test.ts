// Implements: FR-ROUND-005, FR-RT-001 — view lượt: gộp stake theo người × con vật, results sau lắc.
import { describe, expect, it } from "vitest";
import { aggregateStakes, roundResults, toRoundView } from "@/modules/round/view";

const bets = [
  { playerId: "a", animal: "ca" as const, amount: 5, status: "WON", payout: 15 },
  { playerId: "a", animal: "ca" as const, amount: 2, status: "WON", payout: 6 },
  { playerId: "a", animal: "ga" as const, amount: 1, status: "LOST", payout: 0 },
  { playerId: "b", animal: "tom" as const, amount: 10, status: "LOST", payout: 0 },
  { playerId: "b", animal: "tom" as const, amount: 5, status: "CANCELLED", payout: null },
];

describe("round view", () => {
  it("gộp stake, bỏ cược huỷ/hoàn", () => {
    expect(aggregateStakes(bets)).toEqual([
      { playerId: "a", animal: "ca", amount: 7 },
      { playerId: "a", animal: "ga", amount: 1 },
      { playerId: "b", animal: "tom", amount: 10 },
    ]);
  });
  it("results: staked, payout, net theo người, net giảm dần", () => {
    expect(roundResults(bets)).toEqual([
      { playerId: "a", staked: 8, payout: 21, net: 13 },
      { playerId: "b", staked: 10, payout: 0, net: -10 },
    ]);
  });
  it("lượt chưa SETTLED không lộ dice/results", () => {
    const v = toRoundView(
      { id: "r", roundNumber: 1, status: "BETTING", bankerPlayerId: "h", dice: [], startedAt: new Date(0), lockedAt: null, settledAt: null },
      bets.map((b) => ({ ...b, status: "PLACED" })),
    );
    expect(v.dice).toBeNull();
    expect(v.results).toBeNull();
    expect(v.stakes.length).toBe(3);
  });
});

describe("round view — nhà cái", () => {
  it("results có dòng nhà cái với net = −(tổng net người cược)", () => {
    const settledBets = bets.filter((b) => b.status === "WON" || b.status === "LOST");
    const r = roundResults(settledBets, "host");
    expect(r.find((x) => x.banker)).toEqual({ playerId: "host", staked: 0, payout: 0, net: -3, banker: true });
    expect(r.reduce((s, x) => s + x.net, 0)).toBe(0);
  });
});
