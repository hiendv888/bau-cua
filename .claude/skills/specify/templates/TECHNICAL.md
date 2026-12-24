# SRS — TECHNICAL

> Stack chưa có nguồn thì ghi `[DECISION NEEDED]` + phương án, để `/plan` chốt. Không bịa.

## 1. Lựa chọn công nghệ

| Hạng mục | Lựa chọn | Lý do | Phương án đã loại |
|---|---|---|---|
| Frontend | <...> | <...> | <...> |
| Backend/API | <...> | <...> | <...> |
| Database | <...> | <transaction, row lock, trigger cho ledger> | <...> |
| ORM/migration | <...> | <...> | <...> |
| Realtime | <...> | <...> | <...> |
| Animation + âm thanh | <...> | <...> | <...> |
| Auth | <đăng nhập chung + session cookie ký HMAC> | <...> | <...> |
| Hosting/deploy | <...> | <...> | <...> |
| Test | <unit · integration DB thật · e2e nhiều browser context> | <...> | <...> |

## 2. Cấu trúc thư mục

```
<cây thư mục ứng dụng — module nào nằm ở đâu>
```

## Lệnh chuẩn

Nguồn duy nhất cho mọi skill. Đổi lệnh thì đổi ở đây, không sửa skill. Ô chưa có ghi `TBD`.

| Tên | Lệnh | Ghi chú |
|---|---|---|
| install | `TBD` | |
| dev | `TBD` | chạy local |
| build | `TBD` | `/verify` check 1 |
| typecheck | `TBD` | `/verify` check 2 |
| lint | `TBD` | `/verify` check 2 |
| test | `TBD` | unit, chạy offline — `/verify` check 3 |
| test-integration | `TBD` | DB thật, gồm test race song song — `/verify` check 3 |
| coverage | `TBD` | xuất báo cáo coverage |
| golden | `TBD` | golden test luật trả thưởng — `/verify` check 4 |
| e2e | `TBD` | smoke luồng chính, hai browser context — `/verify` check 7 |
| migrate | `TBD` | migration DB |
| test-one | `TBD <pattern>` | chạy test theo tên/pattern — dùng trong `/implement` |

## Golden test

Đường dẫn fixture: `<tests/golden/<case>/>`. Mỗi case gồm:

| File | Nội dung |
|---|---|
| `input.json` | người chơi + số dư đầu lượt, danh sách cược theo người (con vật, số xu), 3 mặt xúc xắc, cấu hình luật (mệnh giá hợp lệ, trần cược) |
| `expected.json` | kết quả từng bet (thắng/thua, số mặt khớp, số xu nhận về), net từng người, số dư sau settlement, lãi/lỗ nhà cái; với case luật cược: mã lỗi mong đợi cho cược bị từ chối |

Golden test là hàm thuần: không DB, không mạng, không đồng hồ, không nguồn ngẫu nhiên — 3 mặt xúc xắc
nằm trong `input.json`. `expected.json` viết từ `BR-*` trong FUNCTIONAL, không chép output của engine.
Mọi case assert thêm hai bất biến: tổng net người chơi + lãi/lỗ nhà cái = 0; không số dư nào âm.

## 3. Data model (mức SRS)

<Thực thể chính + quan hệ. Chi tiết schema thuộc DESIGN.md.>

## 4. Tích hợp bên ngoài

| Hệ thống | Mục đích | Contract/tài liệu | Credential (tên biến env, không giá trị) |
|---|---|---|---|

## 5. Môi trường

| Môi trường | URL | Ghi chú |
|---|---|---|
