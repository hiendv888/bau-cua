// Implements: FR-UI-003, FR-UI-004 — định dạng hiển thị dùng chung.
export function formatVnDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export const SESSION_STATUS_LABEL: Record<string, string> = {
  WAITING: "Chờ bắt đầu",
  ACTIVE: "Đang chơi",
  FINISHED: "Đã kết thúc",
};

export const ROUND_STATUS_LABEL: Record<string, string> = {
  BETTING: "Đang nhận cược",
  LOCKED: "Đã khoá cược",
  SETTLED: "Có kết quả",
  CANCELLED: "Đã huỷ",
};
