// Implements: FR-RT-002, FR-RT-003, FR-UI-006, FR-UI-012 — logic client: chọn snapshot, chu kỳ poll, diff stake, thông báo lỗi.
import { describe, expect, it } from "vitest";
import { FRIENDLY, friendlyMessage } from "@/components/game/messages";
import {
  POLL_DEGRADED_MS,
  POLL_FAST_MS,
  POLL_SLOW_MS,
  diffStakes,
  justSettled,
  pickSnapshot,
  pollDelay,
  realtimeMissed,
} from "@/components/game/snapshot-store";
import { ERROR_CATALOG } from "@/lib/http/errors";
import type { TableSnapshot } from "@/modules/realtime/snapshot";
import type { RoundView } from "@/modules/round/view";

const snap = (id: string, version: number, round: Partial<RoundView> | null = null) =>
  ({ version, session: { id }, round: round ? { id: "r1", status: "BETTING", stakes: [], ...round } : null }) as unknown as TableSnapshot;

describe("snapshot-store pickSnapshot", () => {
  it("cùng xới: giữ version lớn hơn, không lùi", () => {
    expect(pickSnapshot(snap("s", 5), snap("s", 4), false)?.version).toBe(5);
    expect(pickSnapshot(snap("s", 5), snap("s", 6), false)?.version).toBe(6);
    expect(pickSnapshot(snap("s", 5), snap("s", 5), true)?.version).toBe(5);
  });
  it("khác xới: chỉ nguồn authoritative mới được đổi", () => {
    expect(pickSnapshot(snap("a", 9), snap("b", 1), false)?.session.id).toBe("a");
    expect(pickSnapshot(snap("a", 9), snap("b", 1), true)?.session.id).toBe("b");
  });
  it("null: authoritative xoá, broadcast thì giữ", () => {
    expect(pickSnapshot(snap("a", 1), null, true)).toBeNull();
    expect(pickSnapshot(snap("a", 1), null, false)?.session.id).toBe("a");
  });
});

describe("snapshot-store poll", () => {
  it("không realtime → 2 s; realtime → 15 s; realtime hỏng → 3 s; lỗi liên tiếp → backoff tối đa 10 s", () => {
    expect(pollDelay({ subscribed: false, staleUntil: 0, now: 0, failures: 0 })).toBe(POLL_FAST_MS);
    expect(pollDelay({ subscribed: true, staleUntil: 0, now: 1, failures: 0 })).toBe(POLL_SLOW_MS);
    expect(pollDelay({ subscribed: true, staleUntil: 100, now: 1, failures: 0 })).toBe(POLL_DEGRADED_MS);
    expect(pollDelay({ subscribed: true, staleUntil: 0, now: 1, failures: 2 })).toBe(4000);
    expect(pollDelay({ subscribed: true, staleUntil: 0, now: 1, failures: 9 })).toBe(10_000);
  });
  it("poll thấy version mới hơn khi đang realtime → realtime đã bỏ lỡ", () => {
    expect(realtimeMissed(3, snap("s", 4), true)).toBe(true);
    expect(realtimeMissed(4, snap("s", 4), true)).toBe(false);
    expect(realtimeMissed(3, snap("s", 4), false)).toBe(false);
  });
});

describe("snapshot-store effects", () => {
  it("diffStakes: chỉ phần tăng của cùng lượt", () => {
    const prev = { id: "r1", stakes: [{ playerId: "a", animal: "ca", amount: 5 }] } as RoundView;
    const next = {
      id: "r1",
      stakes: [
        { playerId: "a", animal: "ca", amount: 7 },
        { playerId: "b", animal: "ga", amount: 1 },
      ],
    } as RoundView;
    expect(diffStakes(prev, next).map(({ playerId, animal, amount }) => [playerId, animal, amount])).toEqual([
      ["a", "ca", 2],
      ["b", "ga", 1],
    ]);
    expect(diffStakes(prev, { ...next, id: "r2" })).toEqual([]);
  });
  it("justSettled chỉ khi thấy lượt chuyển trạng thái, không phải lúc mở trang", () => {
    expect(justSettled(snap("s", 1, { status: "LOCKED" }), snap("s", 2, { status: "SETTLED" }))).toBe(true);
    expect(justSettled(null, snap("s", 2, { status: "SETTLED" }))).toBe(false);
    expect(justSettled(snap("s", 2, { status: "SETTLED" }), snap("s", 2, { status: "SETTLED" }))).toBe(false);
  });
});

describe("messages", () => {
  it("mọi mã lỗi API đều có câu tiếng Việt; mã lạ → câu chung", () => {
    for (const code of Object.keys(ERROR_CATALOG)) expect(FRIENDLY[code as keyof typeof FRIENDLY]).toBeTruthy();
    expect(friendlyMessage("XYZ")).toBe(FRIENDLY.INTERNAL_ERROR);
  });
});
