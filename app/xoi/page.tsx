"use client";
// Implements: FR-UI-004, FR-UI-005, FR-UI-006, FR-UI-007, FR-UI-008, FR-UI-009, FR-UI-013, FR-BET-001, FR-BET-005 —
// bàn chơi: vòng người chơi, bát xúc xắc, chiếu 6 ô, thanh chip, điều khiển host. Client chỉ gửi lệnh; số dư, xúc xắc,
// trạng thái lượt đến từ snapshot server (R1, R2).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnchorProvider, anchorKey } from "@/components/game/anchors";
import { Board } from "@/components/game/board";
import { ChipBar } from "@/components/game/chip-bar";
import { DiceBowl, type BowlMode } from "@/components/game/dice-bowl";
import { Confetti, FlyingChips, type Flight } from "@/components/game/effects";
import { ROUND_STATUS_LABEL, SESSION_STATUS_LABEL, formatVnDate, signed } from "@/components/game/format";
import { HostPanel, type HostAction } from "@/components/game/host-panel";
import { TauntList, TauntOverlay } from "@/components/game/taunt-feed";
import { friendlyMessage } from "@/components/game/messages";
import { PlayerRing, PlayerStrip, buildSeats } from "@/components/game/player-ring";
import { DiceIcons, SidePanel } from "@/components/game/side-panel";
import { diffStakes, myStakeTotal, secondsUntil } from "@/components/game/snapshot-store";
import { setSoundEnabled, sound, soundEnabled } from "@/components/game/sound";
import { useIsDesktop, usePrefersReducedMotion, useReveal } from "@/components/game/use-reveal";
import { useTableSnapshot, type Connection } from "@/components/game/use-table-snapshot";
import { api, apiWithRetry, ApiError } from "@/components/lib/api";
import { Button } from "@/components/ui/button";
import { Disclaimer } from "@/components/ui/disclaimer";
import { useToast } from "@/components/ui/toast";
import type { Animal } from "@/modules/game/animals";
import type { TableSnapshot } from "@/modules/realtime/snapshot";

type CmdResult = { snapshot: TableSnapshot | null };

const CONNECTION_LABEL: Record<Connection, [string, string]> = {
  realtime: ["bg-jade", "Trực tiếp"],
  polling: ["bg-gold", "Đồng bộ"],
  offline: ["bg-red-500", "Mất kết nối…"],
};

export default function TablePage() {
  return (
    <AnchorProvider>
      <Table />
    </AnchorProvider>
  );
}

function Table() {
  const router = useRouter();
  const toast = useToast();
  const { snapshot, me, loaded, connection, authError, run, refresh, serverNow } = useTableSnapshot();
  const reduced = usePrefersReducedMotion();
  const isDesktop = useIsDesktop();
  const reveal = useReveal(snapshot, reduced);
  const [chip, setChip] = useState(5);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<{ open: boolean; tab: "rank" | "rounds" | "ledger" }>({ open: false, tab: "rank" });
  // Trang chỉ render nút âm thanh sau khi tải snapshot (client) nên đọc localStorage ngay khi khởi tạo không lệch hydrate.
  const [soundOn, setSoundOn] = useState(() => (typeof window === "undefined" ? true : soundEnabled()));
  const [flights, setFlights] = useState<Flight[]>([]);
  const [prevRound, setPrevRound] = useState(snapshot?.round ?? null);

  useEffect(() => {
    if (authError === "UNAUTHENTICATED") router.replace("/dang-nhap");
    else if (authError === "PLAYER_REQUIRED") router.replace("/dang-nhap");
  }, [authError, router]);

  // Chip bay cho cược của người khác (cược của mình bay ngay lúc bấm).
  const round = snapshot?.round ?? null;
  if (round !== prevRound) {
    setPrevRound(round);
    if (!reduced) {
      const events = diffStakes(prevRound, round).filter((e) => e.playerId !== me?.playerId);
      if (events.length) {
        setFlights((fs) => [
          ...fs.slice(-24),
          ...events.map((e) => ({ key: e.key, from: anchorKey.player(e.playerId), to: anchorKey.tile(e.animal), amount: e.amount })),
        ]);
      }
    }
  }
  const doneFlight = useCallback((key: string) => setFlights((fs) => fs.filter((f) => f.key !== key)), []);

  // Âm thanh theo pha trình diễn.
  const { phase, revealed, celebratedRoundId } = reveal;
  useEffect(() => {
    if (phase === "shaking") sound.shake();
  }, [phase]);
  useEffect(() => {
    if (phase === "revealing" && revealed > 0) sound.flip();
  }, [phase, revealed]);
  const myResult = round?.results?.find((r) => r.playerId === me?.playerId) ?? null;
  useEffect(() => {
    if (!celebratedRoundId || !myResult) return;
    const who = myResult.banker ? "Làm cái" : "";
    if (myResult.net > 0) {
      sound.win();
      toast(`${who || "Thắng"} ${signed(myResult.net)} xu! 🎉`, "win");
    } else if (myResult.net < 0) {
      sound.lose();
      toast(myResult.banker ? `Làm cái chung ${-myResult.net} xu 😰` : `Thua ${-myResult.net} xu — gỡ lại lượt sau nhé!`, "lose");
    } else toast("Hoà vốn!", "info");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy một lần mỗi lượt vừa lật xong
  }, [celebratedRoundId]);

  // Hết hạn 2 phút của chủ xới → đồng bộ ngay để server chuyển quyền (không chờ chu kỳ poll).
  const idleLeft = secondsUntil(snapshot?.session.hostDeadlineAt, serverNow);
  const idleExpired = idleLeft === 0 && snapshot?.session.status !== "FINISHED";
  useEffect(() => {
    if (idleExpired) void refresh();
  }, [idleExpired, refresh]);

  if (!loaded || !me) {
    return <main className="grid min-h-dvh place-items-center text-cream/70">Đang mở chiếu…</main>;
  }
  if (!snapshot) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-4 text-center">
        <div>
          <p className="text-2xl font-bold">Chưa có xới nào đang mở.</p>
          <Link href="/" className="mt-4 inline-block underline">
            Về sảnh để mở xới
          </Link>
        </div>
      </main>
    );
  }

  const s: TableSnapshot = snapshot;
  const joined = s.players.some((p) => p.playerId === me.playerId);
  const animating = reveal.phase !== "done" && reveal.roundId === round?.id;
  const players = animating && reveal.frozenPlayers ? reveal.frozenPlayers : s.players;
  const myBalance = players.find((p) => p.playerId === me.playerId)?.balance ?? null;
  const myStake = myStakeTotal(round, me.playerId);
  const iAmBanker = round?.bankerPlayerId === me.playerId;
  const canBet = joined && s.session.status === "ACTIVE" && round?.status === "BETTING" && !busy && !iAmBanker;
  const showResult = round?.status === "SETTLED" && !animating;
  const resultKey = showResult && celebratedRoundId === round?.id ? round.id : null;
  const seats = buildSeats(players, {
    meId: me.playerId,
    hostId: s.session.hostPlayerId,
    serverTime: s.serverTime,
    onlineWindowSeconds: s.config.onlineWindowSeconds,
    stakes: round && round.status !== "CANCELLED" ? round.stakes : [],
    results: resultKey ? round?.results ?? null : null,
  });
  const host = s.players.find((p) => p.playerId === s.session.hostPlayerId);


  let bowlMode: BowlMode = "open";
  if (animating) bowlMode = reveal.phase === "shaking" ? "shaking" : reveal.phase === "suspense" ? "covered" : "open";
  else if (round && (round.status === "BETTING" || round.status === "LOCKED")) bowlMode = "covered";
  const bowlCaption = !round
    ? s.session.status === "WAITING"
      ? "Chờ chủ xới bắt đầu…"
      : "Chờ chủ xới mở lượt đầu tiên…"
    : animating
      ? reveal.phase === "shaking"
        ? "Lắc lắc lắc… 🎲🎲🎲"
        : reveal.phase === "suspense"
          ? "Mở bát nè… hồi hộp chưa? 🥁"
          : "Mở bát!"
      : round.status === "BETTING"
        ? iAmBanker
          ? `Bạn đang làm cái (${host?.balance ?? 0} xu) — chờ mọi người đặt cược`
          : `Đặt cược đi nào! Nhà cái: ${host?.nickname ?? ""}`
        : round.status === "LOCKED"
          ? "Đã khoá cược — chờ chủ xới lắc"
          : round.status === "CANCELLED"
            ? "Lượt đã huỷ, xu đã hoàn"
            : "Kết quả lượt vừa rồi";

  async function command(fn: () => Promise<{ snapshot: TableSnapshot | null }>) {
    setBusy(true);
    try {
      return await run(fn);
    } catch (e) {
      toast(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR"), "error");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function placeBet(animal: Animal) {
    if (!canBet || !round) return;
    sound.chip();
    if (!reduced) {
      setFlights((fs) => [...fs, { key: `me|${crypto.randomUUID()}`, from: anchorKey.chipBar, to: anchorKey.tile(animal), amount: chip }]);
    }
    // Một requestId cho một lần chạm; lỗi mạng/5xx gửi lại cùng key → không trừ xu hai lần (R6).
    const body = { animal, amount: chip, requestId: crypto.randomUUID() };
    try {
      await run(() => apiWithRetry<CmdResult>("POST", `/api/rounds/${round.id}/bets`, body));
    } catch (e) {
      toast(friendlyMessage(e instanceof ApiError ? e.code : "INTERNAL_ERROR"), "error");
    }
  }

  async function onHost(a: HostAction) {
    const id = s.session.id;
    if (a === "start") await command(() => api<CmdResult>("POST", `/api/sessions/${id}/start`));
    else if (a === "newRound") {
      if (await command(() => api<CmdResult>("POST", `/api/sessions/${id}/rounds`))) sound.roundStart();
    } else if (a === "lock" && round) await command(() => api<CmdResult>("POST", `/api/rounds/${round.id}/lock`));
    else if (a === "roll" && round) await command(() => api<CmdResult>("POST", `/api/rounds/${round.id}/roll`));
    else if (a === "end") {
      if (await command(() => api<CmdResult>("POST", `/api/sessions/${id}/end`))) router.push(`/tong-ket/${id}`);
    } else if (typeof a === "object" && "kick" in a) {
      const target = s.players.find((p) => p.playerId === a.kick);
      if (await command(() => api<CmdResult>("POST", `/api/sessions/${id}/kick`, { playerId: a.kick }))) toast(`🚪 Đã mời ${target?.nickname ?? ""} ra ghế khán giả`, "info");
    } else if (typeof a === "object") await command(() => api<CmdResult>("POST", `/api/sessions/${id}/transfer-host`, { toPlayerId: a.transferTo }));
  }

  const [dot, connLabel] = CONNECTION_LABEL[connection];
  const header = (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <Link href="/" className="grid size-10 place-items-center rounded-full bg-black/30 text-lg" aria-label="Về sảnh">
          ←
        </Link>
        <div>
          <h1 className="font-display text-2xl leading-none text-gold sm:text-3xl">Xới {formatVnDate(s.session.gameDate)}</h1>
          <p className="mt-0.5 text-xs text-cream/75">
            {SESSION_STATUS_LABEL[s.session.status]}
            {round && ` · Lượt #${round.number} — ${ROUND_STATUS_LABEL[round.status]}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-xs" title="Trạng thái kết nối">
          <span className={`size-2 rounded-full ${dot}`} />
          {connLabel}
        </span>
        <button
          type="button"
          onClick={() => {
            setSoundEnabled(!soundOn);
            setSoundOn(!soundOn);
          }}
          className="grid size-10 place-items-center rounded-full bg-black/30"
          aria-label={soundOn ? "Tắt âm thanh" : "Bật âm thanh"}
          aria-pressed={soundOn}
        >
          {soundOn ? "🔊" : "🔇"}
        </button>
        <button type="button" onClick={() => setPanel({ open: true, tab: "rank" })} className="grid size-10 place-items-center rounded-full bg-black/30" aria-label="Xếp hạng">
          🏆
        </button>
        <button type="button" onClick={() => setPanel({ open: true, tab: "rounds" })} className="grid size-10 place-items-center rounded-full bg-black/30" aria-label="Lịch sử lượt">
          📜
        </button>
      </div>
    </header>
  );

  const recent = s.recentRounds.length > 0 && (
    <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Kết quả gần nhất" tabIndex={0}>
      <span className="shrink-0 text-xs text-cream/70">Gần nhất:</span>
      {s.recentRounds.map((r, i) => (
        <span key={r.number} className={`shrink-0 rounded-lg px-1 py-0.5 ${i === 0 ? "bg-gold/25" : "bg-black/25"}`} title={`Lượt #${r.number}`}>
          <DiceIcons dice={r.dice} size="size-5" />
        </span>
      ))}
    </div>
  );

  const board = (
    <Board round={round} meId={me.playerId} showResult={showResult} disabled={!canBet} chip={chip} onBet={placeBet} />
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-72 pt-4 lg:pb-60">
      {header}

      {s.session.status === "FINISHED" && (
        <div className="mt-4 rounded-2xl bg-gold px-4 py-3 text-ink">
          Xới đã kết thúc. <Link href={`/tong-ket/${s.session.id}`} className="font-bold underline">Xem tổng kết 🏆</Link>
        </div>
      )}
      {!joined && me.kicked && s.session.status !== "FINISHED" && (
        <div className="mt-4 rounded-2xl bg-black/35 px-4 py-3">🚪 Bạn đã cháy túi và được mời ra ghế khán giả — vẫn xem và cổ vũ được nhé 📣</div>
      )}
      {!joined && !me.kicked && s.session.status !== "FINISHED" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black/35 px-4 py-3">
          <span>Bạn đang xem. Vào xới để nhận {s.config.startingBalance} xu và đặt cược.</span>
          <Button disabled={busy} onClick={() => command(() => api<CmdResult>("POST", `/api/sessions/${s.session.id}/join`))}>
            Vào xới
          </Button>
        </div>
      )}

      {/* Một bàn duy nhất: mobile xếp dọc (dải người chơi + bàn), desktop thành bàn tròn với người chơi xếp vòng. */}
      <div className="relative mx-auto mt-2 w-full lg:mt-4 lg:aspect-[16/10.5] lg:w-[min(100%,calc((100dvh-360px)*1.52))]">
        <div className="gold-frame felt absolute inset-[11%_12%] hidden rounded-[50%/42%] lg:block" />
        {isDesktop ? <PlayerRing seats={seats} resultKey={resultKey} /> : <PlayerStrip seats={seats} resultKey={resultKey} />}
        <section className="gold-frame felt mt-2 rounded-[2rem] px-3 pb-4 pt-3 lg:absolute lg:inset-[15%_25%_17%] lg:mt-0 lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-3 lg:rounded-none lg:border-0 lg:bg-none lg:p-0 lg:shadow-none">
          <DiceBowl dice={round?.dice ?? null} mode={bowlMode} revealed={animating ? reveal.revealed : 3} size={isDesktop ? 50 : 44} caption={bowlCaption} />
          <div className="mt-3 w-full lg:mt-0 lg:max-w-[480px]">{board}</div>
        </section>
      </div>
      {showResult && round?.taunts && <TauntList roundNumber={round.number} taunts={round.taunts} players={s.players} />}
      <div className="mt-3">{recent}</div>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-felt-dark via-felt-dark/95 to-transparent px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          {joined && <HostPanel snapshot={s} meId={me.playerId} busy={busy || animating} serverNow={serverNow} onAction={onHost} />}
          {joined && (
            <ChipBar
              balance={myBalance}
              chips={s.config.chips}
              chip={chip}
              onChip={setChip}
              myStake={myStake}
              maxBet={s.config.maxBetPerRound}
              canCancel={canBet && myStake > 0}
              onCancel={() => round && command(() => api<CmdResult>("DELETE", `/api/rounds/${round.id}/bets`))}
              disabled={s.session.status === "FINISHED"}
            />
          )}
          <Disclaimer />
        </div>
      </div>

      <FlyingChips flights={flights} onDone={doneFlight} />
      {resultKey && round?.taunts && round.taunts.length > 0 && (
        <TauntOverlay key={resultKey} roundNumber={round.number} taunts={round.taunts} players={s.players} />
      )}
      {resultKey && myResult && myResult.net > 0 && !reduced && <Confetti seed={resultKey} />}

      <SidePanel
        open={panel.open}
        tab={panel.tab}
        onTab={(tab) => setPanel({ open: true, tab })}
        onClose={() => setPanel((p) => ({ ...p, open: false }))}
        sessionId={s.session.id}
        players={players}
        ranking={s.ranking}
        hostId={s.session.hostPlayerId}
        meId={me.playerId}
        version={animating ? -1 : s.version}
      />
    </main>
  );
}
