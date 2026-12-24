// Implements: FR-UI-004, FR-UI-006, FR-UI-013 — đĩa + bát + 3 xúc xắc: bát úp khi đang cược, rung khi lắc, nhấc lên và lật
// lần lượt từng viên. Kết quả đọc qua aria-live.
import { Bowl, Plate } from "@/components/art/bowl";
import { ANIMAL_LABELS, type Animal } from "@/modules/game/animals";
import { Die } from "./die";

export type BowlMode = "covered" | "shaking" | "open";

export function DiceBowl({
  dice,
  mode,
  revealed,
  size = 56,
  caption,
}: {
  dice: Animal[] | null;
  mode: BowlMode;
  revealed: number;
  size?: number;
  caption?: string;
}) {
  const shown = mode === "open" && dice ? dice.slice(0, revealed) : [];
  // Kích thước theo cỡ xúc xắc: đĩa rộng 5.4×, bát rộng 4×, khung cao 2.7× — bát không tràn ra ngoài bàn.
  return (
    <div className="relative mx-auto flex flex-col items-center" style={{ width: `min(100%, ${size * 5.4}px)` }}>
      <div className="relative w-full" style={{ height: size * 2.7 }}>
        <Plate className="absolute inset-x-0 bottom-0 mx-auto w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]" />
        <div className="absolute inset-x-0 flex items-end justify-center" style={{ bottom: size * 0.5, gap: size * 0.35 }}>
          {[0, 1, 2].map((i) => (
            <Die
              key={i}
              index={i}
              size={size}
              face={i < shown.length ? shown[i] : null}
              tumbling={mode === "shaking" || (mode === "open" && dice !== null && i >= revealed)}
            />
          ))}
        </div>
        <div
          className={`absolute left-1/2 transition-[transform,opacity] duration-700 ease-out ${
            mode === "open" ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
          style={{
            width: size * 4,
            bottom: size * 0.3,
            transform: mode === "open" ? "translate(-30%, -90%) rotate(-14deg)" : "translate(-50%, 0)",
          }}
          aria-hidden
        >
          <div className={mode === "shaking" ? "animate-shake" : ""}>
            <Bowl className="w-full drop-shadow-[0_10px_12px_rgba(0,0,0,0.5)]" />
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {mode === "open" && dice && revealed >= 3 ? `Kết quả: ${dice.map((d) => ANIMAL_LABELS[d]).join(", ")}` : ""}
      </p>
      {caption && <p className="mt-2 text-center text-sm font-semibold text-gold-soft">{caption}</p>}
    </div>
  );
}
