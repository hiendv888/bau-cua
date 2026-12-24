// Implements: FR-UI-004, FR-UI-013, FR-BET-001 — chiếu 6 ô con vật (thứ tự truyền thống): tổng cược mỗi ô, cược của mình,
// ô thắng sáng lên kèm số mặt trùng. Ô là <button> có aria-label đầy đủ.
import { AnimalArt } from "@/components/art/animals";
import { ANIMALS, ANIMAL_LABELS, type Animal } from "@/modules/game/animals";
import type { RoundView } from "@/modules/round/view";
import { anchorKey, useAnchors } from "./anchors";

export function Board({
  round,
  meId,
  showResult,
  disabled,
  chip,
  onBet,
}: {
  round: RoundView | null;
  meId: string | undefined;
  showResult: boolean;
  disabled: boolean;
  chip: number;
  onBet: (animal: Animal) => void;
}) {
  const { register } = useAnchors();
  const totals = new Map<Animal, number>();
  const mine = new Map<Animal, number>();
  for (const s of round?.stakes ?? []) {
    totals.set(s.animal, (totals.get(s.animal) ?? 0) + s.amount);
    if (s.playerId === meId) mine.set(s.animal, (mine.get(s.animal) ?? 0) + s.amount);
  }
  const dice = showResult ? (round?.dice ?? []) : [];
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {ANIMALS.map((a) => {
        const hits = dice.filter((d) => d === a).length;
        const total = totals.get(a) ?? 0;
        const my = mine.get(a) ?? 0;
        const label = `Đặt ${chip} xu vào ${ANIMAL_LABELS[a]}${my ? `, bạn đã cược ${my} xu` : ""}${total ? `, cả bàn ${total} xu` : ""}`;
        return (
          <button
            key={a}
            ref={register(anchorKey.tile(a))}
            type="button"
            disabled={disabled}
            onClick={() => onBet(a)}
            aria-label={label}
            className={`group relative flex aspect-[4/3.4] flex-col items-center justify-center rounded-2xl border-[3px] bg-cream p-1 text-ink shadow-[inset_0_0_0_3px_#fff,0_6px_0_rgb(0_0_0/0.35)] transition sm:aspect-[4/3.2] ${
              hits > 0 ? "z-10 scale-[1.04] border-gold ring-4 ring-gold/70" : "border-gold-deep"
            } ${disabled ? "cursor-default" : "hover:-translate-y-0.5 active:translate-y-0.5"} ${
              showResult && round?.dice && hits === 0 ? "opacity-60 saturate-50" : ""
            }`}
          >
            <span className="pointer-events-none absolute inset-1.5 rounded-xl border border-dashed border-gold-deep/50" aria-hidden />
            <AnimalArt animal={a} className="h-[62%] w-auto drop-shadow-sm transition group-hover:scale-105" />
            <span className="font-display text-lg leading-none text-lacquer sm:text-2xl">{ANIMAL_LABELS[a]}</span>
            {total > 0 && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/80 px-1.5 text-[11px] font-bold text-gold-soft sm:text-xs">
                {total}
              </span>
            )}
            {my > 0 && (
              <span className="chip chip-5 absolute bottom-1.5 right-1.5 grid size-8 place-items-center text-xs font-extrabold text-white sm:size-9">
                {my}
              </span>
            )}
            {hits > 0 && (
              <span className="animate-bounce-in absolute -right-2 -top-2 rounded-full bg-gold px-2 py-0.5 text-sm font-extrabold text-ink shadow">
                ×{hits}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
