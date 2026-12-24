// Implements: FR-SESS-001, R8 — "ngày chơi" luôn theo giờ Việt Nam, không theo UTC.
export const GAME_TIME_ZONE = "Asia/Ho_Chi_Minh";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: GAME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** `YYYY-MM-DD` của thời điểm `now` theo Asia/Ho_Chi_Minh. */
export function vnDate(now: Date = new Date()): string {
  return dateFormatter.format(now);
}

/** Giá trị Date (00:00 UTC) để ghi cột `@db.Date` — Postgres chỉ giữ phần ngày. */
export function dateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/** Cột `@db.Date` đọc ra (00:00 UTC) → `YYYY-MM-DD`. */
export function formatDateOnly(d: Date): string {
  return d.toISOString().substring(0, 10);
}
