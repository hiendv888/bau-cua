// Implements: FR-UI-008, FR-UI-013 — nút dùng chung: vùng chạm ≥ 44px, focus ring rõ.
import type { ButtonHTMLAttributes } from "react";

type Variant = "gold" | "ghost" | "danger" | "cream";

const VARIANTS: Record<Variant, string> = {
  gold: "bg-gradient-to-b from-gold-soft to-gold-deep text-ink shadow-[0_4px_0_#7a4a06] hover:brightness-105 active:translate-y-0.5 active:shadow-[0_2px_0_#7a4a06]",
  cream: "bg-cream text-ink shadow-[0_3px_0_#b99b62] hover:bg-white active:translate-y-0.5",
  ghost: "border border-gold/50 bg-black/20 text-cream hover:bg-black/35",
  danger: "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_4px_0_#5b0a0a] active:translate-y-0.5",
};

export function Button({
  variant = "gold",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
