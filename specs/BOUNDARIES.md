# SRS — BOUNDARIES

> Non-negotiable đã chốt thành rule hành vi. Muốn thêm ngoại lệ: sửa file này kèm lý do và người
> duyệt, không nới hook, không thêm path vào danh sách loại trừ của boundary scan.

## 1. Non-negotiable → rule

| R | NEVER | ALWAYS | ASK (dừng hỏi chủ dự án) | Kiểm bằng |
|---|---|---|---|---|
| R1 | Sinh xúc xắc ở client; dùng `Math.random`; nhận `dice` từ request; API sửa kết quả | `crypto.randomInt(0, 6)` × 3 trong `modules/game/dice.ts`, gọi từ `modules/round` trong transaction lắc | Muốn thêm commit-reveal hoặc "xúc xắc may mắn" | boundary scan + unit thống kê + review |
| R2 | Client tự cộng/trừ số dư rồi gửi lên; đọc số dư từ localStorage | Số dư hiển thị lấy từ snapshot; animation chỉ trì hoãn hiển thị | — | review + e2e reload |
| R3 | UPDATE/DELETE `coin_transactions`; ghi `session_players.balance` ngoài `modules/ledger` | Ghi ledger + balance trong cùng transaction qua `modules/ledger`; trigger DB chặn UPDATE/DELETE | Cần "điều chỉnh tay" số dư | boundary scan + integration trigger test |
| R4 | Tin số tiền/trần từ client; cho số dư âm | Kiểm chip, con vật, trần, số dư, trạng thái lượt trong transaction có lock; CHECK `balance >= 0`, `amount IN (1,2,5,10)` | Đổi mức chip, trần, số dư khởi tạo ngoài env | golden + integration race |
| R5 | Settlement không điều kiện; trả thưởng ngoài transaction lắc | `UPDATE … WHERE status IN ('BETTING','LOCKED') RETURNING`; unique `(bet_id, type)` trên ledger | — | integration lắc song song |
| R6 | Đặt cược không có `requestId` | Unique `(round_id, player_id, request_id)`; trùng → trả cược cũ | — | integration |
| R7 | Lấy actor/host từ body, query, header tự đặt | `getActor()` từ cookie đã ký; so `host_player_id` đọc trong transaction | Thêm vai trò admin | boundary scan + integration hai player |
| R8 | Ngày theo UTC; reset `players`; ghi lên xới `FINISHED` | `lib/time.vnDate()`; mọi lệnh ghi kiểm `status <> 'FINISHED'` trong transaction | Cho phép mở lại xới đã kết thúc | boundary scan + integration |
| R9 | Tích hợp thanh toán, nạp/rút, quy đổi | Dòng "Xu ảo, chơi cho vui" ở layout sau đăng nhập | Bất kỳ yêu cầu gắn giá trị thật cho xu | boundary scan + review |
| R10 | Literal secret trong code; đọc env secret ngoài `lib/config.ts`; log mật khẩu/PIN/cookie; `NEXT_PUBLIC_` cho secret | Env qua `getConfig()` server-only; hash scrypt | — | hook `guard-secrets-pii` + boundary scan + `scan:bundle` |
| R11 | Client ghi DB/trạng thái qua Supabase; snapshot chứa field xác thực; client áp tin broadcast chưa verify chữ ký | Server broadcast snapshot đã ký ECDSA sau commit; client verify rồi mới áp; polling fallback | Chuyển sang private channel | boundary scan + unit signing + unit snapshot |
| R12 | Thao tác host không log; log chứa PII xác thực | `log.info("session.*"/"round.*", {ids, result})`; `host_transfers` | — | review |

## Boundary scan

`/verify` check 5 chạy từng dòng bằng `grep -rnE '<pattern>' <phạm vi>` rồi bỏ các dòng thuộc loại
trừ. Bất kỳ hit nào = FAIL.

| Rule | Pattern (grep -E) | Phạm vi | Loại trừ | Lý do |
|---|---|---|---|---|
| R1 | `Math\.random\(` | `modules/ lib/ app/api/` | — | CSPRNG bắt buộc cho mọi thứ ảnh hưởng game |
| R1 | `body\.dice\|dice\s*:\s*(body\|input\|req)` | `app/api/ modules/` | — | Kết quả không đến từ client |
| R3 | `coinTransaction\.(update\|updateMany\|delete\|deleteMany\|upsert)` | `modules/ lib/ app/` | — | Ledger insert-only |
| R3 | `(UPDATE\|DELETE FROM)\s+"?coin_transactions` | `modules/ lib/ app/` | — | Ledger insert-only |
| R3 | `sessionPlayer\.(update\|updateMany\|upsert)\|UPDATE\s+"?session_players"?\s+(AS\s+\w+\s+)?SET\s+"?balance` | `modules/ app/ lib/` | `modules/ledger/` | Chỉ module ledger ghi số dư |
| R7 | `body\.(actorId\|hostPlayerId\|isHost\|role)\|searchParams\.get\(["'](playerId\|actorId)` | `app/api/ modules/` | — | Actor chỉ từ cookie |
| R8 | `toISOString\(\)\.slice\(0, ?10\)` | `modules/ lib/ app/` | — | Ngày chơi theo `Asia/Ho_Chi_Minh` qua `lib/time` |
| R9 | `-i (stripe\|vnpay\|momo\|zalopay\|paypal)` | `modules/ lib/ app/ components/ package.json` | — | Không tiền thật |
| R10 | `process\.env\.(SESSION_SECRET\|SHARED_LOGIN_PASSWORD_HASH\|SUPABASE_SERVICE_ROLE_KEY\|DATABASE_URL\|DIRECT_URL)` | `modules/ lib/ app/ components/` | `lib/config.ts` | Secret chỉ đọc qua config |
| R10 | `NEXT_PUBLIC_[A-Z_]*(SECRET\|SERVICE_ROLE\|PASSWORD\|PRIVATE)` | `. --include=*.ts --include=*.tsx --include=*.example` | `node_modules/ .next/` | Secret không vào bundle client |
| R10 | `console\.(log\|debug)\(` | `modules/ lib/ app/api/` | `lib/log.ts` | Log đi qua `lib/log` có redact |
| R11 | `supabase\.from\(\|\.rpc\(` | `components/ app/ lib/ modules/` | — | Client không truy cập DB qua Supabase |
| R11 | `@supabase/supabase-js` | `modules/ app/api/` | — | Server broadcast qua REST, không dùng client SDK |

## 2. Ngoài phạm vi sản phẩm

- Tiền thật, nạp/rút, quy đổi, quảng cáo cá cược (R9).
- Tài khoản cá nhân có email/mật khẩu riêng; khôi phục tài khoản.
- Chat, emoji reaction, bảng xếp hạng toàn thời gian, chuỗi thắng/thua (v1.1).
- Nhiều xới song song trong một ngày; mở lại xới đã kết thúc.

## 3. Ngoài phạm vi kỹ thuật

- Kiểm chứng mật mã kết quả (commit-reveal) — người chơi tin server.
- Chống một thành viên team cố tình nhận nhân vật không có PIN của người khác — PIN là cách phòng.
- Kênh realtime public: ai có anon key + id xới **nghe** được snapshot (A11) — dữ liệu chỉ là xu ảo. Gửi tin
  giả thì không tác dụng: client chỉ nhận snapshot có chữ ký server.
- Rate limit đăng nhập theo IP: cả văn phòng chung một IP NAT, 10 lần sai trong 15 phút khoá đăng nhập của cả
  team; PIN 5 lần sai khoá nhân vật 15 phút kể cả với chủ nhân vật (review bảo mật #6 — nợ chấp nhận).
- Hơn ~50 người chơi đồng thời một xới; nhiều team độc lập trên cùng một deploy.

## 4. Ngoại lệ đã duyệt

| # | Rule | Ngoại lệ | Lý do | Người duyệt | Ngày |
|---|---|---|---|---|---|
| E1 | R10 | `proxy.ts` đọc `process.env.SESSION_SECRET` trực tiếp | Proxy (Next 16) không import được `lib/config` (server-only + Zod); chỉ dùng để verify chữ ký cookie, không log, không trả ra | Chủ dự án (uỷ quyền tự quyết, INPUT 2026-12-24) | 2026-12-24 |
