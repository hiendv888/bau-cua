// Implements: FR-AUTH-002, FR-AUTH-005 — proxy (Next.js 16) chặn trang khi chưa đăng nhập chung / chưa chọn nhân
// vật. Chỉ kiểm chữ ký cookie, không truy vấn DB; API route tự kiểm lại (defense in depth, DESIGN §7).
// Đọc env trực tiếp vì lib/config là server-only + Zod.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/modules/auth/session-cookie";

const PUBLIC_PAGES = new Set(["/dang-nhap"]);
const NEEDS_PLAYER = (path: string) => path !== "/chon-nhan-vat";

export async function proxy(request: NextRequest): Promise<Response> {
  const path = request.nextUrl.pathname;
  const secret = process.env.SESSION_SECRET ?? "";
  const session = secret.length >= 32 ? await verifySession(request.cookies.get(SESSION_COOKIE)?.value, secret) : null;

  if (PUBLIC_PAGES.has(path)) {
    if (session) return NextResponse.redirect(new URL(session.pid ? "/" : "/chon-nhan-vat", request.url));
    return NextResponse.next();
  }
  if (!session) return NextResponse.redirect(new URL("/dang-nhap", request.url));
  if (!session.pid && NEEDS_PLAYER(path)) return NextResponse.redirect(new URL("/chon-nhan-vat", request.url));
  return NextResponse.next();
}

export const config = {
  // Mọi trang, trừ API, tài nguyên Next và file tĩnh.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|.*\\.(?:svg|png|jpg|ico|webp|mp3|wav)$).*)"],
};
