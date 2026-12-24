"use client";
// Implements: FR-UI-005, FR-SESS-003, FR-SESS-006, FR-SESS-007, FR-SESS-009, FR-ROUND-001..003 — điều khiển của chủ xới:
// nút chính theo ngữ cảnh + chuyển host + kết thúc xới (xác nhận). Player thường chỉ thấy "nhận quyền" khi host vắng lâu.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { TableSnapshot } from "@/modules/realtime/snapshot";

export type HostAction = "start" | "newRound" | "lock" | "roll" | "end" | "claim" | { transferTo: string };

export function HostPanel({
  snapshot,
  meId,
  busy,
  hostOfflineLong,
  onAction,
}: {
  snapshot: TableSnapshot;
  meId: string;
  busy: boolean;
  hostOfflineLong: boolean;
  onAction: (a: HostAction) => void;
}) {
  const [menu, setMenu] = useState<"none" | "transfer" | "end">("none");
  const isHost = snapshot.session.hostPlayerId === meId;
  const status = snapshot.session.status;
  const round = snapshot.round;
  if (status === "FINISHED") return null;

  if (!isHost) {
    return hostOfflineLong ? (
      <div className="flex justify-center">
        <Button variant="cream" disabled={busy} onClick={() => onAction("claim")}>
          👑 Chủ xới vắng lâu — nhận quyền chủ xới
        </Button>
      </div>
    ) : null;
  }

  let primary: { label: string; action: HostAction } | null = null;
  let secondary: { label: string; action: HostAction } | null = null;
  if (status === "WAITING") primary = { label: "Bắt đầu xới", action: "start" };
  else if (!round || round.status === "SETTLED" || round.status === "CANCELLED")
    primary = { label: round ? "Mở lượt mới" : "Mở lượt đầu tiên", action: "newRound" };
  else if (round.status === "BETTING") {
    primary = { label: "Khoá cược", action: "lock" };
    secondary = { label: "🎲 Lắc luôn", action: "roll" };
  } else if (round.status === "LOCKED") primary = { label: "🎲 Lắc!", action: "roll" };

  const others = snapshot.players.filter((p) => p.playerId !== meId);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-bold text-gold">👑 Bạn là chủ xới</span>
      {primary && (
        <Button disabled={busy} onClick={() => onAction(primary.action)} className="text-base">
          {primary.label}
        </Button>
      )}
      {secondary && (
        <Button variant="cream" disabled={busy} onClick={() => onAction(secondary.action)}>
          {secondary.label}
        </Button>
      )}
      <Button variant="ghost" disabled={busy || others.length === 0} onClick={() => setMenu("transfer")} className="text-sm">
        Chuyển chủ xới
      </Button>
      <Button variant="ghost" disabled={busy} onClick={() => setMenu("end")} className="text-sm">
        Kết thúc xới
      </Button>

      <Modal open={menu === "transfer"} onClose={() => setMenu("none")} title="Chuyển chủ xới">
        <p className="mb-3 text-sm text-cream/80">Chọn người nhận 👑. Bạn sẽ trở thành người chơi thường.</p>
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
                <span className="truncate font-semibold">{p.nickname}</span>
              </button>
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
