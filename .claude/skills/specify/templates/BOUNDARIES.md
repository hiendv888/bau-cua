# SRS — BOUNDARIES

> Non-negotiable đã chốt thành rule hành vi. Muốn thêm ngoại lệ: sửa file này kèm lý do và người
> duyệt, không nới hook, không thêm path vào danh sách loại trừ của boundary scan.

## 1. Non-negotiable → rule

| R | NEVER | ALWAYS | ASK (dừng hỏi chủ dự án) | Kiểm bằng |
|---|---|---|---|---|
| R1 | <...> | <...> | <...> | <hook / boundary scan / review / test> |

## Boundary scan

`/verify` check 5 chạy từng dòng bằng `grep -rnE '<pattern>' <phạm vi>` rồi bỏ các dòng thuộc loại
trừ. Bất kỳ hit nào = FAIL. Pattern viết theo stack đã chốt.

| Rule | Pattern (grep -E) | Phạm vi | Loại trừ | Lý do |
|---|---|---|---|---|
| R1 | <vd `Math\.random\(`> | <module game, round> | <test, fixture> | xúc xắc bắt buộc CSPRNG |
| R3 | <vd `(UPDATE\|DELETE FROM)\s+"?coin_transactions`> | <toàn bộ code ứng dụng> | <migration tạo trigger> | ledger chỉ INSERT |
| R3 | <vd ghi `balance` của `session_players`> | <mọi thư mục trừ module ledger> | <test> | chỉ module ledger ghi số dư |
| R10 | <vd `NEXT_PUBLIC_[A-Z_]*(SECRET\|SERVICE_ROLE\|PASSWORD)`> | <...> | <...> | secret không vào bundle client |
| R11 | <vd lời gọi publish realtime trong code client> | <component, page> | <...> | client không ghi trạng thái qua realtime |

## 2. Ngoài phạm vi sản phẩm

<Những gì sản phẩm cố ý không làm, kèm lý do — ví dụ nạp/rút/quy đổi xu (R9).>

## 3. Ngoài phạm vi kỹ thuật

<Những gì hệ thống không đảm bảo ở giai đoạn này.>

## 4. Ngoại lệ đã duyệt

| # | Rule | Ngoại lệ | Lý do | Người duyệt | Ngày |
|---|---|---|---|---|---|
