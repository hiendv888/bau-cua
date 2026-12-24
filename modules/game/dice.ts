// Implements: FR-ROUND-003, R1 — module duy nhất sinh xúc xắc. Chỉ được gọi từ modules/round khi lắc.
import { ANIMALS, type Animal } from "./animals";
import type { RandomSource } from "./random";

export type Dice = [Animal, Animal, Animal];

/** 3 viên độc lập, mỗi viên đều trên 6 mặt. */
export function rollDice(rng: RandomSource): Dice {
  return [ANIMALS[rng.int(6)], ANIMALS[rng.int(6)], ANIMALS[rng.int(6)]];
}
