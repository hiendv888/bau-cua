// Implements: FR-UI-008, FR-UI-011 — root layout: font tự host qua next/font (subset vietnamese), viewport mobile.
import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Lobster } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const body = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "800"],
  display: "swap",
  variable: "--font-be-vietnam",
});

const display = Lobster({ subsets: ["latin", "vietnamese"], weight: "400", display: "swap", variable: "--font-lobster" });

export const metadata: Metadata = {
  title: { default: "Bầu Cua Team", template: "%s · Bầu Cua Team" },
  description: "Bầu Cua Tôm Cá cho team — xu ảo, chơi cho vui.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#5e0a0e",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${body.variable} ${display.variable} antialiased`}>
      <body className="min-h-dvh">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
