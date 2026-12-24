"use client";
// Implements: FR-UI-005, FR-UI-009, FR-UI-013 — hộp thoại/sheet dựa trên <dialog> (focus trap + Esc có sẵn).
import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  open,
  onClose,
  title,
  children,
  side = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** true → sheet trượt từ phải (desktop) / từ dưới (mobile). */
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const position = side
    ? "m-0 mt-auto w-full max-w-none max-h-[85dvh] rounded-t-3xl sm:ml-auto sm:mt-0 sm:h-dvh sm:max-h-none sm:w-[380px] sm:rounded-none sm:rounded-l-3xl"
    : "m-auto w-[min(92vw,420px)] rounded-3xl";
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className={`${position} gold-frame bg-felt-deep p-0 text-cream backdrop:bg-black/60`}
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-center justify-between border-b border-gold/30 px-5 py-3">
          <h2 className="font-display text-2xl text-gold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-2xl hover:bg-white/10" aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
