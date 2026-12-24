"use client";
// Implements: FR-UI-001, FR-AUTH-001 — đăng nhập bằng tài khoản chung của team.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimalArt } from "@/components/art/animals";
import { friendlyMessage } from "@/components/game/messages";
import { api, ApiError } from "@/components/lib/api";
import { Button } from "@/components/ui/button";
import { Disclaimer } from "@/components/ui/disclaimer";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ hasPlayer: boolean }>("POST", "/api/auth/login", { username, password });
      router.replace(r.hasPlayer ? "/" : "/chon-nhan-vat");
    } catch (err) {
      setError(friendlyMessage(err instanceof ApiError ? err.code : "INTERNAL_ERROR"));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex justify-center gap-1">
        {(["bau", "cua", "tom", "ca", "ga", "nai"] as const).map((a, i) => (
          <span key={a} className="animate-bounce-in size-11 rounded-full bg-cream p-1 shadow" style={{ animationDelay: `${i * 80}ms` }}>
            <AnimalArt animal={a} />
          </span>
        ))}
      </div>
      <form onSubmit={submit} className="gold-frame felt rounded-3xl px-6 py-8">
        <h1 className="text-center font-display text-5xl text-gold drop-shadow">Bầu Cua Team</h1>
        <p className="mt-1 text-center text-cream/80">Vào xới là phải có xu!</p>
        <label className="mt-6 block text-sm font-semibold" htmlFor="username">
          Tên đăng nhập chung
        </label>
        <input
          id="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mt-1 w-full rounded-full border border-gold/40 bg-black/30 px-4 py-3 text-cream placeholder:text-cream/40"
          placeholder="team"
          required
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="password">
          Mật khẩu chung
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-full border border-gold/40 bg-black/30 px-4 py-3 text-cream"
          required
        />
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-900/60 px-3 py-2 text-sm">
            {error}
          </p>
        )}
        <Button type="submit" className="mt-6 w-full text-lg" disabled={busy}>
          {busy ? "Đang vào…" : "Vào xới ngay"}
        </Button>
      </form>
      <Disclaimer className="mt-6" />
    </main>
  );
}
