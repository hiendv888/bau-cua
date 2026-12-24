// Implements: FR-UI-012 — mã lỗi API → câu tiếng Việt thân thiện cho người chơi.
import type { ErrorCode } from "@/lib/http/errors";

export const FRIENDLY: Record<ErrorCode | "NETWORK", string> = {
  VALIDATION_ERROR: "Dữ liệu chưa đúng, thử lại nhé.",
  UNAUTHENTICATED: "Phiên đăng nhập hết hạn, đăng nhập lại nhé.",
  INVALID_CREDENTIALS: "Sai tên đăng nhập hoặc mật khẩu chung.",
  PLAYER_REQUIRED: "Chọn nhân vật trước đã.",
  NOT_HOST: "Chỉ chủ xới 👑 mới bấm được nút này.",
  NOT_JOINED: "Bạn chưa vào xới — bấm “Vào xới” trước.",
  PIN_REQUIRED: "Nhân vật này có mã PIN, nhập PIN để vào.",
  PIN_INVALID: "Sai mã PIN rồi.",
  CSRF_REJECTED: "Yêu cầu bị chặn. Tải lại trang thử xem.",
  SESSION_NOT_FOUND: "Không tìm thấy xới.",
  ROUND_NOT_FOUND: "Không tìm thấy lượt.",
  PLAYER_NOT_FOUND: "Không tìm thấy người chơi.",
  SESSION_EXISTS_TODAY: "Hôm nay đã có xới rồi — hẹn ngày mai mở xới mới.",
  UNFINISHED_SESSION: "Còn xới cũ chưa kết thúc, chủ xới kết thúc trước đã.",
  SESSION_FINISHED: "Xới đã kết thúc.",
  SESSION_NOT_ACTIVE: "Xới chưa bắt đầu.",
  ROUND_IN_PROGRESS: "Lượt này chưa xong.",
  ROUND_NOT_OPEN: "Đã khoá cược rồi, đợi lượt sau nhé.",
  INSUFFICIENT_BALANCE: "Hết xu rồi, cược nhỏ lại nhé.",
  ROUND_LIMIT_EXCEEDED: "Lượt này cược đủ mức tối đa rồi.",
  HOST_ONLINE: "Chủ xới vẫn đang online.",
  ALREADY_HOST: "Bạn đang là chủ xới rồi.",
  NICKNAME_TAKEN: "Nickname này có người dùng rồi — chọn trong “Nhân vật có sẵn” hoặc đặt tên khác.",
  INVALID_CHIP: "Chỉ cược 1, 2, 5 hoặc 10 xu.",
  INVALID_ANIMAL: "Con vật không hợp lệ.",
  INVALID_NICKNAME: "Nickname 2–20 ký tự, chỉ chữ, số, khoảng trắng hoặc . - _ '",
  INVALID_AVATAR: "Chọn một avatar trong danh sách.",
  INVALID_PIN: "PIN gồm đúng 4 chữ số.",
  TARGET_NOT_JOINED: "Người này chưa vào xới.",
  INVALID_TARGET: "Không chuyển cho chính mình được.",
  IDEMPOTENCY_MISMATCH: "Có lỗi đồng bộ cược, tải lại trang nhé.",
  RATE_LIMITED: "Thử nhiều quá, đợi vài phút nhé.",
  INTERNAL_ERROR: "Có lỗi xảy ra, thử lại nhé.",
  SERVICE_UNAVAILABLE: "Máy chủ đang bận, thử lại sau ít phút.",
  NETWORK: "Mất mạng rồi, đang thử kết nối lại…",
};

export function friendlyMessage(code: string): string {
  return (FRIENDLY as Record<string, string>)[code] ?? FRIENDLY.INTERNAL_ERROR;
}
