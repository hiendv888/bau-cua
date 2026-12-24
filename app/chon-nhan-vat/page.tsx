"use client";
// Implements: FR-UI-002, FR-PLAY-001, FR-PLAY-002, FR-PLAY-005 — chọn nhân vật có sẵn hoặc tạo mới.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { friendlyMessage } from "@/components/game/messages";
import { api, ApiError } from "@/components/lib/api";
import { Button } from "@/components/ui/button";
import { Disclaimer } from "@/components/ui/disclaimer";
import { Modal } from "@/components/ui/modal";
import { AVATARS } from "@/modules/player/avatars";

type ListedPlayer = { id: string; nickname: string; avatar: string; hasPin: boolean; lastSeenAt: string | null };

export default function ChoosePlayerPage() {
  const router = useRouter();
  const [players, setPlayers] = useState<ListedPlayer[] | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [claiming, setClaiming] = useState<ListedPlayer | null>(null);
  const [claimPin, setClaimPin] = useState("");

  useEffect(() => {
    api<{ players: ListedPlayer[]; suggestions: string[] }>("GET", "/api/players")
      .then((r) => {
        setPlayers(r.players);
        setSuggestions(r.suggestions);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) router.replace("/dang-nhap");
        else setError(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR"));
      });
  }, [router]);

  async function choose(body: { nickname: string; avatar: string; pin?: string; mode: "create" | "claim" }) {
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/api/players", body);
      router.replace("/");
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "INTERNAL_ERROR";
      setError(friendlyMessage(code));
      setBusy(false);
      return code;
    }
    return null;
  }

  async function logout() {
    await api("POST", "/api/auth/logout").catch(() => {});
    router.replace("/dang-nhap");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl text-gold">Bạn là ai?</h1>
        <button type="button" onClick={logout} className="text-sm text-cream/70 underline">
          Đăng xuất
        </button>
      </div>
      <p className="mt-1 text-cream/80">Chọn nhân vật của mình, hoặc tạo nhân vật mới. Nhân vật giữ thành tích qua các ngày.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-900/60 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {players && players.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-gold-soft">Nhân vật có sẵn</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {players.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (p.hasPin ? setClaiming(p) : choose({ nickname: p.nickname, avatar: p.avatar, mode: "claim" }))}
                  className="gold-frame flex w-full flex-col items-center gap-1 rounded-2xl bg-cream px-2 py-3 text-ink transition hover:-translate-y-0.5"
                >
                  <span className="text-4xl" aria-hidden>
                    {p.avatar}
                  </span>
                  <span className="w-full truncate text-center font-bold">{p.nickname}</span>
                  {p.hasPin && <span className="text-xs text-ink-soft">🔒 có PIN</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="gold-frame felt mt-8 rounded-3xl p-5">
        <h2 className="text-lg font-bold text-gold-soft">Tạo nhân vật mới</h2>
        <form
          className="mt-3 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void choose({ nickname, avatar, mode: "create", ...(pin ? { pin } : {}) });
          }}
        >
          <div>
            <label htmlFor="nickname" className="text-sm font-semibold">
              Nickname
            </label>
            <input
              id="nickname"
              value={nickname}
              maxLength={20}
              onChange={(e) => setNickname(e.target.value)}
              className="mt-1 w-full rounded-full border border-gold/40 bg-black/30 px-4 py-3"
              placeholder="Ví dụ: Bố Già"
              required
            />
            {suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setNickname(s)}
                    className="rounded-full border border-gold/40 px-3 py-1 text-sm hover:bg-white/10"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Avatar</legend>
            <div className="mt-2 grid grid-cols-8 gap-2 sm:grid-cols-12">
              {AVATARS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-label={`Chọn avatar ${a}`}
                  aria-pressed={avatar === a}
                  onClick={() => setAvatar(a)}
                  className={`grid aspect-square place-items-center rounded-xl text-2xl transition ${
                    avatar === a ? "scale-110 bg-gold ring-2 ring-gold-soft" : "bg-black/25 hover:bg-black/40"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="pin" className="text-sm font-semibold">
              Mã PIN 4 số (tuỳ chọn — để người khác không nhận nhầm nhân vật)
            </label>
            <input
              id="pin"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="mt-1 w-32 rounded-full border border-gold/40 bg-black/30 px-4 py-3 tracking-[0.4em]"
            />
          </div>
          <Button type="submit" disabled={busy || nickname.trim().length < 2} className="w-full sm:w-auto">
            {avatar} Vào chơi với tên này
          </Button>
        </form>
      </section>
      <Disclaimer className="mt-6" />

      <Modal open={claiming !== null} onClose={() => setClaiming(null)} title="Nhập mã PIN">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!claiming) return;
            const code = await choose({ nickname: claiming.nickname, avatar: claiming.avatar, pin: claimPin, mode: "claim" });
            if (code) setClaimPin("");
          }}
          className="space-y-4"
        >
          <p>
            {claiming?.avatar} <b>{claiming?.nickname}</b> có mã PIN.
          </p>
          <input
            autoFocus
            inputMode="numeric"
            maxLength={4}
            aria-label="Mã PIN"
            value={claimPin}
            onChange={(e) => setClaimPin(e.target.value.replace(/\D/g, ""))}
            className="w-40 rounded-full border border-gold/40 bg-black/30 px-4 py-3 text-center text-xl tracking-[0.5em]"
          />
          {error && <p className="text-sm text-lose">{error}</p>}
          <Button type="submit" disabled={claimPin.length !== 4 || busy}>
            Vào
          </Button>
        </form>
      </Modal>
    </main>
  );
}
