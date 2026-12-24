// Implements: FR-ROUND-003, NFR-FAIR-001, R1 — xúc xắc: 3 mặt hợp lệ, nguồn tất định, phân bố đều trên CSPRNG thật.
import { describe, expect, it } from "vitest";
import { ANIMALS, isAnimal } from "@/modules/game/animals";
import { isChip } from "@/modules/game/chips";
import { rollDice } from "@/modules/game/dice";
import { cryptoRandom, sequenceRandom } from "@/modules/game/random";

describe("dice", () => {
  it("nguồn tất định → kết quả tất định theo thứ tự ANIMALS", () => {
    expect(rollDice(sequenceRandom([0, 3, 5]))).toEqual(["nai", "ca", "tom"]);
  });
  it("60 000 mặt trên CSPRNG: mỗi mặt trong [0.16, 0.1733], chi-square không bất thường", () => {
    const counts = new Map<string, number>(ANIMALS.map((a) => [a, 0]));
    for (let i = 0; i < 20_000; i++) for (const d of rollDice(cryptoRandom)) counts.set(d, (counts.get(d) ?? 0) + 1);
    const total = 60_000;
    let chi = 0;
    for (const a of ANIMALS) {
      const c = counts.get(a) as number;
      expect(c / total).toBeGreaterThanOrEqual(0.16);
      expect(c / total).toBeLessThanOrEqual(0.1733);
      chi += (c - total / 6) ** 2 / (total / 6);
    }
    // df = 5; p = 0.001 ↔ chi² ≈ 20.5
    expect(chi).toBeLessThan(20.5);
  });
  it("isAnimal / isChip chỉ nhận giá trị hợp lệ", () => {
    expect(isAnimal("ca")).toBe(true);
    expect(isAnimal("rong")).toBe(false);
    expect([1, 2, 5, 10].every(isChip)).toBe(true);
    expect([0, 3, 20, 2.5, "5"].some(isChip)).toBe(false);
  });
});
