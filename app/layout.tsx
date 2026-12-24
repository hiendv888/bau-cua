// Implements: FR-UI-011 — root layout.
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Bầu Cua Team" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
