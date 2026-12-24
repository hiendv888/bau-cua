"use client";
// Implements: FR-UI-003, FR-SESS-001, FR-SESS-002, FR-SESS-003, FR-SESS-004, FR-RT-004 — lobby: xới hôm nay, người online.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SESSION_STATUS_LABEL, formatVnDate } from "@/components/game/format";
import { friendlyMessage } from "@/components/game/messages";
import { isOnline } from "@/components/game/snapshot-store";
import { useTableSnapshot } from "@/components/game/use-table-snapshot";
import { api, ApiError } from "@/components/lib/api";
import { Button } from "@/components/ui/button";
import { Disclaimer } from "@/components/ui/disclaimer";
import { Modal } from "@/components/ui/modal";
import { AVATARS } from "@/modules/player/avatars";
import { useToast } from "@/components/ui/toast";
import type { TableSnapshot } from "@/modules/realtime/snapshot";

export default function LobbyPage() {
  const router = useRouter();
  const toast = useToast();
  const { snapshot, me, online: onlineAll, loaded, authError, run, refresh, setMe } = useTableSnapshot();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (authError === "UNAUTHENTICATED") router.replace("/dang-nhap");
    else if (authError === "PLAYER_REQUIRED") router.replace("/dang-nhap");
  }, [authError, router]);

  async function act(fn: () => Promise<{ snapshot: TableSnapshot | null }>, goTable = false) {
    setBusy(true);
    try {
      await run(fn);
      if (goTable) router.push("/xoi");
    } catch (e) {
      toast(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api("POST", "/api/auth/logout").catch(() => {});
    router.replace("/dang-nhap");
  }

  async function changeAvatar(avatar: string) {
    try {
      const r = await api<{ player: { avatar: string } }>("PATCH", "/api/players/me", { avatar });
      setMe((m) => (m ? { ...m, avatar: r.player.avatar } : m));
      setPicking(false);
      void refresh();
    } catch (e) {
      toast(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR"), "error");
    }
  }

  const s = snapshot;
  const isHost = Boolean(s && me && s.session.hostPlayerId === me.playerId);
  const joined = Boolean(s && me && s.players.some((p) => p.playerId === me.playerId));
  const host = s?.players.find((p) => p.playerId === s.session.hostPlayerId);
  const online = s ? s.players.filter((p) => isOnline(p.lastSeenAt, s.serverTime, s.config.onlineWindowSeconds)) : [];

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl text-gold sm:text-5xl">Bầu Cua Team</h1>
        {me && (
          <button type="button" onClick={() => setPicking(true)} className="flex items-center gap-2 rounded-full bg-black/30 px-3 py-2 text-sm" title="Đổi avatar">
            <span className="text-xl" aria-hidden>
              {me.avatar}
            </span>
            <span className="max-w-28 truncate font-semibold">{me.nickname}</span>
          </button>
        )}
      </header>

      <section className="gold-frame felt mt-6 rounded-3xl p-6" aria-busy={!loaded}>
        {!loaded ? (
          <p className="animate-pulse text-cream/70">Đang mở chiếu…</p>
        ) : !s ? (
          <div className="text-center">
            <p className="text-5xl" aria-hidden>
              🎲
            </p>
            <h2 className="mt-2 text-2xl font-bold">Hôm nay chưa có xới</h2>
            <p className="mt-1 text-cream/80">Ai mở xới sẽ làm chủ xới 👑 và điều khiển các lượt chơi.</p>
            <Button className="mt-5 text-lg" disabled={busy} onClick={() => act(() => api("POST", "/api/sessions"), true)}>
              Mở xới hôm nay
            </Button>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-bold">Xới ngày {formatVnDate(s.session.gameDate)}</h2>
              <span
                className={`rounded-full px-3 py-1 text-sm font-bold ${
                  s.session.status === "ACTIVE" ? "bg-emerald-500 text-black" : s.session.status === "WAITING" ? "bg-gold text-ink" : "bg-zinc-600"
                }`}
              >
                {SESSION_STATUS_LABEL[s.session.status]}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-black/25 p-3">
                <dt className="text-xs text-cream/70">Người chơi</dt>
                <dd className="text-2xl font-extrabold">{s.players.length}</dd>
              </div>
              <div className="rounded-2xl bg-black/25 p-3">
                <dt className="text-xs text-cream/70">Lượt đã lắc</dt>
                <dd className="text-2xl font-extrabold">{s.session.roundsPlayed}</dd>
              </div>
              <div className="rounded-2xl bg-black/25 p-3">
                <dt className="text-xs text-cream/70">Chủ xới</dt>
                <dd className="truncate text-lg font-bold">
                  👑 {host?.nickname ?? "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-3">
              {s.session.status === "FINISHED" ? (
                <Link href={`/tong-ket/${s.session.id}`} className="inline-flex min-h-11 items-center rounded-full bg-gold px-5 font-bold text-ink">
                  🏆 Xem tổng kết
                </Link>
              ) : !joined && me?.kicked ? (
                <Link href="/xoi" className="inline-flex min-h-11 items-center rounded-full border border-gold/50 px-5">
                  🚪 Bạn đã hết xu — vào xem cổ vũ
                </Link>
              ) : !joined ? (
                <Button disabled={busy} onClick={() => act(() => api("POST", `/api/sessions/${s.session.id}/join`), true)}>
                  Vào xới (nhận {s.config.startingBalance} xu)
                </Button>
              ) : (
                <Link href="/xoi" className="inline-flex min-h-11 items-center rounded-full bg-gold px-6 text-lg font-bold text-ink shadow-[0_4px_0_#7a4a06]">
                  Vào bàn chơi →
                </Link>
              )}
              {isHost && s.session.status === "WAITING" && (
                <Button variant="cream" disabled={busy} onClick={() => act(() => api("POST", `/api/sessions/${s.session.id}/start`))}>
                  Bắt đầu xới
                </Button>
              )}
              {s.session.status !== "FINISHED" && (
                <Link href={`/tong-ket/${s.session.id}`} className="inline-flex min-h-11 items-center rounded-full border border-gold/50 px-5 text-sm">
                  Bảng xếp hạng
                </Link>
              )}
            </div>
            {s.session.status === "FINISHED" && (
              <p className="mt-4 text-sm text-cream/80">Xới hôm nay đã chốt sổ. Ngày mai mở xới mới, mọi người lại có {s.config.startingBalance} xu.</p>
            )}
          </div>
        )}
      </section>

      {onlineAll.length > 0 && (
        <section className="mt-6">
          <h2 className="font-bold text-gold-soft">Đang online ({onlineAll.length})</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {onlineAll.map((p) => (
              <li key={p.nickname} className="flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-sm">
                <span aria-hidden>{p.avatar}</span>
                <span>{p.nickname}</span>
                <span className="size-2 rounded-full bg-jade" role="img" aria-label="online" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {s && s.players.length > 0 && (
        <section className="mt-6">
          <h2 className="font-bold text-gold-soft">
            Trong xới ({s.players.length}) · online {online.length}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {s.players.map((p) => {
              const on = isOnline(p.lastSeenAt, s.serverTime, s.config.onlineWindowSeconds);
              return (
                <li key={p.playerId} className={`flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-sm ${on ? "" : "opacity-50"}`}>
                  <span aria-hidden>{p.avatar}</span>
                  <span>{p.nickname}</span>
                  <span className={`size-2 rounded-full ${on ? "bg-jade" : "bg-zinc-500"}`} role="img" aria-label={on ? "online" : "offline"} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <nav className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link href="/lich-su" className="underline">
          📜 Lịch sử các ngày
        </Link>
        <button type="button" onClick={() => setPicking(true)} className="underline">
          Đổi avatar
        </button>
        <button type="button" onClick={logout} className="underline">
          Đăng xuất
        </button>
      </nav>
      <Disclaimer className="mt-8" />

      <Modal open={picking} onClose={() => setPicking(false)} title="Chọn avatar">
        <div className="grid grid-cols-6 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              aria-label={`Chọn avatar ${a}`}
              aria-pressed={me?.avatar === a}
              onClick={() => changeAvatar(a)}
              className={`grid aspect-square place-items-center rounded-xl text-2xl ${me?.avatar === a ? "bg-gold ring-2 ring-gold-soft" : "bg-black/25 hover:bg-black/40"}`}
            >
              {a}
            </button>
          ))}
        </div>
      </Modal>
    </main>
  );
}
