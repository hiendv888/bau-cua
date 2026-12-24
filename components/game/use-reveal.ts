"use client";
// Implements: FR-UI-006 — trình tự lắc phía client khi thấy lượt chuyển sang SETTLED: rung bát → lật lần lượt 3 viên →
// kết quả. Trong lúc diễn, số dư hiển thị giữ giá trị trước lắc (chỉ trì hoãn hiển thị, không tự tính — R2).
import { useEffect, useState, useSyncExternalStore } from "react";
import type { SnapshotPlayer, TableSnapshot } from "@/modules/realtime/snapshot";
import { justSettled } from "./snapshot-store";

export type RevealPhase = "shaking" | "revealing" | "done";
export type RevealState = {
  phase: RevealPhase;
  revealed: number;
  roundId: string | null;
  frozenPlayers: SnapshotPlayer[] | null;
  /** id lượt vừa lật xong dưới mắt người xem — dùng để chạy hiệu ứng thắng/thua đúng một lần. */
  celebratedRoundId: string | null;
  /** Định danh lần trình diễn (id lượt + version) — chặn timer cũ ghi đè lần mới. */
  token: string;
};

export const SHAKE_MS = 1400;
export const FLIP_MS = 450;

const DONE: RevealState = { phase: "done", revealed: 3, roundId: null, frozenPlayers: null, celebratedRoundId: null, token: "" };

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function useReveal(snapshot: TableSnapshot | null, reducedMotion: boolean): RevealState {
  const [prev, setPrev] = useState<TableSnapshot | null>(snapshot);
  const [state, setState] = useState<RevealState>(DONE);

  if (snapshot !== prev) {
    setPrev(snapshot);
    if (justSettled(prev, snapshot) && snapshot?.round) {
      const roundId = snapshot.round.id;
      const token = `${roundId}:${snapshot.version}`;
      setState(
        reducedMotion
          ? { ...DONE, roundId, celebratedRoundId: roundId, token }
          : { phase: "shaking", revealed: 0, roundId, frozenPlayers: prev?.players ?? null, celebratedRoundId: null, token },
      );
    }
  }

  // Lịch trình chỉ phụ thuộc token của lần trình diễn: đổi phase KHÔNG được huỷ các timer còn lại.
  const { token } = state;
  useEffect(() => {
    if (!token) return;
    const step = (fn: (s: RevealState) => RevealState) => () =>
      setState((s) => (s.token === token && s.phase !== "done" ? fn(s) : s));
    const timers = [
      setTimeout(step((s) => ({ ...s, phase: "revealing", revealed: 1 })), SHAKE_MS),
      setTimeout(step((s) => ({ ...s, revealed: 2 })), SHAKE_MS + FLIP_MS),
      setTimeout(step((s) => ({ ...s, revealed: 3 })), SHAKE_MS + 2 * FLIP_MS),
      setTimeout(
        step((s) => ({ ...s, phase: "done", frozenPlayers: null, celebratedRoundId: s.roundId })),
        SHAKE_MS + 3 * FLIP_MS + 250,
      ),
    ];
    return () => timers.forEach(clearTimeout);
  }, [token]);

  return state;
}

/** true khi viewport ≥ 1024 px (bàn tròn desktop). */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}
