// Implements: FR-BET-008, FR-LEDG-007 — chủ xới là nhà cái (INPUT 2026-12-24): ăn cược thua, trả phần thưởng bằng
// xu của mình. Hàm thuần: khoản lỗ xấu nhất của nhà cái với một tập cược (để chỉ nhận cược nhà cái trả nổi).
import { ANIMALS, type Animal } from "./animals";

export type StakeByAnimal = Partial<Record<Animal, number>>;

/** Nhà cái được/mất bao nhiêu với một bộ xúc xắc: + cược thua, − (cược × số mặt trùng) của cược thắng. */
export function bankerNet(stakes: StakeByAnimal, dice: readonly Animal[]): number {
  let net = 0;
  for (const a of ANIMALS) {
    const stake = stakes[a] ?? 0;
    if (stake === 0) continue;
    const m = dice.filter((d) => d === a).length;
    net += m === 0 ? stake : -stake * m;
  }
  return net;
}

/** Khoản lỗ lớn nhất có thể (≥ 0) trên mọi 216 kết quả của 3 viên xúc xắc. */
export function bankerWorstLoss(stakes: StakeByAnimal): number {
  let worst = 0;
  for (const a of ANIMALS) for (const b of ANIMALS) for (const c of ANIMALS) worst = Math.max(worst, -bankerNet(stakes, [a, b, c]));
  return worst;
}

export function addStake(stakes: StakeByAnimal, animal: Animal, delta: number): StakeByAnimal {
  return { ...stakes, [animal]: (stakes[animal] ?? 0) + delta };
}
