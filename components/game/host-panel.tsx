"use client";
// Implements: FR-UI-005, FR-SESS-003, FR-SESS-006, FR-SESS-007, FR-SESS-009, FR-ROUND-001..003 — điều khiển chủ xới (làm
// cái): nút chính theo ngữ cảnh + nhịp chờ (mở cược tối thiểu, giữ kết quả) + đồng hồ 2 phút; chuyển chủ xới chỉ khi
// không có lượt mở; kết thúc xới (xác nhận). Người khác thấy đồng hồ của chủ xới.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { TableSnapshot } from "@/modules/realtime/snapshot";
import { secondsUntil } from "./snapshot-store";

export type HostAction = "start" | "newRound" | "lock" | "roll" | "end" | { transferTo: string } | { kick: string };

function mmss(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

export function HostPanel({
  snapshot,
  meId,
  busy,
  serverNow,
  onAction,
}: {
  snapshot: TableSnapshot;
  meId: string;
  busy: boolean;
  serverNow: number;
  onAction: (a: HostAction) => void;
}) {
  const [menu, setMenu] = useState<"none" | "transfer" | "end" | "kick">("none");
  const isHost = snapshot.session.hostPlayerId === meId;
  const status = snapshot.session.status;
  const round = snapshot.round;
  if (status === "FINISHED") return null;

  const host = snapshot.players.find((p) => p.playerId === snapshot.session.hostPlayerId);
  const idleLeft = secondsUntil(snapshot.session.hostDeadlineAt, serverNow);
  const roundOpen = round?.status === "BETTING" || round?.status === "LOCKED";
  const others = snapshot.players.filter((p) => p.playerId !== meId);
  // Người cháy túi (0 xu) và không còn cược chờ ở lượt đang mở → chủ xới mời ra được (FR-SESS-012).
  const pendingOf = new Set((roundOpen ? (round?.stakes ?? []) : []).map((x) => x.playerId));
  const broke = others.filter((p) => p.balance === 0 && !pendingOf.has(p.playerId));
  const idleNote =
    idleLeft !== null && others.length > 0 ? (
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${idleLeft <= 30 ? "bg-red-700 text-white" : "bg-black/30 text-cream/80"}`}>
        ⏳ {mmss(idleLeft)}
      </span>
    ) : null;

  if (!isHost) {
    return (
      <div className="flex items-center justify-center gap-2 text-xs text-cream/80">
        <span>
          👑 Chủ xới (làm cái): <b>{host?.nickname}</b>
        </span>
        {idleNote}
        {idleLeft !== null && idleLeft <= 30 && <span>— hết giờ quyền cái chuyển cho người nhiều xu nhất</span>}
      </div>
    );
  }

  // Nhịp chơi: mở cược tối thiểu trước khi khoá/lắc; giữ kết quả tối thiểu trước lượt sau.
  const bettingWait =
    round?.status === "BETTING"
      ? secondsUntil(new Date(Date.parse(round.startedAt) + snapshot.config.minBettingSeconds * 1000).toISOString(), serverNow)
      : null;
  const resultWait =
    round?.status === "SETTLED" && round.settledAt
      ? secondsUntil(new Date(Date.parse(round.settledAt) + snapshot.config.resultHoldSeconds * 1000).toISOString(), serverNow)
      : null;

  let primary: { label: string; action: HostAction; wait: number | null } | null = null;
  let secondary: { label: string; action: HostAction; wait: number | null } | null = null;
  if (status === "WAITING") primary = { label: "Bắt đầu xới", action: "start", wait: null };
  else if (!round || round.status === "SETTLED" || round.status === "CANCELLED")
    primary = { label: round ? "Mở lượt mới" : "Mở lượt đầu tiên", action: "newRound", wait: resultWait };
  else if (round.status === "BETTING") {
    primary = { label: "Khoá cược", action: "lock", wait: bettingWait };
    secondary = { label: "🎲 Lắc luôn", action: "roll", wait: bettingWait };
  } else if (round.status === "LOCKED") primary = { label: "🎲 Lắc!", action: "roll", wait: null };

  const label = (b: { label: string; wait: number | null }) => (b.wait ? `${b.label} (${b.wait}s)` : b.label);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-bold text-gold">👑 Bạn đang làm cái</span>
      {idleNote}
      {primary && (
        <Button disabled={busy || Boolean(primary.wait)} onClick={() => onAction(primary.action)} className="text-base">
          {label(primary)}
        </Button>
      )}
      {secondary && (
        <Button variant="cream" disabled={busy || Boolean(secondary.wait)} onClick={() => onAction(secondary.action)}>
          {label(secondary)}
        </Button>
      )}
      <Button
        variant="ghost"
        disabled={busy || others.length === 0 || roundOpen}
        title={roundOpen ? "Lắc xong lượt này mới chuyển được" : undefined}
        onClick={() => setMenu("transfer")}
        className="text-sm"
      >
        Chuyển chủ xới
      </Button>
      {broke.length > 0 && (
        <Button variant="ghost" disabled={busy} onClick={() => setMenu("kick")} className="text-sm">
          🚪 Mời ra ({broke.length})
        </Button>
      )}
      <Button variant="ghost" disabled={busy} onClick={() => setMenu("end")} className="text-sm">
        Kết thúc xới
      </Button>
      {idleLeft !== null && idleLeft <= 30 && others.length > 0 && (
        <p className="w-full text-center text-xs text-lose">Thao tác đi! Hết giờ quyền cái tự chuyển cho người nhiều xu nhất.</p>
      )}

      <Modal open={menu === "transfer"} onClose={() => setMenu("none")} title="Chuyển chủ xới">
        <p className="mb-3 text-sm text-cream/80">Người nhận 👑 sẽ làm cái bằng xu của mình. Bạn trở thành người chơi thường.</p>
        <ul className="grid grid-cols-2 gap-2">
          {others.map((p) => (
            <li key={p.playerId}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-2xl bg-black/30 px-3 py-2 text-left hover:bg-black/50"
                onClick={() => {
                  setMenu("none");
                  onAction({ transferTo: p.playerId });
                }}
              >
                <span className="text-2xl" aria-hidden>
                  {p.avatar}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.nickname}</span>
                  <span className="text-xs text-gold-soft">{p.balance} xu</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={menu === "kick"} onClose={() => setMenu("none")} title="Mời người hết xu ra">
        <p className="mb-3 text-sm text-cream/80">Người đã cháy túi sẽ rời bàn, chỉ còn được xem. Thành tích vẫn giữ trong tổng kết.</p>
        <ul className="space-y-2">
          {broke.map((p) => (
            <li key={p.playerId} className="flex items-center gap-3 rounded-2xl bg-black/30 px-3 py-2">
              <span className="text-2xl" aria-hidden>
                {p.avatar}
              </span>
              <span className="flex-1 truncate font-semibold">{p.nickname}</span>
              <Button
                variant="danger"
                className="min-h-9 px-3 text-sm"
                onClick={() => {
                  setMenu("none");
                  onAction({ kick: p.playerId });
                }}
              >
                Mời ra
              </Button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={menu === "end"} onClose={() => setMenu("none")} title="Kết thúc xới?">
        <p className="text-cream/90">
          Chốt sổ xới hôm nay và xem tổng kết. Lượt đang mở (nếu có) sẽ bị huỷ và hoàn xu. Không mở lại được.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setMenu("none")}>
            Chơi tiếp
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setMenu("none");
              onAction("end");
            }}
          >
            Kết thúc xới
          </Button>
        </div>
      </Modal>
    </div>
  );
}
