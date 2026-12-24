// Implements: FR-RT-001, R11 — phát snapshot qua Supabase Realtime Broadcast (REST) sau khi lệnh đã commit.
// Lỗi phát chỉ log, không ảnh hưởng lệnh: client vẫn có polling (FR-RT-003).
import { log } from "@/lib/log";
import type { SignedSnapshot } from "./signing";
import type { TableSnapshot } from "./snapshot";

export const SNAPSHOT_EVENT = "snapshot";

export function topicFor(sessionId: string): string {
  return `bau-cua:${sessionId}`;
}

export interface SnapshotPublisher {
  readonly enabled: boolean;
  publish(snapshot: TableSnapshot): Promise<void>;
}

export const noopPublisher: SnapshotPublisher = { enabled: false, publish: async () => {} };

/** Payload broadcast = snapshot đã ký (client từ chối bản không có chữ ký hợp lệ — R11). */
export function supabasePublisher(
  supabaseUrl: string,
  serviceKey: string,
  signer: (snapshot: TableSnapshot) => SignedSnapshot,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 3000,
): SnapshotPublisher {
  const endpoint = `${supabaseUrl.replace(/\/+$/, "")}/realtime/v1/api/broadcast`;
  return {
    enabled: true,
    async publish(snapshot) {
      const started = Date.now();
      try {
        const res = await fetchImpl(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
          body: JSON.stringify({
            messages: [{ topic: topicFor(snapshot.session.id), event: SNAPSHOT_EVENT, payload: signer(snapshot), private: false }],
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          log.warn("realtime.publish_failed", { sessionId: snapshot.session.id, status: res.status });
          return;
        }
        log.info("realtime.published", {
          sessionId: snapshot.session.id,
          version: snapshot.version,
          durationMs: Date.now() - started,
        });
      } catch (err) {
        log.warn("realtime.publish_failed", {
          sessionId: snapshot.session.id,
          errorName: err instanceof Error ? err.name : typeof err,
        });
      }
    },
  };
}
