// Implements: FR-PLAY-001, FR-SEC-005 — chuẩn hoá và kiểm nickname; khoá unique không phân biệt hoa thường.
const ALLOWED = /^[\p{L}\p{M}\p{N} .\-_']+$/u;

/** NFC, trim, gộp khoảng trắng. */
export function cleanNickname(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function nicknameKey(raw: string): string {
  return cleanNickname(raw).toLocaleLowerCase("vi-VN");
}

export function isValidNickname(raw: string): boolean {
  const n = cleanNickname(raw);
  const len = [...n].length;
  return len >= 2 && len <= 20 && ALLOWED.test(n) && /[\p{L}\p{N}]/u.test(n);
}

export const NICKNAME_SUGGESTIONS = [
  "Bố Già",
  "Sếp Tổng",
  "Thánh Nhọ",
  "Dev Ế",
  "Bug Hunter",
  "Cá Mập",
  "Người Qua Đường",
  "AI Không Biết Thua",
  "Thần Bài Xóm",
  "Vua Lì Đòn",
  "Tay Nhọ",
  "Kỳ Lân Lắc Bát",
  "Đại Gia Phố Núi",
  "Bà Tám",
  "Ông Hoàng Bầu Cua",
  "Cao Thủ Ẩn Danh",
] as const;
