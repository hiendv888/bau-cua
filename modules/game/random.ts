// Implements: FR-ROUND-003, NFR-FAIR-001 — nguồn ngẫu nhiên. Production chỉ dùng CSPRNG của node:crypto (R1);
// test truyền nguồn tất định qua interface này.
import { randomInt } from "node:crypto";

export interface RandomSource {
  /** Số nguyên đều trong [0, maxExclusive). */
  int(maxExclusive: number): number;
}

export const cryptoRandom: RandomSource = {
  int: (maxExclusive) => randomInt(0, maxExclusive),
};

/** Nguồn tất định cho test: trả lần lượt các giá trị cho trước (lặp lại khi hết). */
export function sequenceRandom(values: readonly number[]): RandomSource {
  let i = 0;
  return {
    int: (maxExclusive) => {
      const v = values[i % values.length];
      i += 1;
      if (!Number.isInteger(v) || v < 0 || v >= maxExclusive) throw new RangeError("sequence value out of range");
      return v;
    },
  };
}
