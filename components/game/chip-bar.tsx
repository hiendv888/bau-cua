// Implements: FR-UI-004, FR-UI-013, FR-BET-005 — thanh dưới: số dư, chọn chip 1/2/5/10, cược lượt này / trần, huỷ cược.
import { anchorKey, useAnchors } from "./anchors";

export function ChipBar({
  balance,
  chips,
  chip,
  onChip,
  myStake,
  maxBet,
  canCancel,
  onCancel,
  disabled,
}: {
  balance: number | null;
  chips: number[];
  chip: number;
  onChip: (c: number) => void;
  myStake: number;
  maxBet: number;
  canCancel: boolean;
  onCancel: () => void;
  disabled: boolean;
}) {
  const { register } = useAnchors();
  return (
    <div className="gold-frame flex items-center gap-2 rounded-full bg-felt-dark/95 px-3 py-2 backdrop-blur sm:gap-4 sm:px-5">
      <div ref={register(anchorKey.chipBar)} className="min-w-0 shrink-0 leading-tight">
        <p className="text-[10px] uppercase tracking-wide text-cream/60">Xu của bạn</p>
        <p className="text-xl font-extrabold tabular-nums text-gold sm:text-2xl" aria-live="polite">
          {balance ?? "—"}
        </p>
      </div>
      <div role="radiogroup" aria-label="Mức cược" className="flex flex-1 items-center justify-center gap-1.5 sm:gap-3">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={chip === c}
            aria-label={`Mức ${c} xu`}
            disabled={disabled}
            onClick={() => onChip(c)}
            className={`chip chip-${c} grid size-11 place-items-center text-sm font-extrabold text-white transition sm:size-14 sm:text-base ${
              chip === c ? "-translate-y-1.5 ring-4 ring-gold" : "opacity-80 hover:opacity-100"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <p className="text-[11px] tabular-nums text-cream/70">
          Lượt này {myStake}/{maxBet}
        </p>
        <button
          type="button"
          onClick={onCancel}
          disabled={!canCancel}
          className="rounded-full border border-cream/40 px-3 py-1 text-xs font-semibold disabled:opacity-35"
        >
          Huỷ cược
        </button>
      </div>
    </div>
  );
}
