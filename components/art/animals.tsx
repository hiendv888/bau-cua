// Implements: FR-UI-004 — 6 minh hoạ con vật tự vẽ (SVG inline, không asset ngoài).
import type { JSX } from "react";
import type { Animal } from "@/modules/game/animals";

// Bảng màu chung của bộ tranh: nét mực nâu sẫm, mảng màu phẳng ấm kiểu tranh dân gian.
const INK = "#3b1d0e";
const SW = 2.8;
const WHITE = "#fff7e6";
const RED = "#dc3a22";
const RED_DARK = "#a8261a";
const RED_LIGHT = "#f8875e";
const CORAL = "#f2633d";
const CORAL_LIGHT = "#ffa27c";
const GOLD = "#f5a92e";
const GOLD_LIGHT = "#ffd98a";
const GOLD_DARK = "#d9801c";
const YELLOW = "#f9c23c";
const GREEN = "#2f9a4c";
const GREEN_LIGHT = "#74c769";
const GREEN_DARK = "#1d5e3a";
const BLACK = "#2a1a12";
const BROWN = "#c7782f";
const BROWN_LIGHT = "#eab56a";
const BROWN_DARK = "#7c4a1f";

/** Chi (chân, càng, gạc): vẽ nét mực dày rồi phủ nét màu hẹp hơn → ống có viền mực. */
function Limb({ d, color, w = 8.4 }: { d: string; color: string; w?: number }): JSX.Element {
  return (
    <>
      <path d={d} stroke={INK} strokeWidth={w} />
      <path d={d} stroke={color} strokeWidth={w - 2 * SW} />
    </>
  );
}

/** Mắt tròn: lòng trắng, con ngươi mực, chấm sáng. */
function Eye({ x, y, r = 4.2 }: { x: number; y: number; r?: number }): JSX.Element {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={WHITE} />
      <circle cx={x - r * 0.15} cy={y + r * 0.1} r={r * 0.55} fill={INK} stroke="none" />
      <circle cx={x - r * 0.35} cy={y - r * 0.2} r={r * 0.2} fill={WHITE} stroke="none" />
    </>
  );
}

/** Quả bầu hồ lô hai tầng, cuống + lá, nút dây đỏ ở eo. */
function Bau(): JSX.Element {
  return (
    <>
      {/* cuống + tua */}
      <path d="M47.5 24 L48.6 15 C49 11.5 52 9.5 55.5 10 L55.6 13.2 C53.3 13.4 52.2 15 52 17.5 L52.5 24 Z" fill={BROWN_DARK} />
      <path d="M48 17 C42 15.5 40 10.5 43.5 8.5 C46.5 7 48.4 10.4 45.6 11.3" strokeWidth={2} />
      {/* lá */}
      <path d="M54 14.5 C59 4.5 72 2.5 82 7.5 C76 18.5 63 21.5 54 14.5 Z" fill={GREEN} />
      <path d="M58 12.5 C64 7.5 72 6.5 78 8" stroke={GREEN_LIGHT} strokeWidth={2.2} />
      <path d="M55.5 14 Q67 10.5 80 8" strokeWidth={1.8} />
      {/* thân bầu */}
      <path
        d="M50 21 C58.5 21 64.5 27.5 64.5 35.5 C64.5 42.5 57.5 45.5 57.5 50 C57.5 53 77 56 77 71 C77 85 65 93.5 50 93.5 C35 93.5 23 85 23 71 C23 56 42.5 53 42.5 50 C42.5 45.5 35.5 42.5 35.5 35.5 C35.5 27.5 41.5 21 50 21 Z"
        fill={GOLD}
      />
      {/* khối: bóng phải + highlight trái */}
      <path d="M67 60 C73 66 74.5 80 61 90 C70 88 75 80 75.2 72 C75.2 67 72 62 67 60 Z" fill={GOLD_DARK} stroke="none" />
      <path d="M58 26 C62 29 63 35 61 40 C60.5 36 59.5 31 56 27.5 Z" fill={GOLD_DARK} stroke="none" />
      <path d="M30.5 67 C30.5 60 35 56.5 39.5 56 C36.5 60.5 34.5 66.5 35.5 76 C32.5 74 30.5 71 30.5 67 Z" fill={GOLD_LIGHT} stroke="none" />
      <path d="M40.5 33 C40.5 29 43 26 46.5 25.8 C44.3 28 43.2 31.5 43.7 35.2 C41.8 35.2 40.5 34.5 40.5 33 Z" fill={GOLD_LIGHT} stroke="none" />
      {/* dây đỏ buộc eo */}
      <path d="M42.6 47.2 Q50 50 57.4 47.2 L58 52.6 Q50 55.6 42 52.6 Z" fill={RED} strokeWidth={2.2} />
      <path d="M49 52.5 C46 56 44.5 60 43.5 64 L47 62.8 L48.2 66 C49.2 61 50 57 50.5 53 Z" fill={RED} strokeWidth={2} />
      <path d="M51 52.5 C54 56 55.5 60 56.5 64 L53 62.8 L51.8 66 C50.8 61 50 57 49.5 53 Z" fill={RED} strokeWidth={2} />
      <circle cx={50} cy={52} r={3} fill={RED} strokeWidth={2} />
    </>
  );
}

/** Nửa trái con cua (càng, chân, mắt) — nửa phải lật gương. */
function CuaHalf(): JSX.Element {
  return (
    <>
      <Limb d="M34 59 L19 53 L9 59.5" color={RED} />
      <Limb d="M33 65 L16 65.5 L8.5 74" color={RED} />
      <Limb d="M37 70 L22 76 L17.5 86" color={RED} />
      <Limb d="M38 50 L25 45 L20 36" color={RED} w={9.4} />
      <g transform="rotate(-14 19 32)">
        <path
          d="M19 41 C11 41 6 34 7 26 C7.6 19 9 14 11.5 9 C14.5 13 17 18 19 23 C20.2 18 22.5 14 26.5 11 C30.5 17 31.5 25 29.5 32 C28 37 24 41 19 41 Z"
          fill={RED}
        />
        <path d="M11.5 30 C11 25 12 20 13.5 17 C15 21 15 26 14.2 31 Z" fill={RED_LIGHT} stroke="none" />
      </g>
      <Limb d="M44.5 46 L42.5 37" color={RED} w={7} />
    </>
  );
}

function Cua(): JSX.Element {
  return (
    <>
      <CuaHalf />
      <g transform="matrix(-1 0 0 1 100 0)">
        <CuaHalf />
      </g>
      <path
        d="M22 58 C21 52 24 47 28 45 C33 42 41 41 50 41 C59 41 67 42 72 45 C76 47 79 52 78 58 C77 70 65 78 50 78 C35 78 23 70 22 58 Z"
        fill={RED}
      />
      <path d="M30 51 C33 47 39 45.5 45 45.5 C40 47.5 35 50.5 32 55 Z" fill={RED_LIGHT} stroke="none" />
      <path d="M38 64 Q50 70 62 64" stroke={RED_DARK} strokeWidth={2.2} />
      <path d="M33 58 Q36 61 40 60.5 M67 58 Q64 61 60 60.5" stroke={RED_DARK} strokeWidth={2.2} />
      <Eye x={42.3} y={35} r={4.4} />
      <Eye x={57.7} y={35} r={4.4} />
    </>
  );
}

// Thân tôm: 6 đốt cong hình chữ C quanh tâm (56, 56), vẽ từ đuôi lên đầu để đốt trước chồng đốt sau.
const SHRIMP_SEGMENTS = [
  "M63.6 82.9 Q54.4 88 46.4 81.1 L50.6 70.1 Q55.4 71.2 59.8 69.5Z",
  "M78.1 74.8 Q73 84.4 62.2 83.2 L59.1 69.7 Q63.5 68.1 65.9 64.4Z",
  "M85.8 59.4 Q87 70.6 77 75.8 L65.5 65 Q68.1 61.4 67.9 57.4Z",
  "M83.5 41.8 Q90.9 50.7 85.5 60.9 L67.9 58 Q68 54 65.8 50.9Z",
  "M71.4 28 Q82.8 31.6 84.2 43.3 L66.1 51.4 Q64 48.3 60.8 47.2Z",
  "M53.1 23.1 Q64.9 19.8 72.8 28.9 L61.3 47.4 Q58.2 46.2 55.2 47Z",
];

const UROPOD = "M0 -3.4 C6 -7.5 13 -8.2 18 -5 C19.6 -2 19.6 2 18 5 C13 8.2 6 7.5 0 3.4 Z";
const TELSON = "M0 -3.6 C7 -5 14 -4 21 0 C14 4 7 5 0 3.6 Z";

function Tom(): JSX.Element {
  return (
    <>
      {/* râu dài vắt ngược qua lưng */}
      <path d="M27 31 C17 20 20 7 36 6 C52 5 68 9 86 20" strokeWidth={1.9} />
      <path d="M29 30 C25 17 37 11 50 12 C64 13 78 20 91 31" strokeWidth={1.9} />
      <path d="M24 33 C17 35 12 39 9 45" strokeWidth={1.9} />
      {/* chân bò dưới đầu */}
      <path d="M36 44 L31 52 L26.5 53.5 M42 46 L38 54.5 L33.5 56.5 M48 47 L45.5 55 L41.5 57.5" strokeWidth={2.2} />
      {/* đuôi xoè: hai quạt bên + gai giữa */}
      <g transform="translate(48.6 75.8) rotate(158)">
        <path d={UROPOD} fill={CORAL} />
        <path d="M4 0 L15 0" strokeWidth={1.8} />
      </g>
      <g transform="translate(48.6 75.8) rotate(228)">
        <path d={UROPOD} fill={CORAL} />
        <path d="M4 0 L15 0" strokeWidth={1.8} />
      </g>
      <g transform="translate(48.6 75.8) rotate(193)">
        <path d={TELSON} fill={CORAL_LIGHT} />
      </g>
      {SHRIMP_SEGMENTS.map((d) => (
        <path key={d} d={d} fill={CORAL} />
      ))}
      {/* đầu + chuỷ */}
      <path
        d="M56 22 C47 18.5 37 20 31 24.5 L13 26.5 L29 30.5 C26.5 36 28.5 42.5 34.5 45 C42 48 50 48.5 56.5 47.5 Z"
        fill={CORAL}
      />
      <path d="M36 26 C42 23 49 22.5 53 23.5 C47 26 41 28 37 31 Z" fill={CORAL_LIGHT} stroke="none" />
      <Eye x={33} y={30} r={3.6} />
    </>
  );
}

/** Cá chép nghiêng ngược dòng: thân dài, vây lưng, đuôi chẻ, vảy cung, râu. */
const FISH_BODY =
  "M8 50 C9 41 21 34 37 34 C51 34 61 39.5 71.5 45.5 L71.5 54.5 C61 60.5 51 66 37 66 C21 66 9 59 8 50 Z";
const FISH_SCALES = [
  [36, 41], [44, 40.5], [52, 41.5], [60, 44],
  [40, 49], [48, 49], [56, 49.5], [64, 50],
  [36, 57], [44, 57.5], [52, 57], [60, 55.5],
].map(([x, y]) => `M${x} ${y - 3.6} Q${x + 4.2} ${y} ${x} ${y + 3.6}`);

function Ca(): JSX.Element {
  return (
    <g transform="rotate(-16 50 50)">
      {/* đuôi chẻ */}
      <path d="M68 47 C75 40 81.5 33 91 28 C89.5 37 88 44 84.5 50 C88 56 89.5 63 91 72 C81.5 67 75 60 68 53 Z" fill={RED} />
      <path d="M73 48.5 L87 33 M73 51.5 L87 67" stroke={RED_DARK} strokeWidth={2} />
      {/* vây lưng, vây bụng, vây hậu môn */}
      <path d="M27 37 C31 27 41 21.5 56 21 C55.5 27 59 34 64 41 Z" fill={RED} />
      <path d="M36 31 L40 24.5 M44 30 L47.5 23 M52 32 L54.5 24" stroke={RED_DARK} strokeWidth={2} />
      <path d="M35 63 C34 70 30.5 75.5 25.5 79 C33.5 79 41.5 73.5 45.5 65 Z" fill={RED} />
      <path d="M55 61 C57 67 59.5 70.5 63.5 72.5 C64 66.5 64.5 62 66.5 57 Z" fill={RED} />
      {/* thân: bụng vàng, lưng đỏ */}
      <path d={FISH_BODY} fill={GOLD} />
      <path d="M10 45 C14 38.5 24 34.5 37 34.5 C51 34.5 61 40 71.2 46 L71.2 48.5 C61 44.5 51 42.5 37 44 C26 45.5 17 49 10 45 Z" fill={RED} stroke="none" />
      <path d="M15 58 C22 63.5 31 65.2 42 64.6 C35 63 26 60 20.5 55 Z" fill={GOLD_LIGHT} stroke="none" />
      <path d={FISH_BODY} />
      {FISH_SCALES.map((d) => (
        <path key={d} d={d} stroke={RED_DARK} strokeWidth={1.9} />
      ))}
      {/* mang, vây ngực, mắt, miệng, râu */}
      <path d="M26.5 37.5 C20.5 44 20.5 56.5 27.5 63.5" strokeWidth={2.4} />
      <path d="M29.5 55 C34.5 58 37.5 62 36.5 68 C32.5 65 29.5 61 29.5 55 Z" fill={RED} strokeWidth={2.2} />
      <Eye x={17} y={46.5} r={4.4} />
      <path d="M8.5 51.5 L12.5 52" strokeWidth={2.2} />
      <path d="M10.5 54 C6.5 57 5 61 6 65.5" strokeWidth={1.9} />
    </g>
  );
}

/** Gà trống: mào đỏ, mỏ vàng, bờm vàng, đuôi cong nhiều lông. */
function Ga(): JSX.Element {
  return (
    <>
      {/* đuôi: lông cong nhiều màu, vẽ sau thân */}
      <path d="M58 50 C57 32 64 17 77 7.5 C75 20 72 36 70 52 Z" fill={BLACK} />
      <path d="M61 51 C64 31 78 15 94 16 C82 22 75 36 72 55 Z" fill={GREEN} />
      <path d="M67 46 C71 34 79 25 89 20" stroke={GREEN_LIGHT} strokeWidth={2} />
      <path d="M63 54 C72 37 88 30 97 40 C88 40 80 47 75 60 Z" fill={GREEN_DARK} />
      <path d="M64 58 C75 51 89 53 92 66 C84 61 76 63 70 69 Z" fill={YELLOW} />
      <path d="M66 64 C74 63 81 67 83 76 C78 72 72 71.5 67.5 73 Z" fill={BLACK} />
      {/* chân */}
      <Limb d="M46 73 L44 88" color={YELLOW} w={7.6} />
      <Limb d="M57 73 L59 88" color={YELLOW} w={7.6} />
      <path d="M44 88 L36.5 90 M44 88 L43.5 93.5 M44 88 L50 90 M59 88 L53 90 M59 88 L59.5 93.5 M59 88 L66.5 90" strokeWidth={2.6} />
      {/* thân */}
      <path d="M28 50 C25 65 36 80 53 79 C66 78 75 68 73 55 C71.5 47 64 44 54 46 C46 47.5 38 46 35 40 Z" fill={RED} />
      <path d="M31 57 C31 64 35 70 41 73 C37 67 35 62 35 56 Z" fill={RED_LIGHT} stroke="none" />
      {/* cánh */}
      <path d="M40 57 C47 50 62 51 68 59 C64 68 55 72 45 69 C40 67 38 62 40 57 Z" fill={GOLD} />
      <path d="M46 62 Q54 60 62 62 M47 66.5 Q54 65 60 66.5" stroke={GOLD_DARK} strokeWidth={2} />
      {/* bờm + đầu */}
      <path d="M22 26 C21 17 29 12 36 15 C42 18 41 26 41 32 C42 38 44 42 48 47 C40 51 31 50 27 44 C24 39 22.5 33 22 26 Z" fill={GOLD} />
      <path d="M30 38 Q33 43 38 45 M34 33 Q37 39 42 42" stroke={GOLD_DARK} strokeWidth={2} />
      {/* mào */}
      <path d="M23 18 C20 12 24 8 28 11 C28 6 33.5 5 35 9.5 C37.5 6.5 42.5 8.5 41 13.5 C42.5 16.5 39.5 19 37 18.5 L25 20 Z" fill={RED} />
      {/* mỏ, tích, mắt */}
      <path d="M23 23 L13 27 L23 30 Z" fill={YELLOW} />
      <path d="M23.5 30 C20.5 35.5 23 40 27 38 C29.5 36.5 28.5 32 26 29.5 Z" fill={RED} />
      <circle cx={29.5} cy={23.5} r={2.6} fill={INK} stroke="none" />
      <circle cx={28.8} cy={22.7} r={0.9} fill={WHITE} stroke="none" />
    </>
  );
}

/** Hươu sao đang nhảy: gạc phân nhánh, đốm trắng trên lưng. */
const DEER_SPOTS = [
  [45, 48], [53, 47.2], [61, 47.6], [69, 46.5], [49, 53.5], [57, 53.2], [65, 52.6], [74, 51],
];

function Nai(): JSX.Element {
  return (
    <>
      {/* gạc phía xa + chân phía xa */}
      <Limb d="M26.5 20 C24 13.5 19.5 9.5 13.5 8 M22.5 13 L21.5 5.5 M17.5 9.6 L15 4" color={BROWN_DARK} w={6.2} />
      <Limb d="M37 59 L31.5 69.5 L37.5 76" color={BROWN_DARK} w={7.4} />
      <Limb d="M70 60 L74 71.5 L82 79" color={BROWN_DARK} w={7.4} />
      {/* chân phía gần */}
      <Limb d="M39 59 L28 65.5 L19 66" color={BROWN} w={7.6} />
      <Limb d="M74 58 L84 66.5 L93 70" color={BROWN} w={7.6} />
      {[
        [37.5, 76], [82, 79], [19, 66], [93, 70],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill={INK} stroke="none" />
      ))}
      {/* đuôi cờ trắng */}
      <path d="M80.5 46 C82 41.5 86 39.5 88.5 41 C89 44 86 47 82 48 Z" fill={WHITE} />
      {/* thân + cổ một khối */}
      <path
        d="M22 33 C24 42 26 50 31 56 C34 62 42 64.5 52 64.5 C62 64.5 70 64 76 62.5 C85 60 87 50 81 45 C75 41 66 45 56 44 C47 43 42 42 38 37 C35 33 34 29 33 24 Z"
        fill={BROWN}
      />
      <path d="M33 58 C40 62.5 52 63.2 64 62.5 C56 66 44 66 36 62 Z" fill={BROWN_LIGHT} stroke="none" />
      <path d="M26 36 C27 44 29.5 50 33.5 54.5 C31 48 29.5 42 29 35 Z" fill={BROWN_LIGHT} stroke="none" />
      {/* tai */}
      <path d="M34 23 C39 18.5 45 18 48.5 19.5 C45.5 24 40.5 26.5 35.5 27 Z" fill={BROWN} />
      <path d="M37.5 23.6 C40.5 21.5 43.5 21 45.5 21.2 C43.5 23 41 24.2 38.5 24.7 Z" fill={BROWN_LIGHT} stroke="none" />
      {/* đầu */}
      <path
        d="M27 18.5 C32 17.5 36.5 21 36.5 26 C36.5 30 33.5 32.5 30 33.5 C24 35.5 19 38.5 14.5 39 C10.5 39.5 9 35.5 11.5 33.5 C15.5 30 19 25 22 21 C23.5 19.5 25 18.8 27 18.5 Z"
        fill={BROWN}
      />
      <circle cx={11.8} cy={35.6} r={2.3} fill={INK} stroke="none" />
      <circle cx={27.6} cy={25} r={2.4} fill={INK} stroke="none" />
      <circle cx={27} cy={24.3} r={0.8} fill={WHITE} stroke="none" />
      {/* gạc phía gần */}
      <Limb d="M31 19.5 C33 12 38 8 46 6.5 M34.5 12.5 L33 5 M39.5 8.6 L40.5 2.5" color={BROWN_DARK} w={6.2} />
      {DEER_SPOTS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2.3} fill={WHITE} stroke="none" />
      ))}
    </>
  );
}

const ART: Record<Animal, () => JSX.Element> = {
  nai: Nai,
  bau: Bau,
  ga: Ga,
  ca: Ca,
  cua: Cua,
  tom: Tom,
};

// Canh giữa + đưa mỗi con về ~80–90% khung (đo bằng quét pixel ở scripts/render-art.mts).
const FIT: Record<Animal, string> = {
  nai: "translate(-2.25 9)",
  bau: "translate(50 50) scale(0.93) translate(-52.5 -49)",
  ga: "translate(50 50) scale(0.94) translate(-55 -50)",
  ca: "translate(-2.5 -1)",
  cua: "translate(50 50) scale(0.92) translate(-50 -49.25)",
  tom: "translate(0 3.25)",
};

export function AnimalArt({
  animal,
  className,
  title,
}: {
  animal: Animal;
  className?: string;
  title?: string;
}): JSX.Element {
  const Art = ART[animal];
  return (
    <svg
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <g transform={FIT[animal]} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" strokeLinecap="round">
        <Art />
      </g>
    </svg>
  );
}
