// Implements: FR-UI-014 — câu trêu: mỗi người thua một câu, tất định (cả bàn thấy giống nhau), đúng tình huống.
import { describe, expect, it } from "vitest";
import { roundTaunts, type TauntInput } from "@/modules/game/taunts";

const base: TauntInput = {
  roundId: "r1",
  dice: ["ca", "ca", "ga"],
  bankerPlayerId: "host",
  results: [
    { playerId: "a", net: 20 },
    { playerId: "b", net: -10 },
    { playerId: "c", net: -5 },
    { playerId: "host", net: -5, banker: true },
  ],
  stakes: [
    { playerId: "a", animal: "ca", amount: 10 },
    { playerId: "b", animal: "tom", amount: 10 },
    { playerId: "c", animal: "nai", amount: 2 },
    { playerId: "c", animal: "bau", amount: 3 },
  ],
  players: [
    { playerId: "a", nickname: "Sếp Tổng", balance: 120 },
    { playerId: "b", nickname: "Bố Già", balance: 90 },
    { playerId: "c", nickname: "Dev Ế", balance: 95 },
    { playerId: "host", nickname: "Cá Mập", balance: 95 },
  ],
};

describe("taunts", () => {
  it("mỗi người thua (kể cả nhà cái lỗ) một câu có tên mình; người thắng đậm nhất một câu khen", () => {
    const t = roundTaunts(base);
    expect(t.filter((x) => x.tone === "lose").map((x) => x.playerId)).toEqual(["b", "c", "host"]);
    expect(t[0]).toMatchObject({ playerId: "a", tone: "win" });
    for (const x of t) expect(x.text).toContain(base.players.find((p) => p.playerId === x.playerId)!.nickname);
    expect(t.find((x) => x.playerId === "host")!.text).toMatch(/Nhà cái/);
  });

  it("tất định: cùng lượt cùng câu; lượt khác có thể khác", () => {
    expect(roundTaunts(base)).toEqual(roundTaunts(base));
  });

  it("dồn hết vào một con → câu 'all-in' nhắc tên con vật; cháy túi → câu cháy túi", () => {
    expect(roundTaunts(base).find((x) => x.playerId === "b")!.text).toMatch(/Tôm/);
    const broke = roundTaunts({ ...base, players: base.players.map((p) => (p.playerId === "c" ? { ...p, balance: 0 } : p)) });
    expect(broke.find((x) => x.playerId === "c")!.text).toMatch(/cháy túi|hết xu/);
  });

  it("ra ba mặt giống nhau mà không đặt con đó → câu 'ba mặt'", () => {
    const t = roundTaunts({ ...base, dice: ["cua", "cua", "cua"] });
    expect(t.find((x) => x.playerId === "c")!.text).toMatch(/Cua/);
  });

  it("không ai thua → không có câu trêu", () => {
    expect(roundTaunts({ ...base, results: [{ playerId: "a", net: 5 }] })).toEqual([]);
  });
});
