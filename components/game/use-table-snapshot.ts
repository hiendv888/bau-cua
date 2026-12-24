"use client";
// Implements: FR-RT-002, FR-RT-003, FR-RT-005 — giữ snapshot mới nhất từ 3 nguồn: response lệnh, broadcast Supabase
// Realtime, polling (DESIGN §6). Realtime chỉ đọc; mọi lệnh ghi đi qua API (R11).
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/components/lib/api";
import type { TableSnapshot } from "@/modules/realtime/snapshot";
import {
  REALTIME_STALE_MS,
  pickSnapshot,
  pollDelay,
  realtimeMissed,
  type CurrentResponse,
  type Me,
} from "./snapshot-store";

export type Connection = "realtime" | "polling" | "offline";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function useTableSnapshot() {
  const [snapshot, setSnapshot] = useState<TableSnapshot | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [failures, setFailures] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);

  const snapRef = useRef<TableSnapshot | null>(null);
  const subscribedRef = useRef(false);
  const staleUntil = useRef(0);
  const failuresRef = useRef(0);

  const apply = useCallback((incoming: TableSnapshot | null, authoritative: boolean) => {
    const next = pickSnapshot(snapRef.current, incoming, authoritative);
    if (next !== snapRef.current) {
      snapRef.current = next;
      setSnapshot(next);
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<CurrentResponse>("GET", "/api/sessions/current");
      if (realtimeMissed(snapRef.current?.version ?? null, r.snapshot, subscribedRef.current)) {
        staleUntil.current = Date.now() + REALTIME_STALE_MS;
      }
      apply(r.snapshot, true);
      setMe(r.me);
      failuresRef.current = 0;
      setFailures(0);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setAuthError(e.code);
      failuresRef.current += 1;
      setFailures(failuresRef.current);
    } finally {
      setLoaded(true);
    }
  }, [apply]);

  // Polling: chu kỳ tự điều chỉnh, dừng khi tab ẩn, lấy ngay khi tab hiện lại.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const loop = async () => {
      if (stopped) return;
      if (document.visibilityState === "visible") await refresh();
      if (stopped) return;
      timer = setTimeout(
        loop,
        pollDelay({ subscribed: subscribedRef.current, staleUntil: staleUntil.current, now: Date.now(), failures: failuresRef.current }),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void loop();
      }
    };
    void loop();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [refresh]);

  // Realtime: chỉ khi có cấu hình Supabase và đã biết xới.
  const sessionId = snapshot?.session.id;
  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY || !sessionId) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const channel = client
        .channel(`bau-cua:${sessionId}`, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "snapshot" }, (msg) => apply(msg.payload as TableSnapshot, false))
        .subscribe((status) => {
          const ok = status === "SUBSCRIBED";
          subscribedRef.current = ok;
          setSubscribed(ok);
        });
      cleanup = () => {
        subscribedRef.current = false;
        void client.removeChannel(channel);
      };
    });
    return () => {
      cancelled = true;
      cleanup?.();
      setSubscribed(false);
    };
  }, [sessionId, apply]);

  /** Chạy một lệnh ghi; response mang snapshot mới được áp ngay cho người thao tác. */
  const run = useCallback(
    async <T extends { snapshot: TableSnapshot | null }>(fn: () => Promise<T>): Promise<T> => {
      const r = await fn();
      // Response lệnh là sự thật của xới vừa thao tác (gồm xới mới tạo) → được thay cả khi khác xới đang giữ.
      apply(r.snapshot, r.snapshot !== null);
      return r;
    },
    [apply],
  );

  const connection: Connection = failures > 1 ? "offline" : subscribed ? "realtime" : "polling";
  return { snapshot, me, loaded, connection, authError, refresh, run, setMe };
}
