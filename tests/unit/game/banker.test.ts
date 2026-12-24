// Implements: FR-BET-008, FR-LEDG-007 — nhà cái là chủ xới: net theo xúc xắc, khoản lỗ xấu nhất.
import { describe, expect, it } from "vitest";
import { addStake, bankerNet, bankerWorstLoss } from "@/modules/game/banker";

describe("banker", () => {
  it("net nhà cái: ăn cược thua, trả cược × số mặt trùng", () => {
    // Cá 10, Gà 5; ra Cá-Cá-Tôm → trả 20, ăn 5 → −15
    expect(bankerNet({ ca: 10, ga: 5 }, ["ca", "ca", "tom"])).toBe(-15);
    expect(bankerNet({ ca: 10, ga: 5 }, ["nai", "bau", "tom"])).toBe(15);
  });

  it("lỗ xấu nhất: một con vật → ra 3 mặt; nhiều con vật → tổ hợp tệ nhất", () => {
    expect(bankerWorstLoss({})).toBe(0);
    expect(bankerWorstLoss({ ca: 10 })).toBe(30);
    // Cá 10, Gà 10: Cá-Cá-Cá → −30 + 10 = −20; Cá-Cá-Gà → −20 −10 = −30 → 30
    expect(bankerWorstLoss({ ca: 10, ga: 10 })).toBe(30);
    // Rải đều 6 con vật 5 xu: 3 con trúng 1 mặt → −15 + 15 = 0; ba mặt cùng → −15 + 25 = 10 thắng → lỗ 0
    expect(bankerWorstLoss({ nai: 5, bau: 5, ga: 5, ca: 5, cua: 5, tom: 5 })).toBe(0);
  });

  it("huỷ bớt cược có thể làm lỗ xấu nhất TĂNG (cược khác không còn bù) → huỷ cũng phải kiểm", () => {
    const withNai = { ca: 10, nai: 1 };
    expect(bankerWorstLoss(withNai)).toBe(29); // Cá-Cá-Cá: trả 30, ăn 1
    expect(bankerWorstLoss(addStake(withNai, "nai", -1))).toBe(30);
  });
});
