// Implements: FR-BET-002, BR-BET-001 — mức chip hợp lệ.
export const CHIP_VALUES = [1, 2, 5, 10] as const;
export type Chip = (typeof CHIP_VALUES)[number];

export function isChip(value: unknown): value is Chip {
  return typeof value === "number" && (CHIP_VALUES as readonly number[]).includes(value);
}
