"use client";
// Implements: FR-UI-012 — toast thông báo lỗi/kết quả, đọc qua aria-live.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type Tone = "info" | "error" | "win" | "lose";
type Toast = { id: number; text: string; tone: Tone };

const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

const TONES: Record<Tone, string> = {
  info: "bg-cream text-ink",
  error: "bg-red-700 text-white",
  win: "bg-emerald-700 text-white",
  lose: "bg-zinc-800 text-cream",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, tone: Tone = "info") => {
    seq.current += 1;
    const id = seq.current;
    setItems((xs) => [...xs.slice(-2), { id, text, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((t) => t.id !== id)), 3200);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4"
      >
        {items.map((t) => (
          <div key={t.id} className={`animate-bounce-in rounded-full px-4 py-2 text-sm font-semibold shadow-lg ${TONES[t.tone]}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
