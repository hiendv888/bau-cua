// Implements: FR-UI-012, FR-SEC-002 — mã lỗi API (DESIGN §7). Message không chứa dữ liệu người dùng hay hạ tầng.
export const ERROR_CATALOG = {
  VALIDATION_ERROR: { status: 400, message: "Dữ liệu gửi lên không hợp lệ." },
  UNAUTHENTICATED: { status: 401, message: "Cần đăng nhập." },
  INVALID_CREDENTIALS: { status: 401, message: "Sai tên đăng nhập hoặc mật khẩu." },
  PLAYER_REQUIRED: { status: 403, message: "Cần chọn nhân vật trước." },
  NOT_HOST: { status: 403, message: "Chỉ chủ xới mới làm được việc này." },
  NOT_JOINED: { status: 403, message: "Bạn chưa vào xới này." },
  PIN_REQUIRED: { status: 403, message: "Nhân vật này có mã PIN." },
  PIN_INVALID: { status: 403, message: "Sai mã PIN." },
  CSRF_REJECTED: { status: 403, message: "Yêu cầu bị từ chối." },
  SESSION_NOT_FOUND: { status: 404, message: "Không tìm thấy xới." },
  ROUND_NOT_FOUND: { status: 404, message: "Không tìm thấy lượt." },
  PLAYER_NOT_FOUND: { status: 404, message: "Không tìm thấy người chơi." },
  SESSION_EXISTS_TODAY: { status: 409, message: "Hôm nay đã có xới." },
  UNFINISHED_SESSION: { status: 409, message: "Còn xới chưa kết thúc." },
  SESSION_FINISHED: { status: 409, message: "Xới đã kết thúc." },
  SESSION_NOT_ACTIVE: { status: 409, message: "Xới chưa bắt đầu." },
  ROUND_IN_PROGRESS: { status: 409, message: "Lượt hiện tại chưa xong." },
  ROUND_NOT_OPEN: { status: 409, message: "Lượt không còn nhận cược." },
  INSUFFICIENT_BALANCE: { status: 409, message: "Không đủ xu." },
  ROUND_LIMIT_EXCEEDED: { status: 409, message: "Vượt mức cược tối đa của lượt." },
  HOST_ONLINE: { status: 409, message: "Chủ xới vẫn đang online." },
  ALREADY_HOST: { status: 409, message: "Bạn đang là chủ xới." },
  NICKNAME_TAKEN: { status: 409, message: "Nickname đã có người dùng." },
  INVALID_CHIP: { status: 422, message: "Mức cược chỉ được 1, 2, 5 hoặc 10 xu." },
  INVALID_ANIMAL: { status: 422, message: "Con vật không hợp lệ." },
  INVALID_NICKNAME: { status: 422, message: "Nickname 2–20 ký tự, gồm chữ, số, khoảng trắng hoặc . - _ '" },
  INVALID_AVATAR: { status: 422, message: "Avatar không hợp lệ." },
  INVALID_PIN: { status: 422, message: "PIN gồm đúng 4 chữ số." },
  TARGET_NOT_JOINED: { status: 422, message: "Người nhận chưa vào xới." },
  INVALID_TARGET: { status: 422, message: "Người nhận không hợp lệ." },
  IDEMPOTENCY_MISMATCH: { status: 422, message: "Mã yêu cầu đã dùng cho một cược khác." },
  RATE_LIMITED: { status: 429, message: "Thử quá nhiều lần. Vui lòng đợi ít phút." },
  INTERNAL_ERROR: { status: 500, message: "Đã có lỗi xảy ra. Vui lòng thử lại." },
  SERVICE_UNAVAILABLE: { status: 503, message: "Dịch vụ tạm thời không khả dụng." },
} as const;

export type ErrorCode = keyof typeof ERROR_CATALOG;

export type ErrorDetails = Record<string, unknown> & { retryAfterSec?: number };

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    readonly details?: ErrorDetails,
  ) {
    super(ERROR_CATALOG[code].message);
    this.name = "AppError";
    this.status = ERROR_CATALOG[code].status;
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;
