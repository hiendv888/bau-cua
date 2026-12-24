"use client";
// Implements: FR-UI-006 — chip bay từ avatar/thanh chip vào ô con vật, và confetti khi thắng. Chỉ transform/opacity;
// prefers-reduced-motion → không render.
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { anchorKey, useAnchors } from "./anchors";

export type Flight = { key: string; from: string; to: string; amount: number };

function ChipFlight({ f, onDone }: { f: Flight; onDone: (key: string) => void }) {
  const { rect } = useAnchors();
  // Đo vị trí một lần lúc mount (anchor đã có trên trang).
  const [pos] = useState(() => {
    const a = rect(f.from);
    const b = rect(f.to);
    if (!a || !b) return null;
    return {
      start: { x: a.left + a.width / 2 - 14, y: a.top + a.height / 2 - 14 },
      end: { x: b.left + b.width / 2 - 14 + ((f.amount * 7) % 20) - 10, y: b.top + b.height / 2 - 14 + ((f.amount * 13) % 16) - 8 },
    };
  });
  useEffect(() => {
    if (!pos) onDone(f.key);
  }, [pos, f.key, onDone]);
  if (!pos) return null;
  const { start, end } = pos;
  return (
    <motion.span
      className={`chip chip-${[10, 5, 2, 1].find((c) => f.amount >= c) ?? 1} fixed left-0 top-0 z-50 grid size-7 place-items-center text-[10px] font-extrabold text-white`}
      initial={{ x: start.x, y: start.y, scale: 0.6, opacity: 0.2 }}
      animate={{ x: end.x, y: [start.y, Math.min(start.y, end.y) - 60, end.y], scale: [0.6, 1.15, 1], opacity: [0.2, 1, 1, 0] }}
      transition={{ duration: 0.7, ease: "easeOut", times: [0, 0.5, 1] }}
      onAnimationComplete={() => onDone(f.key)}
      aria-hidden
    >
      {f.amount}
    </motion.span>
  );
}

export function FlyingChips({ flights, onDone }: { flights: Flight[]; onDone: (key: string) => void }) {
  return (
    <>
      {flights.map((f) => (
        <ChipFlight key={f.key} f={f} onDone={onDone} />
      ))}
    </>
  );
}

const COLORS = ["#f4c95d", "#ff5d5d", "#34d399", "#60a5fa", "#fff4dc", "#f472b6"];

/** Hạt confetti tất định theo `seed` (không cần ngẫu nhiên thật — chỉ trình diễn). */
export function Confetti({ seed }: { seed: string }) {
  const pieces = useMemo(() => {
    let base = 0;
    for (const ch of seed) base = (base * 31 + ch.charCodeAt(0)) >>> 0;
    // Hash thuần theo (seed, i, k) → [0, 1).
    const r = (i: number, k: number) => {
      let x = (base ^ Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 40503)) >>> 0;
      x = Math.imul(x ^ (x >>> 16), 2246822507) >>> 0;
      x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
      return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
    };
    return Array.from({ length: 46 }, (_, i) => ({
      i,
      x: r(i, 0) * 100,
      dx: (r(i, 1) - 0.5) * 220,
      delay: r(i, 2) * 0.35,
      rot: r(i, 3) * 720 - 360,
      color: COLORS[i % COLORS.length],
      w: 6 + r(i, 4) * 6,
    }));
  }, [seed]);
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.i}
          className="absolute top-[-20px] block rounded-sm"
          style={{ left: `${p.x}%`, width: p.w, height: p.w * 0.45, background: p.color }}
          initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "105vh", x: p.dx, rotate: p.rot, opacity: [1, 1, 0] }}
          transition={{ duration: 2.2, delay: p.delay, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

export { anchorKey };
