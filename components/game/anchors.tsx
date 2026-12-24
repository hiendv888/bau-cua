"use client";
// Implements: FR-UI-006 — sổ đăng ký vị trí DOM (avatar người chơi, ô con vật, thanh chip) cho hiệu ứng chip bay.
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";

type Registry = {
  register: (key: string) => (el: HTMLElement | null) => void | (() => void);
  rect: (key: string) => DOMRect | null;
};

const AnchorCtx = createContext<Registry | null>(null);

export function AnchorProvider({ children }: { children: ReactNode }) {
  // Một key có thể có nhiều phần tử (vd vòng người chơi desktop + dải mobile); lấy phần tử đang hiển thị.
  const map = useRef(new Map<string, Set<HTMLElement>>());
  const register = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (!el) return;
      const set = map.current.get(key) ?? new Set<HTMLElement>();
      set.add(el);
      map.current.set(key, set);
      return () => {
        set.delete(el);
      };
    },
    [],
  );
  const rect = useCallback((key: string) => {
    for (const el of map.current.get(key) ?? []) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    return null;
  }, []);
  const value = useMemo(() => ({ register, rect }), [register, rect]);
  return <AnchorCtx.Provider value={value}>{children}</AnchorCtx.Provider>;
}

export function useAnchors(): Registry {
  const ctx = useContext(AnchorCtx);
  if (!ctx) throw new Error("useAnchors ngoài AnchorProvider");
  return ctx;
}

export const anchorKey = {
  player: (id: string) => `player:${id}`,
  tile: (animal: string) => `tile:${animal}`,
  chipBar: "chipbar",
};
