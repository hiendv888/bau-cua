// Implements: FR-LEDG-003, FR-LEDG-007, FR-STAT-003, FR-STAT-004, BR-LEDG-001, A15 — golden luật trả thưởng (chủ xới
// làm cái: bankerNet = −tổng net người cược, khớp bankerNet() thuần) + tổng kết.
// Mỗi case: tests/golden/cases/<case>/{input,expected}.json. Thuần, không DB, không mạng.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Animal } from "@/modules/game/animals";
import { bankerNet } from "@/modules/game/banker";
import { settleBets } from "@/modules/game/payout";
import { assignTitles, computePlayerStats, computeTotals } from "@/modules/stats/compute";

const dir = join(__dirname, "cases");
type Bet = { player: string; animal: Animal; amount: number };
const read = (c: string, f: string) => JSON.parse(readFileSync(join(dir, c, f), "utf8"));

describe("golden payout", () => {
  for (const name of readdirSync(dir).sort()) {
    const input = read(name, "input.json");
    const expected = read(name, "expected.json");

    if (input.kind === "round") {
      it(`${name}: ${input.note}`, () => {
        const bets: Bet[] = input.bets;
        const settled = settleBets(
          bets.map((b, i) => ({ betId: String(i), animal: b.animal, amount: b.amount })),
          input.dice,
        );
        expect(settled.map(({ status, matchCount, payout }) => ({ status, matchCount, payout }))).toEqual(expected.bets);
        const net: Record<string, number> = {};
        const balances: Record<string, number> = {};
        for (const p of input.players) balances[p.id] = p.startingBalance;
        bets.forEach((b, i) => {
          net[b.player] = (net[b.player] ?? 0) + settled[i].payout - b.amount;
          balances[b.player] += settled[i].payout - b.amount;
        });
        expect(net).toEqual(expected.net);
        expect(balances).toEqual(expected.balances);
        expect(-Object.values(net).reduce((s, n) => s + n, 0)).toBe(expected.bankerNet);
        const stakes: Partial<Record<Animal, number>> = {};
        for (const b of bets) stakes[b.animal] = (stakes[b.animal] ?? 0) + b.amount;
        expect(bankerNet(stakes, input.dice)).toBe(expected.bankerNet);
      });
    }

    if (input.kind === "summary") {
      it(`${name}: ${input.note}`, () => {
        const balances: Record<string, number> = {};
        for (const p of input.players) balances[p.id] = p.startingBalance;
        const statBets: { playerId: string; roundNumber: number; amount: number; status: string; payout: number }[] = [];
        input.rounds.forEach((r: { dice: Animal[]; bets: Bet[] }, idx: number) => {
          const settled = settleBets(
            r.bets.map((b, i) => ({ betId: String(i), animal: b.animal, amount: b.amount })),
            r.dice,
          );
          r.bets.forEach((b, i) => {
            balances[b.player] += settled[i].payout - b.amount;
            statBets.push({ playerId: b.player, roundNumber: idx + 1, amount: b.amount, status: settled[i].status, payout: settled[i].payout });
          });
        });
        const players = input.players.map((p: { id: string; nickname: string; startingBalance: number; joinedAt: string }) => ({
          playerId: p.id,
          nickname: p.nickname,
          avatar: "😎",
          startingBalance: p.startingBalance,
          balance: balances[p.id],
          joinedAt: p.joinedAt,
        }));
        const ranking = computePlayerStats(players, statBets);
        expect(
          ranking.map((s) => ({
            player: s.playerId,
            net: s.net,
            rounds: s.rounds,
            roundsWon: s.roundsWon,
            winRate: s.winRate,
            biggestWin: s.biggestWin,
            totalBet: s.totalBet,
            blankRounds: s.blankRounds,
          })),
        ).toEqual(expected.ranking);
        expect(Object.fromEntries(assignTitles(ranking).map((t) => [t.key, t.playerId]))).toEqual(expected.titles);
        expect(computeTotals(players)).toEqual(expected.totals);
      });
    }
  }
});
