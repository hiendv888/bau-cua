// Implements: FR-UI-012 — mã lỗi API → câu tiếng Việt thân thiện cho người chơi.
import type { ErrorCode } from "@/lib/http/errors";

export const FRIENDLY: Record<ErrorCode | "NETWORK", string> = {
  VALIDATION_ERROR: "Dữ liệu chưa đúng, thử lại nhé.",
  UNAUTHENTICATED: "Phiên đăng nhập hết hạn, đăng nhập lại nhé.",
  INVALID_CREDENTIALS: "Sai mật khẩu chung của team.",
  PLAYER_REQUIRED: "Phiên đăng nhập hết hạn, đăng nhập lại nhé.",
  NOT_HOST: "Chỉ chủ xới 👑 mới bấm được nút này.",
  NOT_JOINED: "Bạn chưa vào xới — bấm “Vào xới” trước.",
  CSRF_REJECTED: "Yêu cầu bị chặn. Tải lại trang thử xem.",
  SESSION_NOT_FOUND: "Không tìm thấy xới.",
  ROUND_NOT_FOUND: "Không tìm thấy lượt.",
  PLAYER_NOT_FOUND: "Không tìm thấy người chơi.",
  SESSION_EXISTS_TODAY: "Hôm nay đã có xới rồi — hẹn ngày mai mở xới mới.",
  UNFINISHED_SESSION: "Còn xới cũ chưa kết thúc, chủ xới kết thúc trước đã.",
  SESSION_FINISHED: "Xới đã kết thúc.",
  SESSION_NOT_ACTIVE: "Xới chưa bắt đầu.",
  ROUND_IN_PROGRESS: "Lượt này chưa xong — lắc xong mới đổi chủ xới hoặc mở lượt mới được.",
  ROUND_NOT_OPEN: "Đã khoá cược rồi, đợi lượt sau nhé.",
  ROUND_TOO_EARLY: "Từ từ đã — cho mọi người đặt cược / xem kết quả thêm vài giây.",
  INSUFFICIENT_BALANCE: "Hết xu rồi, cược nhỏ lại nhé.",
  ROUND_LIMIT_EXCEEDED: "Lượt này cược đủ mức tối đa rồi.",
  HOST_CANNOT_BET: "Bạn đang làm cái — nhà cái không đặt cược.",
  HOST_CANNOT_COVER: "Chủ xới không đủ xu trả nếu ra xấu nhất — cược ô khác hoặc nhỏ lại nhé.",
  INVALID_CHIP: "Chỉ cược 1, 2, 5 hoặc 10 xu.",
  INVALID_ANIMAL: "Con vật không hợp lệ.",
  INVALID_NICKNAME: "Tên 2–20 ký tự, chỉ chữ, số, khoảng trắng hoặc . - _ '",
  INVALID_AVATAR: "Chọn một avatar trong danh sách.",
  TARGET_NOT_JOINED: "Người này chưa vào xới.",
  INVALID_TARGET: "Không chọn chính mình được.",
  TARGET_HAS_COINS: "Người này vẫn còn xu hoặc còn cược chờ — chỉ mời ra người đã cháy túi.",
  KICKED: "Bạn đã được mời ra khỏi xới (hết xu) — ngồi xem cổ vũ nhé 📣",
  IDEMPOTENCY_MISMATCH: "Có lỗi đồng bộ cược, tải lại trang nhé.",
  RATE_LIMITED: "Thử nhiều quá, đợi vài phút nhé.",
  INTERNAL_ERROR: "Có lỗi xảy ra, thử lại nhé.",
  SERVICE_UNAVAILABLE: "Máy chủ đang bận, thử lại sau ít phút.",
  NETWORK: "Mất mạng rồi, đang thử kết nối lại…",
};

export function friendlyMessage(code: string): string {
  return (FRIENDLY as Record<string, string>)[code] ?? FRIENDLY.INTERNAL_ERROR;
}
