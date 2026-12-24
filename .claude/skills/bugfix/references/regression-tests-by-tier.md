# Regression test theo tầng — chi tiết

Bổ trợ cho `/bugfix`. `SKILL.md` giữ phần không được quên; file này giữ phần cơ chế. Đường dẫn và
lệnh cụ thể theo `specs/TECHNICAL.md` (§Lệnh chuẩn, §Golden test).

## Luật cược / trả thưởng (golden)

Case mới ở `<golden-dir>/<bug-slug>/`, đủ hai file:

| File | Nội dung |
|---|---|
| `input.json` | người chơi + số dư đầu lượt, danh sách cược theo người (con vật, số xu), 3 mặt xúc xắc, cấu hình luật (mệnh giá hợp lệ, trần cược) |
| `expected.json` | kết quả từng bet (thắng/thua, số mặt khớp, số xu nhận về), net từng người, số dư sau settlement, lãi/lỗ nhà cái; case luật cược thì thêm mã lỗi mong đợi cho cược bị từ chối |

Slug nói kịch bản, không nói số task: `payout-triple-same-animal` sống lâu hơn `t-142`.

Golden test là hàm thuần: không DB, không mạng, không đồng hồ, không nguồn ngẫu nhiên. Ngoài so khớp
`expected.json`, mọi case assert hai bất biến: tổng net người chơi + lãi/lỗ nhà cái = 0; không số dư
nào âm. Bất biến bắt được cả lỗi mà người viết `expected.json` tính nhầm theo cùng hướng với code.

`expected.json` tính tay từ bảng ví dụ của `BR-*`. Nguồn yêu cầu có hai cách tính cho cùng một kết quả
lắc thì dừng: ghi vào bug report, hỏi chủ dự án, không tự chọn rồi viết fixture theo lựa chọn đó.

## Ledger / settlement (integration, DB thật)

Mọi test chạy trên Postgres thật qua `test-integration`, mỗi request đồng thời trên connection riêng
(bắn bằng `Promise.all` hoặc tương đương, không qua một connection dùng chung — vô tình tuần tự hoá thì
race biến mất khỏi test nhưng không biến mất khỏi production). Bốn tình huống phải dựng được:

1. **N cược đồng thời tổng vượt số dư** → tổng xu bị trừ ≤ số dư ban đầu, số dư cuối ≥ 0, cược bị từ
   chối trả mã lỗi rõ;
2. **hai request lắc đồng thời** cho cùng lượt → một bộ 3 mặt, đúng một dòng trả thưởng cho mỗi cược
   trúng, cả hai response trả cùng kết quả;
3. **cùng idempotency key gửi hai lần** (tuần tự và song song) → một cược, một dòng trừ xu;
4. **cược đến cùng lúc host khoá** → cược hoặc nằm trọn trong lượt (được settlement) hoặc bị từ chối;
   không có cược "sau khoá" mà vẫn được tính.

Mọi test ledger kết thúc bằng assert `session_players.balance = SUM(coin_transactions.amount)` của từng
người trong xới. Thêm một test xác nhận UPDATE/DELETE trên `coin_transactions` bị trigger từ chối.

## Quyền host / actor (integration, hai player)

Tạo player A (host) và B (thường) trong cùng xới. B gọi từng API host — mở lượt, khoá, lắc, huỷ lượt,
kết thúc xới, chuyển host — với cookie hợp lệ của B → 403, trạng thái lượt/xới không đổi, ledger không
đổi, không có audit event thành công. Sau khi A chuyển host cho B: A gọi → 403, B gọi → thành công, có
dòng `host_transfers`. Cookie bị sửa tay hoặc sai chữ ký → 401. Request kèm `playerId` của người khác
trong body → trường đó bị bỏ qua, actor vẫn là chủ cookie.

## Vòng đời lượt / xới

Feed **chuỗi** sự kiện (mở lượt, cược, khoá, lắc, huỷ, kết thúc xới) và assert chuỗi transition + trạng
thái ledger sau cùng. Ranh giới ngày dùng clock giả theo `Asia/Ho_Chi_Minh` (23:59:59 → 00:00:00), không
dùng giờ máy chạy test. Xới `FINISHED`: mọi lệnh đổi trạng thái đều bị từ chối. Không `sleep` — không
hook nào quét thư mục test, kỷ luật nằm ở người viết.

## Realtime / snapshot

Unit test trên snapshot builder: payload không chứa field cấm (cookie, pin, pinHash, token, secret,
password), `version` tăng đơn điệu sau mỗi commit; reducer phía client bỏ snapshot có `version` cũ hơn
bản đang giữ. Transaction rollback → không có broadcast nào. Polling fallback: fake publisher rớt kết
nối → client chuyển sang polling và về đúng trạng thái DB trong một chu kỳ; realtime nối lại → không
nhân đôi cập nhật.

## UI (e2e, hai browser context)

Playwright với hai context độc lập (hai cookie): A là host, B là player. B cược, A khoá + lắc, cả hai
thấy cùng 3 mặt và cùng số dư; animation dừng đúng kết quả server. Bug hiển thị: component test với props
tái hiện; e2e chỉ khi bug nằm ở tương tác nhiều bước hoặc giữa nhiều người. Payload XSS trong nickname
(`<img onerror>`, `javascript:`, chuỗi rất dài, ký tự điều khiển) thành fixture của component bảng xếp
hạng và danh sách người chơi.
