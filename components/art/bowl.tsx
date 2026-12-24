// Implements: FR-UI-004 — bát sứ úp + đĩa của chiếu Bầu Cua (SVG inline tự vẽ, không asset ngoài).
import type { JSX } from "react";

const INK = "#3b1d0e";
const PORCELAIN = "#fbf7ee";
const PORCELAIN_SHADE = "#dfe4ec";
const BLUE = "#1f4f9e";
const BLUE_LIGHT = "#6f93cf";
const GOLD = "#f2bf47";
const GOLD_LIGHT = "#ffe39a";
const GOLD_DARK = "#c98a1e";
const RED = "#c8321f";

const DOME =
  "M12 100 C14 56 48 21 100 20 C152 21 186 56 188 100 C188 106.5 150 113 100 113 C50 113 12 106.5 12 100 Z";

/** Cánh sen dọc vai bát (quanh chân đế, nhọn chúc xuống miệng bát). */
const PETALS = [61, 74.5, 87.5, 100, 112.5, 125.5, 139].map((x) => {
  const y = 30 + Math.abs(x - 100) * 0.12;
  return {
    outer: `M${x - 6} ${y} C${x - 6.5} ${y + 7} ${x - 3} ${y + 11} ${x} ${y + 14} C${x + 3} ${y + 11} ${x + 6.5} ${y + 7} ${x + 6} ${y} Z`,
    inner: `M${x} ${y + 2.5} L${x} ${y + 9}`,
  };
});

/** Mây cuộn (vân) tâm (0, 0), rộng ~36. */
const CLOUD =
  "M-15 5 C-20 5 -20.5 -2 -15.5 -3 C-15.5 -9.5 -7 -11.5 -4 -6 C-1 -12.5 9 -12 9 -5 C14 -7.5 19 -3 17 2 C16 5 13 5.5 11 4.5 C8 6.5 -11 6.5 -15 5 Z";
const CLOUD_CURL = "M-1 -1 C-1.5 -4.5 3.5 -5.5 4.5 -2.5 C5 0 2 1 1 -0.5";

export function Bowl({ className }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden focusable="false">
      <g fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {/* chân đế (úp nên nằm trên đỉnh) */}
        <path d="M78 24 L81.5 9.5 C94 7 106 7 118.5 9.5 L122 24 Z" fill={PORCELAIN} />
        <path d="M80.5 14 C94 12 106 12 119.5 14 L120.6 18.5 C106 16.6 94 16.6 79.4 18.5 Z" fill={BLUE} stroke="none" />
        {/* thân bát */}
        <path d={DOME} fill={PORCELAIN} />
        <path d="M150 34 C172 50 184 72 185 99 C180 104 168 108 156 110 C162 86 160 58 150 34 Z" fill={PORCELAIN_SHADE} stroke="none" />
        <path d="M40 46 C34 56 28 68 26 80 C30 78 32 72 34 66 C36 58 38 52 40 46 Z" fill="#ffffff" stroke="none" />
        {/* cánh sen */}
        <path d="M52 35 C72 27.5 128 27.5 148 35" stroke={BLUE} strokeWidth={2.2} />
        {PETALS.map((p) => (
          <g key={p.outer}>
            <path d={p.outer} fill={BLUE_LIGHT} stroke={BLUE} strokeWidth={2} />
            <path d={p.inner} stroke={BLUE} strokeWidth={1.6} />
          </g>
        ))}
        {/* mây hai bên + hoa giữa */}
        {[
          [48, 70],
          [152, 70],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})${x > 100 ? " scale(-1 1)" : ""}`}>
            <path d={CLOUD} fill={BLUE_LIGHT} stroke={BLUE} strokeWidth={2} />
            <path d={CLOUD_CURL} stroke={BLUE} strokeWidth={1.6} />
          </g>
        ))}
        <circle cx={100} cy={66} r={15} stroke={BLUE} strokeWidth={2.2} />
        <circle cx={100} cy={66} r={11.5} stroke={BLUE} strokeWidth={1.2} />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <ellipse key={a} cx={100} cy={60} rx={2.6} ry={4.4} fill={BLUE_LIGHT} stroke={BLUE} strokeWidth={1.4} transform={`rotate(${a} 100 66)`} />
        ))}
        <circle cx={100} cy={66} r={2.8} fill={BLUE} stroke="none" />
        {/* dải viền miệng bát */}
        <path d="M14.5 88 C40 97.5 160 97.5 185.5 88 L187.4 96 C160 105 40 105 12.6 96 Z" fill={BLUE} stroke="none" />
        <path d="M16.5 83 C40 92 160 92 183.5 83" stroke={BLUE} strokeWidth={1.6} />
        {/* viền ngoài vẽ lại trên cùng */}
        <path d={DOME} />
      </g>
    </svg>
  );
}

/** Chấm hoa văn trên vành đĩa vàng (elip giữa mép ngoài và lòng đĩa). */
const RIM_DOTS = Array.from({ length: 22 }, (_, i) => {
  const t = (i / 22) * 2 * Math.PI;
  return [Math.round((120 + 104.5 * Math.cos(t)) * 10) / 10, Math.round((39.5 + 25.5 * Math.sin(t)) * 10) / 10];
});

export function Plate({ className }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 240 80" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden focusable="false">
      <g fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round">
        <ellipse cx={120} cy={45} rx={113} ry={29} fill={GOLD_DARK} />
        <ellipse cx={120} cy={39} rx={113} ry={29} fill={GOLD} />
        <path d="M22 30 C40 17 80 11 120 11 C90 14 50 20 30 34 Z" fill={GOLD_LIGHT} stroke="none" />
        {RIM_DOTS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={2.2} fill={RED} stroke="none" />
        ))}
        <ellipse cx={120} cy={40} rx={95} ry={21.5} fill={PORCELAIN} />
        <path d="M33 47 C50 58 90 62 120 61.5 C160 61 190 56 207 45 C196 56 160 63.5 120 63.5 C80 63.5 46 57 33 47 Z" fill={PORCELAIN_SHADE} stroke="none" />
        <ellipse cx={120} cy={40} rx={85} ry={17.5} stroke={BLUE} strokeWidth={1.8} />
      </g>
    </svg>
  );
}
