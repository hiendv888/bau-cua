// Implements: FR-STAT-002, FR-STAT-004 — chỉ số người chơi và danh hiệu.
import { describe, expect, it } from "vitest";
import { assignTitles, computePlayerStats, computeTotals } from "@/modules/stats/compute";

const players = [
  { playerId: "a", nickname: "A", avatar: "😎", startingBalance: 100, balance: 120, joinedAt: "2026-12-24T01:00:00Z" },
  { playerId: "b", nickname: "B", avatar: "🥲", startingBalance: 100, balance: 90, joinedAt: "2026-12-24T01:01:00Z" },
  { playerId: "c", nickname: "C", avatar: "🤓", startingBalance: 100, balance: 100, joinedAt: "2026-12-24T01:02:00Z" },
];
const bets = [
  { playerId: "a", roundNumber: 1, amount: 10, status: "WON", payout: 30 },
  { playerId: "b", roundNumber: 1, amount: 10, status: "LOST", payout: 0 },
  { playerId: "a", roundNumber: 2, amount: 0 + 5, status: "LOST", payout: 0 },
  { playerId: "a", roundNumber: 2, amount: 5, status: "LOST", payout: 0 },
  { playerId: "b", roundNumber: 2, amount: 0 + 5, status: "CANCELLED", payout: null },
];

describe("stats compute", () => {
  it("chỉ số và xếp hạng theo net", () => {
    const s = computePlayerStats(players, bets);
    expect(s.map((x) => x.playerId)).toEqual(["a", "c", "b"]);
    const a = s[0];
    expect(a).toMatchObject({ rank: 1, net: 20, totalBet: 20, totalReturned: 30, totalWon: 20, totalLost: 10, rounds: 2, roundsWon: 1, biggestWin: 20, blankRounds: 1 });
    expect(a.winRate).toBe(0.5);
    expect(s[1]).toMatchObject({ playerId: "c", rounds: 0, winRate: 0, biggestWin: null });
  });
  it("danh hiệu: mỗi danh hiệu một người, không đủ điều kiện thì bỏ", () => {
    const titles = assignTitles(computePlayerStats(players, bets));
    const by = Object.fromEntries(titles.map((t) => [t.key, t.playerId]));
    expect(by).toEqual({ king: "a", shark: "a", tycoon: "a", sponsor: "b", offering: "a" });
    expect(by.lucky).toBeUndefined(); // chưa ai đủ 3 lượt
  });
  it("nhà cái = −(tổng net người chơi)", () => {
    expect(computeTotals(players)).toEqual({ players: 3, totalStarting: 300, totalCurrent: 310, houseNet: -10 });
  });
});
