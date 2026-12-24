// Implements: FR-AUTH-002, FR-AUTH-005 — proxy (Next.js 16) chặn trang khi chưa đăng nhập (cookie phải có người
// chơi — đăng nhập luôn gắn tên người chơi, INPUT 2026-12-24). Chỉ kiểm chữ ký cookie, không truy vấn DB; API route tự kiểm lại (defense in depth, DESIGN §7).
// Đọc env trực tiếp vì lib/config là server-only + Zod.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/modules/auth/session-cookie";

const PUBLIC_PAGES = new Set(["/dang-nhap"]);

export async function proxy(request: NextRequest): Promise<Response> {
  const path = request.nextUrl.pathname;
  const secret = process.env.SESSION_SECRET ?? "";
  const session = secret.length >= 32 ? await verifySession(request.cookies.get(SESSION_COOKIE)?.value, secret) : null;
  const loggedIn = Boolean(session?.pid);

  if (PUBLIC_PAGES.has(path)) return loggedIn ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  return loggedIn ? NextResponse.next() : NextResponse.redirect(new URL("/dang-nhap", request.url));
}

export const config = {
  // Mọi trang, trừ API, tài nguyên Next và file tĩnh.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|.*\\.(?:svg|png|jpg|ico|webp|mp3|wav)$).*)"],
};
