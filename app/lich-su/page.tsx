"use client";
// Implements: FR-UI-010, FR-STAT-005 — danh sách các xới đã chơi, mới nhất trước.
import Link from "next/link";
import { useEffect, useState } from "react";
import { SESSION_STATUS_LABEL, formatVnDate, signed } from "@/components/game/format";
import { friendlyMessage } from "@/components/game/messages";
import { api, ApiError } from "@/components/lib/api";
import { Disclaimer } from "@/components/ui/disclaimer";
import type { SessionListItem } from "@/modules/stats/service";

export default function HistoryPage() {
  const [sessions, setSessions] = useState<SessionListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ sessions: SessionListItem[] }>("GET", "/api/sessions").then(
      (r) => setSessions(r.sessions),
      (e) => setError(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR")),
    );
  }, []);
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link href="/" className="text-sm underline">
        ← Về sảnh
      </Link>
      <h1 className="mt-3 font-display text-4xl text-gold">📜 Lịch sử các ngày</h1>
      {error && <p className="mt-4">{error}</p>}
      {!sessions ? (
        !error && <p className="mt-6 text-cream/70">Đang tải…</p>
      ) : sessions.length === 0 ? (
        <p className="mt-6 text-cream/70">Chưa có xới nào.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/tong-ket/${s.id}`} className="gold-frame flex items-center gap-4 rounded-2xl bg-black/30 px-4 py-3 hover:bg-black/45">
                <span className="text-center">
                  <span className="block font-display text-2xl text-gold">{formatVnDate(s.gameDate).slice(0, 5)}</span>
                  <span className="text-xs text-cream/60">{s.gameDate.slice(0, 4)}</span>
                </span>
                <span className="flex-1">
                  <span className="text-sm text-cream/80">
                    {SESSION_STATUS_LABEL[s.status]} · {s.players} người · {s.roundsPlayed} lượt
                  </span>
                  {s.leader && (
                    <span className="block font-semibold">
                      👑 {s.leader.avatar} {s.leader.nickname}{" "}
                      <span className={s.leader.net >= 0 ? "text-win" : "text-lose"}>{signed(s.leader.net)}</span>
                    </span>
                  )}
                </span>
                <span aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Disclaimer className="mt-8" />
    </main>
  );
}
