// Implements: FR-BET-002, FR-UI-004 — 6 con vật, thứ tự chiếu truyền thống (DESIGN §4).
export const ANIMALS = ["nai", "bau", "ga", "ca", "cua", "tom"] as const;
export type Animal = (typeof ANIMALS)[number];

export const ANIMAL_LABELS: Record<Animal, string> = {
  nai: "Nai",
  bau: "Bầu",
  ga: "Gà",
  ca: "Cá",
  cua: "Cua",
  tom: "Tôm",
};

const animalSet = new Set<string>(ANIMALS);

export function isAnimal(value: unknown): value is Animal {
  return typeof value === "string" && animalSet.has(value);
}
