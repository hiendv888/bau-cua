// Implements: FR-SESS-001 — ngày chơi theo Asia/Ho_Chi_Minh.
import { describe, expect, it } from "vitest";
import { dateOnly, formatDateOnly, vnDate } from "@/lib/time";

describe("time vnDate", () => {
  it("16:59Z ngày 24 vẫn là 24/12 giờ VN, 17:00Z là 25/12", () => {
    expect(vnDate(new Date("2026-12-24T16:59:59Z"))).toBe("2026-12-24");
    expect(vnDate(new Date("2026-12-24T17:00:00Z"))).toBe("2026-12-25");
  });
  it("dateOnly ↔ formatDateOnly giữ nguyên ngày", () => {
    expect(formatDateOnly(dateOnly("2026-01-31"))).toBe("2026-01-31");
  });
});
