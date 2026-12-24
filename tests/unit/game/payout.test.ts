// Implements: FR-LEDG-003, BR-LEDG-001, A15 — luật trả thưởng.
import { describe, expect, it } from "vitest";
import { countMatches, payoutFor, settleBets } from "@/modules/game/payout";

describe("payout", () => {
  it("bảng DOC §3.1 khi đặt 10 xu vào Cá: net −10 / +10 / +20 / +30", () => {
    const net = (m: number) => payoutFor(10, m) - 10;
    expect([0, 1, 2, 3].map(net)).toEqual([-10, 10, 20, 30]);
  });
  it("countMatches đếm đúng số mặt", () => {
    expect(countMatches(["ca", "ca", "ga"], "ca")).toBe(2);
    expect(countMatches(["ca", "ca", "ga"], "tom")).toBe(0);
  });
  it("settleBets: WON/LOST, matchCount, payout cho từng cược", () => {
    expect(
      settleBets(
        [
          { betId: "a", animal: "ca", amount: 5 },
          { betId: "b", animal: "tom", amount: 2 },
        ],
        ["ca", "ca", "ca"],
      ),
    ).toEqual([
      { betId: "a", status: "WON", matchCount: 3, payout: 20 },
      { betId: "b", status: "LOST", matchCount: 0, payout: 0 },
    ]);
  });
  it("settleBets từ chối xúc xắc không đủ 3 mặt", () => {
    expect(() => settleBets([], ["ca"])).toThrow();
  });
});
