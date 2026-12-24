// Implements: FR-RT-001 — chọn publisher theo cấu hình: có Supabase → broadcast, không → noop (client polling).
import "server-only";
import { getConfig } from "@/lib/config";
import { noopPublisher, supabasePublisher, type SnapshotPublisher } from "./publisher";

let cached: { key: string; publisher: SnapshotPublisher } | null = null;

export function getPublisher(): SnapshotPublisher {
  const rt = getConfig().realtime;
  const key = rt ? rt.supabaseUrl : "";
  if (!cached || cached.key !== key) {
    cached = { key, publisher: rt ? supabasePublisher(rt.supabaseUrl, rt.serviceKey) : noopPublisher };
  }
  return cached.publisher;
}
