"use client";
// Implements: FR-UI-010, FR-STAT-002, FR-STAT-003, FR-STAT-004, FR-STAT-006 — tổng kết xới: podium, bảng chỉ số, danh hiệu,
// tổng xu + nhà cái, lịch sử chuyển host.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Confetti } from "@/components/game/effects";
import { formatVnDate, signed } from "@/components/game/format";
import { friendlyMessage } from "@/components/game/messages";
import { api, ApiError } from "@/components/lib/api";
import { Disclaimer } from "@/components/ui/disclaimer";
import type { PlayerStats } from "@/modules/stats/compute";
import type { SessionSummary } from "@/modules/stats/service";

const REASON: Record<string, string> = {
  CREATE: "mở xới",
  TRANSFER: "được chuyển quyền",
  CLAIM: "nhận quyền (chủ cũ vắng)",
  IDLE: "tự nhận quyền (chủ cũ quá 2 phút không thao tác)",
  ZERO_BALANCE: "tự nhận quyền (chủ cũ hết xu)",
};

function Podium({ podium }: { podium: PlayerStats[] }) {
  const order = [podium[1], podium[0], podium[2]];
  const heights = ["h-24", "h-32", "h-16"];
  const medals = ["🥈", "🥇", "🥉"];
  return (
    <div className="flex items-end justify-center gap-3">
      {order.map((p, i) =>
        p ? (
          <div key={p.playerId} className="flex w-24 flex-col items-center sm:w-28">
            <span className="animate-bounce-in text-4xl sm:text-5xl" style={{ animationDelay: `${(2 - i) * 150}ms` }} aria-hidden>
              {p.avatar}
            </span>
            <span className="mt-1 w-full truncate text-center text-sm font-bold">{p.nickname}</span>
            <span className={`text-sm font-extrabold ${p.net >= 0 ? "text-win" : "text-lose"}`}>{signed(p.net)} xu</span>
            <div className={`${heights[i]} gold-frame mt-1 grid w-full place-items-start justify-center rounded-t-xl bg-gradient-to-b from-gold to-gold-deep pt-2 text-3xl`}>
              {medals[i]}
            </div>
          </div>
        ) : (
          <div key={i} className="w-24 sm:w-28" />
        ),
      )}
    </div>
  );
}

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ summary: SessionSummary }>("GET", `/api/sessions/${id}/summary`).then(
      (r) => setSummary(r.summary),
      (e) => setError(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR")),
    );
  }, [id]);

  if (error) return <main className="mx-auto max-w-md px-4 py-16 text-center">{error}</main>;
  if (!summary) return <main className="grid min-h-dvh place-items-center text-cream/70">Đang tổng kết…</main>;

  const byId = new Map(summary.ranking.map((p) => [p.playerId, p]));
  const t = summary.totals;
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      {!summary.provisional && summary.ranking.length > 0 && <Confetti seed={summary.session.id} />}
      <Link href="/" className="text-sm underline">
        ← Về sảnh
      </Link>
      <h1 className="mt-3 font-display text-4xl text-gold sm:text-5xl">🏆 Tổng kết xới</h1>
      <p className="text-cream/80">
        {formatVnDate(summary.session.gameDate)} · {summary.ranking.length} người · {summary.roundsPlayed} lượt
        {summary.provisional && <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink">Tạm tính — xới đang chơi</span>}
      </p>

      <section className="gold-frame felt mt-6 rounded-3xl px-4 pb-0 pt-6">
        <Podium podium={summary.podium} />
      </section>

      {summary.titles.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-gold-soft">Danh hiệu hôm nay</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {summary.titles.map((title) => {
              const p = byId.get(title.playerId);
              return (
                <li key={title.key} className="flex items-center gap-3 rounded-2xl bg-black/30 px-4 py-3">
                  <span className="text-3xl" aria-hidden>
                    {title.emoji}
                  </span>
                  <span>
                    <b className="text-gold">{title.label}</b>
                    <br />
                    <span className="text-sm">
                      {p?.avatar} {p?.nickname} <span className="text-cream/60">— {title.description}</span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-6 overflow-x-auto" role="region" aria-label="Bảng xếp hạng" tabIndex={0}>
        <h2 className="text-lg font-bold text-gold-soft">Bảng xếp hạng</h2>
        <table className="mt-2 w-full min-w-[620px] text-sm">
          <thead className="text-left text-xs text-cream/70">
            <tr>
              <th className="py-2 pl-2">#</th>
              <th>Người chơi</th>
              <th className="text-right">Lãi/lỗ</th>
              <th className="text-right">Số dư</th>
              <th className="text-right">Làm cái</th>
              <th className="text-right">Tổng cược</th>
              <th className="text-right">Lượt</th>
              <th className="text-right">Tỉ lệ thắng</th>
              <th className="pr-2 text-right">Thắng đậm nhất</th>
            </tr>
          </thead>
          <tbody>
            {summary.ranking.map((p) => (
              <tr key={p.playerId} className="border-t border-white/10">
                <td className="py-2 pl-2 font-bold text-gold">{p.rank}</td>
                <td className="whitespace-nowrap">
                  {p.avatar} {p.nickname} {p.playerId === summary.session.hostPlayerId && "👑"}
                </td>
                <td className={`text-right font-extrabold ${p.net > 0 ? "text-win" : p.net < 0 ? "text-lose" : ""}`}>{signed(p.net)}</td>
                <td className="text-right tabular-nums">{p.balance}</td>
                <td className={`text-right tabular-nums ${(p.bankerNet ?? 0) > 0 ? "text-win" : (p.bankerNet ?? 0) < 0 ? "text-lose" : "text-cream/50"}`}>
                  {p.bankerNet ? signed(p.bankerNet) : "—"}
                </td>
                <td className="text-right tabular-nums">{p.totalBet}</td>
                <td className="text-right tabular-nums">{p.rounds}</td>
                <td className="text-right tabular-nums">{p.rounds ? `${Math.round(p.winRate * 100)}%` : "—"}</td>
                <td className="pr-2 text-right tabular-nums">{p.biggestWin ? `+${p.biggestWin}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-black/30 p-3">
          <p className="text-xs text-cream/70">Tổng xu khởi tạo</p>
          <p className="text-xl font-extrabold">{t.totalStarting}</p>
        </div>
        <div className="rounded-2xl bg-black/30 p-3">
          <p className="text-xs text-cream/70">Tổng xu hiện tại</p>
          <p className="text-xl font-extrabold">{t.totalCurrent}</p>
        </div>
      </section>
      <p className="mt-2 text-xs text-cream/60">Chủ xới làm cái bằng xu của mình nên xu chỉ đổi tay — tổng luôn giữ nguyên.</p>

      {summary.hostTransfers.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-gold-soft">Lịch sử chủ xới</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {summary.hostTransfers.map((h, i) => (
              <li key={i}>
                👑 <b>{h.to}</b> {REASON[h.reason] ?? h.reason}
                {h.from && h.reason !== "CREATE" ? ` từ ${h.from}` : ""} ·{" "}
                <span className="text-cream/60">{new Date(h.at).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-8 flex gap-4 text-sm">
        <Link href="/lich-su" className="underline">
          📜 Lịch sử các ngày
        </Link>
      </div>
      <Disclaimer className="mt-8" />
    </main>
  );
}
