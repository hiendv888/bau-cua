"use client";
// Implements: FR-UI-009, FR-STAT-001, FR-ROUND-006, FR-LEDG-006 — panel Xếp hạng | Lịch sử lượt | Xu của tôi.
import { useEffect, useState } from "react";
import { AnimalArt } from "@/components/art/animals";
import { api } from "@/components/lib/api";
import { Modal } from "@/components/ui/modal";
import type { Animal } from "@/modules/game/animals";
import type { SnapshotPlayer } from "@/modules/realtime/snapshot";
import { signed } from "./format";

type Tab = "rank" | "rounds" | "ledger";
type RoundRow = { id: string; number: number; status: string; dice: Animal[] | null; totalStaked: number; totalPayout: number; players: number };
type LedgerRow = { id: string; type: string; amount: number; balanceAfter: number; roundNumber: number | null; at: string };

const LEDGER_LABEL: Record<string, string> = {
  INITIAL: "Nhận xu đầu xới",
  BET: "Đặt cược",
  BET_CANCEL: "Huỷ cược",
  PAYOUT: "Trả thưởng",
  REFUND: "Hoàn cược",
};

export function DiceIcons({ dice, size = "size-6" }: { dice: Animal[]; size?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {dice.map((d, i) => (
        <span key={i} className={`${size} rounded-md bg-cream p-0.5`}>
          <AnimalArt animal={d} />
        </span>
      ))}
    </span>
  );
}

export function SidePanel({
  open,
  tab,
  onTab,
  onClose,
  sessionId,
  players,
  ranking,
  hostId,
  meId,
  version,
}: {
  open: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  onClose: () => void;
  sessionId: string;
  players: SnapshotPlayer[];
  /** Thứ hạng do server tính (snapshot.ranking). */
  ranking: string[];
  hostId: string;
  meId: string | undefined;
  version: number;
}) {
  const [rounds, setRounds] = useState<RoundRow[] | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[] | null>(null);

  useEffect(() => {
    if (!open) return;
    if (tab === "rounds") api<{ rounds: RoundRow[] }>("GET", `/api/sessions/${sessionId}/rounds`).then((r) => setRounds(r.rounds), () => {});
    if (tab === "ledger") api<{ transactions: LedgerRow[] }>("GET", `/api/sessions/${sessionId}/ledger`).then((r) => setLedger(r.transactions), () => {});
  }, [open, tab, sessionId, version]);

  const byId = new Map(players.map((p) => [p.playerId, p]));
  const ranked = ranking.map((id) => byId.get(id)).filter((p): p is SnapshotPlayer => Boolean(p));
  const tabs: [Tab, string][] = [
    ["rank", "Xếp hạng"],
    ["rounds", "Lịch sử lượt"],
    ["ledger", "Xu của tôi"],
  ];
  return (
    <Modal open={open} onClose={onClose} title="Bảng xới" side>
      <div role="tablist" className="mb-4 flex gap-1 rounded-full bg-black/30 p-1">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => onTab(k)}
            className={`flex-1 rounded-full px-2 py-2 text-sm font-semibold ${tab === k ? "bg-gold text-ink" : "text-cream/80"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "rank" && (
        <ol className="space-y-2">
          {ranked.map((p, i) => {
            const net = p.balance - p.startingBalance;
            return (
              <li key={p.playerId} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${p.playerId === meId ? "bg-gold/20" : "bg-black/25"}`}>
                <span className="w-6 text-center font-extrabold text-gold">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
                <span className="text-2xl" aria-hidden>
                  {p.avatar}
                </span>
                <span className="flex-1 truncate font-semibold">
                  {p.nickname} {p.playerId === hostId && "👑"}
                </span>
                <span className="text-right tabular-nums">
                  <span className="block font-extrabold text-gold-soft">{p.balance} xu</span>
                  <span className={`text-xs ${net > 0 ? "text-win" : net < 0 ? "text-lose" : "text-cream/60"}`}>{signed(net)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {tab === "rounds" &&
        (rounds === null ? (
          <p className="text-cream/70">Đang tải…</p>
        ) : rounds.length === 0 ? (
          <p className="text-cream/70">Chưa có lượt nào.</p>
        ) : (
          <ul className="space-y-2">
            {rounds.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-black/25 px-3 py-2">
                <span className="w-10 font-bold text-gold">#{r.number}</span>
                {r.dice ? <DiceIcons dice={r.dice} /> : <span className="text-sm text-cream/60">{r.status === "CANCELLED" ? "Đã huỷ" : "Đang chơi"}</span>}
                <span className="ml-auto text-right text-xs tabular-nums text-cream/80">
                  cược {r.totalStaked} · trả {r.totalPayout}
                  <br />
                  {r.players} người
                </span>
              </li>
            ))}
          </ul>
        ))}
      {tab === "ledger" &&
        (ledger === null ? (
          <p className="text-cream/70">Đang tải…</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {ledger.map((t) => (
              <li key={t.id} className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2">
                <span>
                  {LEDGER_LABEL[t.type] ?? t.type}
                  {t.roundNumber ? <span className="text-cream/60"> · lượt #{t.roundNumber}</span> : null}
                </span>
                <span className="tabular-nums">
                  <b className={t.amount > 0 ? "text-win" : "text-lose"}>{signed(t.amount)}</b>
                  <span className="text-cream/60"> → {t.balanceAfter}</span>
                </span>
              </li>
            ))}
          </ul>
        ))}
    </Modal>
  );
}
