// Implements: FR-UI-004, FR-UI-008, FR-RT-004 — vòng người chơi: avatar, nickname, số dư, xu đặt lượt này, online, 👑 host,
// sáng khi vừa cược, lãi/lỗ nổi lên sau khi lật. Desktop: xếp trên elip quanh bàn (người xem ở đáy); mobile: dải cuộn ngang.
import type { SnapshotPlayer } from "@/modules/realtime/snapshot";
import type { PlayerRoundResult } from "@/modules/round/view";
import { anchorKey, useAnchors } from "./anchors";
import { signed } from "./format";
import { isOnline } from "./snapshot-store";

type SeatInfo = {
  player: SnapshotPlayer;
  stake: number;
  online: boolean;
  isHost: boolean;
  isMe: boolean;
  result: PlayerRoundResult | null;
};

function Seat({ s, compact, resultKey }: { s: SeatInfo; compact: boolean; resultKey: string | null }) {
  const { register } = useAnchors();
  return (
    <div className={`relative flex flex-col items-center ${compact ? "w-[72px] shrink-0" : "w-[92px]"} animate-bounce-in`}>
      <div
        ref={register(anchorKey.player(s.player.playerId))}
        className={`relative grid place-items-center rounded-full border-[3px] bg-felt-deep ${
          compact ? "size-12 text-2xl" : "size-16 text-4xl"
        } ${s.isMe ? "border-gold" : "border-gold-deep/70"} ${s.stake > 0 ? "animate-pulse-glow" : ""} ${s.online ? "" : "opacity-55 grayscale"}`}
      >
        <span aria-hidden>{s.player.avatar}</span>
        {s.isHost && (
          <span className="absolute -top-3 text-lg" title="Chủ xới" role="img" aria-label="Chủ xới">
            👑
          </span>
        )}
        <span
          className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-felt-dark ${s.online ? "bg-jade" : "bg-zinc-500"}`}
          role="img"
          aria-label={s.online ? "online" : "offline"}
        />
        {s.stake > 0 && (
          <span className="chip chip-10 absolute -left-2 -top-1 grid size-6 place-items-center text-[10px] font-extrabold text-gold-soft">
            {s.stake}
          </span>
        )}
        {s.result && resultKey && (
          <span
            key={resultKey}
            className={`animate-float-up pointer-events-none absolute -top-2 text-lg font-extrabold drop-shadow ${
              s.result.net > 0 ? "text-win" : s.result.net < 0 ? "text-lose" : "text-cream"
            }`}
          >
            {signed(s.result.net)}
          </span>
        )}
      </div>
      <span className={`mt-1 w-full truncate text-center font-semibold ${compact ? "text-[11px]" : "text-xs"} ${s.isMe ? "text-gold" : ""}`}>
        {s.player.nickname}
      </span>
      <span className={`font-extrabold tabular-nums text-gold-soft ${compact ? "text-xs" : "text-sm"}`}>{s.player.balance} xu</span>
    </div>
  );
}

export function buildSeats(
  players: SnapshotPlayer[],
  opts: {
    meId: string | undefined;
    hostId: string;
    serverTime: string;
    onlineWindowSeconds: number;
    stakes: { playerId: string; amount: number }[];
    results: PlayerRoundResult[] | null;
  },
): SeatInfo[] {
  const stakeOf = new Map<string, number>();
  for (const s of opts.stakes) stakeOf.set(s.playerId, (stakeOf.get(s.playerId) ?? 0) + s.amount);
  const resultOf = new Map((opts.results ?? []).map((r) => [r.playerId, r]));
  const seats = players.map((p) => ({
    player: p,
    stake: stakeOf.get(p.playerId) ?? 0,
    online: isOnline(p.lastSeenAt, opts.serverTime, opts.onlineWindowSeconds),
    isHost: p.playerId === opts.hostId,
    isMe: p.playerId === opts.meId,
    result: resultOf.get(p.playerId) ?? null,
  }));
  // Người xem đứng đầu (đáy vòng), những người khác theo thứ tự join.
  const me = seats.findIndex((s) => s.isMe);
  return me > 0 ? [...seats.slice(me), ...seats.slice(0, me)] : seats;
}

/** Dải ngang cho mobile. */
export function PlayerStrip({ seats, resultKey }: { seats: SeatInfo[]; resultKey: string | null }) {
  return (
    <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none]" role="group" aria-label="Người chơi" tabIndex={0}>
      {seats.map((s) => (
        <Seat key={s.player.playerId} s={s} compact resultKey={resultKey} />
      ))}
    </div>
  );
}

/** Vòng elip quanh bàn cho desktop: con trỏ vị trí theo góc, người xem ở 90° (đáy). */
export function PlayerRing({ seats, resultKey }: { seats: SeatInfo[]; resultKey: string | null }) {
  const n = seats.length;
  return (
    <div className="pointer-events-none absolute inset-0" role="group" aria-label="Người chơi">
      {seats.map((s, i) => {
        const angle = Math.PI / 2 + (2 * Math.PI * i) / Math.max(n, 1);
        const x = 50 + 46 * Math.cos(angle);
        const y = 50 + 44 * Math.sin(angle);
        return (
          <div
            key={s.player.playerId}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <Seat s={s} compact={false} resultKey={resultKey} />
          </div>
        );
      })}
    </div>
  );
}
