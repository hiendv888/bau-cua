"use client";
// Implements: FR-UI-012 — error boundary: lỗi hiển thị không làm trắng trang; người chơi tải lại là có snapshot mới.
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-4 text-center">
      <div>
        <p className="text-5xl" aria-hidden>
          🎲
        </p>
        <h1 className="mt-2 text-2xl font-bold">Bàn chơi bị lỗi hiển thị</h1>
        <p className="mt-2 text-cream/80">Số xu của bạn vẫn an toàn trên máy chủ. Tải lại để chơi tiếp.</p>
        <Button className="mt-5" onClick={() => (reset(), window.location.reload())}>
          Tải lại
        </Button>
      </div>
    </main>
  );
}
