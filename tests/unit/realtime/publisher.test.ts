// Implements: FR-RT-001, R11 — publisher Supabase: đúng endpoint/header/body; lỗi mạng không ném.
import { describe, expect, it, vi } from "vitest";
import { noopPublisher, supabasePublisher, topicFor } from "@/modules/realtime/publisher";
import type { TableSnapshot } from "@/modules/realtime/snapshot";

const snap = { version: 7, session: { id: "s-1" } } as unknown as TableSnapshot;

describe("publisher", () => {
  it("POST /realtime/v1/api/broadcast với topic theo xới", async () => {
    process.env.LOG_SILENT = "1";
    const fetchMock = vi.fn(async () => new Response("{}", { status: 202 }));
    const signer = (s: TableSnapshot) => ({ data: JSON.stringify(s), sig: "SIG" });
    await supabasePublisher("https://x.supabase.co/", "svc-key", signer, fetchMock as unknown as typeof fetch).publish(snap);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/realtime/v1/api/broadcast");
    expect((init.headers as Record<string, string>).apikey).toBe("svc-key");
    const body = JSON.parse(init.body as string);
    expect(body.messages[0]).toMatchObject({ topic: topicFor("s-1"), event: "snapshot", payload: { sig: "SIG" } });
    expect(JSON.parse(body.messages[0].payload.data)).toMatchObject({ version: 7 });
  });
  it("fetch lỗi hoặc 500 → không ném", async () => {
    process.env.LOG_SILENT = "1";
    const boom = vi.fn(async () => {
      throw new Error("network");
    });
    const signer = () => ({ data: "{}", sig: "x" });
    await expect(supabasePublisher("https://x", "k", signer, boom as unknown as typeof fetch).publish(snap)).resolves.toBeUndefined();
    const e500 = vi.fn(async () => new Response("", { status: 500 }));
    await expect(supabasePublisher("https://x", "k", signer, e500 as unknown as typeof fetch).publish(snap)).resolves.toBeUndefined();
  });
  it("noop publisher tắt", async () => {
    expect(noopPublisher.enabled).toBe(false);
    await noopPublisher.publish(snap);
  });
});
