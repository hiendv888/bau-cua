# Autopilot — mẫu output

Mọi con số dưới đây là **minh hoạ**. Báo cáo thật đếm từ `tasks/BACKLOG.md` và verdict thật.

## STOP #1 — chốt spec

```
STOP #1 — chốt spec
  FR: 72 (ROUND 9 · BET 8 · LEDG 11 · SESS 9 · ...) · NFR: 21 · BR: 6
  Non-negotiable: R1–R12 — đề xuất sửa R4 (thêm trần cược mỗi con), bỏ R12? (cần xác nhận)
  Luật trả thưởng: nguồn cho hai cách tính khi khớp 1 mặt — đã chọn <...>, [ASSUMED] chờ xác nhận
  [ASSUMED] cần xác nhận: 6 (liệt kê từng điểm, kèm FR/BR-ID)
  Mâu thuẫn nguồn đã gỡ: 2 (chỗ nào, chọn gì)
  Câu hỏi mở: 3
Tiếp tục sang /plan? Hoặc sửa spec trước.
```

## STOP #2 — dữ liệu/credential bên ngoài

```
STOP #2 — cần dữ liệu bên ngoài trước epic E2 (Đăng nhập) và E6 (Realtime)
  DB test       : có — biến DB URL trong .env local (không in giá trị)
  Mật khẩu chung: CHƯA ĐẶT — cần chủ dự án đặt hash mật khẩu chung + session secret trong env
  Realtime      : CHƯA CÓ — cần project realtime + URL + key, chủ dự án tạo
  Luật cược     : trần tổng cược mỗi lượt còn [ASSUMED] (A3) — chờ chủ dự án xác nhận
  Âm thanh      : CHƯA CÓ — cần file âm thanh lắc/thắng có giấy phép
Task BLOCKED: T-021 (đăng nhập thật) · T-061, T-062 (realtime thật) · T-075 (âm thanh).
Phần còn lại của E2/E6 vẫn chạy bằng fake publisher và test.
```

## `--dry-run`

In: đường đi sẽ chọn và vì sao · `--from` suy ra từ nguồn nào · epic theo thứ tự build · hai STOP rơi
vào đâu · ước lượng khối lượng (ghi rõ là ước lượng).

## Báo cáo cuối

```
AUTOPILOT — BÁO CÁO
Nguồn    : docs/Thiết kế game Bầu Cua.pdf + INPUT 2026-12-24
Spec     : 72 FR · 21 NFR · 6 BR · R1–R12 đã chốt
Backlog  : 58 task · 8 epic
Xong     : E1 E3 E4 E5
Chờ      : E7 — phụ thuộc E6 đang blocked
Blocked  : E2 — thiếu hash mật khẩu chung + session secret; chủ dự án gỡ
           E6 — thiếu project realtime; chủ dự án gỡ
Verify   : PASS 4 epic · WARN 0 · FAIL 0
Review   : 0 CRITICAL · 3 MAJOR · 7 MINOR → sinh T-059..T-061
Backlog  : 0 IN_PROGRESS (Bước T đã đóng) · 27 PENDING
```

Epic phụ thuộc epic `Blocked` ở `Chờ`, không ở `Xong`. Mỗi dòng `Blocked` nêu lý do **và ai gỡ**.
