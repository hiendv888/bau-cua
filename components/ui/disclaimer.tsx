// Implements: FR-UI-011, R9 — nhắc xu ảo trên mọi trang sau đăng nhập.
export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-xs text-cream/60 ${className}`}>
      Xu ảo, chơi cho vui — không quy đổi tiền thật.
    </p>
  );
}
