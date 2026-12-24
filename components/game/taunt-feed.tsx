"use client";
// Implements: FR-UI-014 — bản tin trêu sau mỗi lượt (INPUT 2026-12-24): câu do server chọn, cả bàn thấy giống nhau.
// Vừa lật bát → overlay hiện lần lượt từng câu; sau đó giữ bản gọn dưới bàn tới lượt sau.
import { useEffect, useState } from "react";
import type { SnapshotPlayer } from "@/modules/realtime/snapshot";
import type { Taunt } from "@/modules/round/view";

const LINE_DELAY_MS = 900;
const HOLD_MS = 6000;

function Line({ t, avatar, delayMs }: { t: Taunt; avatar: string | undefined; delayMs: number }) {
  return (
    <li
      className={`animate-bounce-in flex items-start gap-2 rounded-2xl px-3 py-2 text-sm leading-snug shadow ${
        t.tone === "win" ? "bg-emerald-800 text-white" : "bg-cream text-ink"
      }`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <span className="text-xl leading-none" aria-hidden>
        {avatar ?? "🎲"}
      </span>
      <span>{t.text}</span>
    </li>
  );
}

/** Overlay khi lượt vừa lật xong dưới mắt người xem (`fresh`); tự ẩn sau khi đọc xong. */
export function TauntOverlay({ roundNumber, taunts, players }: { roundNumber: number; taunts: Taunt[]; players: SnapshotPlayer[] }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), taunts.length * LINE_DELAY_MS + HOLD_MS);
    return () => clearTimeout(t);
  }, [taunts.length]);
  if (!visible || taunts.length === 0) return null;
  const avatarOf = new Map(players.map((p) => [p.playerId, p.avatar]));
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-3" aria-live="polite">
      <div className="pointer-events-auto w-full max-w-md rounded-3xl border-2 border-gold bg-felt-dark/95 p-3 shadow-2xl backdrop-blur">
        <p className="mb-2 text-center font-display text-xl text-gold">📣 Bản tin lượt #{roundNumber}</p>
        <ul className="space-y-1.5">
          {taunts.map((t, i) => (
            <Line key={`${t.playerId}-${t.tone}`} t={t} avatar={avatarOf.get(t.playerId)} delayMs={i * LINE_DELAY_MS} />
          ))}
        </ul>
        <button type="button" onClick={() => setVisible(false)} className="mt-2 w-full text-center text-xs text-cream/60 underline">
          Đóng
        </button>
      </div>
    </div>
  );
}

/** Bản gọn dưới bàn cho tới lượt sau (người vào xem muộn vẫn đọc được). */
export function TauntList({ roundNumber, taunts, players }: { roundNumber: number; taunts: Taunt[]; players: SnapshotPlayer[] }) {
  if (taunts.length === 0) return null;
  const avatarOf = new Map(players.map((p) => [p.playerId, p.avatar]));
  return (
    <section className="mt-3 rounded-2xl bg-black/30 p-3" aria-label={`Bản tin lượt ${roundNumber}`}>
      <p className="mb-1.5 text-xs font-semibold text-gold-soft">📣 Bản tin lượt #{roundNumber}</p>
      <ul className="space-y-1 text-sm">
        {taunts.map((t) => (
          <li key={`${t.playerId}-${t.tone}`} className={t.tone === "win" ? "text-win" : "text-cream/90"}>
            <span aria-hidden>{avatarOf.get(t.playerId) ?? "🎲"} </span>
            {t.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
