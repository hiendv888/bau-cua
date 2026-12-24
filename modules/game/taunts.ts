// Implements: FR-UI-014 — câu trêu người thua mỗi lượt (INPUT 2026-12-24), cả bàn thấy cùng một câu. Chọn tất định
// theo (lượt, người chơi) — server dựng một lần trong snapshot, client chỉ hiển thị. Giọng đùa bạn bè, không xúc phạm.
import { ANIMAL_LABELS, type Animal } from "./animals";

export type TauntTone = "lose" | "win";
export type RoundTaunt = { playerId: string; tone: TauntTone; text: string };

export type TauntInput = {
  roundId: string;
  dice: readonly Animal[];
  bankerPlayerId: string;
  results: readonly { playerId: string; net: number; banker?: boolean }[];
  /** Cược đã lắc theo người × con vật. */
  stakes: readonly { playerId: string; animal: Animal; amount: number }[];
  players: readonly { playerId: string; nickname: string; balance: number }[];
};

const LOSE = [
  "{name} vừa cúng {xu} xu cho nhà cái — công đức vô lượng 🙏",
  "Xúc xắc đã seen {name} nhưng không rep 😶",
  "{name}: “lượt sau gỡ” — câu nói kinh điển của mọi huyền thoại 🤡",
  "{name} thua {xu} xu, đề nghị team mua cho {name} ly trà đá an ủi 🧋",
  "{name} đang tài trợ quỹ liên hoan cuối năm, xin cảm ơn nhà hảo tâm! 🎉",
  "{name} đặt cược bằng niềm tin, nhận về bài học 📚",
  "Nhà cái gửi lời cảm ơn chân thành tới {name} 🫡",
  "{name} hôm nay hên… nhưng ở chỗ khác 🍀",
  "{name} né được deadline chứ không né được xúc xắc 🏃",
  "Ví của {name} vừa giảm cân {xu} xu, không cần tập gym 🏋️",
  "{name} chọn sai con như chọn sai người yêu — biết vậy mà vẫn chọn 💔",
  "Breaking news: {name} mất {xu} xu, ước tính thiệt hại bằng 0,5 cốc trà sữa 📰",
  "{name} ơi, xúc xắc không đọc được lòng thành đâu 🎲",
  "{name} vừa đóng học phí khoá “Bầu Cua căn bản” 🎓",
];
const BIG_LOSS = [
  "{name} bay {xu} xu trong một nốt nhạc 🎵💸",
  "Một phút mặc niệm cho {xu} xu của {name} 🕯️",
  "{name} chơi lớn thật, lớn đến mức nhà cái phải đứng dậy vỗ tay 👏",
];
const ALL_IN = [
  "{name} dồn hết vào {con}, {con} quay lưng đi thẳng 🚶",
  "{name} tin {con} cả đời, {con} không tin lại {name} 😢",
  "{con} đã từ chối lời tỏ tình trị giá {xu} xu của {name} 💌",
];
const TRIPLE = [
  "Ba mặt {triple} cùng lúc mà {name} không đặt — đau hơn bị seen tin nhắn 📱",
  "Cả bát ra {triple}, riêng {name} ở nhầm vũ trụ 🌌",
];
const BROKE = [
  "{name} đã cháy túi 🔥 Mời ra ghế khán giả làm cổ động viên 📣",
  "{name} hết xu rồi — từ giờ chỉ được nhìn, cấm chạm 👀",
];
const BANKER_LOSE = [
  "Nhà cái {name} đang toát mồ hôi hột, chung {xu} xu 😰",
  "Nhà cái {name} vừa phát lì xì sớm {xu} xu 🧧",
];
const BIG_WIN = [
  "👑 {name} ăn đậm +{xu} xu — tối nay bao trà sữa cả team nhé!",
  "🤑 {name} +{xu} xu, mặt tươi như hoa đào ngày Tết 🌸",
  "🦈 {name} vừa đớp +{xu} xu, ai đó giữ ví giùm cái!",
];

/** Hash FNV-1a 32-bit — tất định, đủ trộn để mỗi người mỗi lượt một câu. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function pick(list: readonly string[], key: string): string {
  return list[hash(key) % list.length];
}

function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

export function roundTaunts(input: TauntInput): RoundTaunt[] {
  const nameOf = new Map(input.players.map((p) => [p.playerId, p]));
  const triple = input.dice.length === 3 && input.dice.every((d) => d === input.dice[0]) ? input.dice[0] : null;
  const out: RoundTaunt[] = [];

  for (const r of input.results) {
    if (r.net >= 0) continue;
    const p = nameOf.get(r.playerId);
    if (!p) continue;
    const key = `${input.roundId}|${r.playerId}`;
    const lost = -r.net;
    const mine = input.stakes.filter((s) => s.playerId === r.playerId);
    const animals = [...new Set(mine.map((s) => s.animal))];
    const vars = { name: p.nickname, xu: lost, con: animals[0] ? ANIMAL_LABELS[animals[0]] : "", triple: triple ? ANIMAL_LABELS[triple] : "" };
    let list: readonly string[] = LOSE;
    if (r.banker) list = BANKER_LOSE;
    else if (p.balance === 0) list = BROKE;
    else if (triple && !animals.includes(triple)) list = TRIPLE;
    else if (animals.length === 1 && mine.reduce((s, x) => s + x.amount, 0) >= 5) list = ALL_IN;
    else if (lost >= 15) list = BIG_LOSS;
    out.push({ playerId: r.playerId, tone: "lose", text: fill(pick(list, key), vars) });
  }

  // Một câu cho người ăn đậm nhất lượt (không phải nhà cái), nếu thắng ≥ 10.
  const top = [...input.results].filter((r) => !r.banker && r.net >= 10).sort((a, b) => b.net - a.net)[0];
  if (top) {
    const p = nameOf.get(top.playerId);
    if (p) out.unshift({ playerId: top.playerId, tone: "win", text: fill(pick(BIG_WIN, `${input.roundId}|win`), { name: p.nickname, xu: top.net }) });
  }
  return out;
}
