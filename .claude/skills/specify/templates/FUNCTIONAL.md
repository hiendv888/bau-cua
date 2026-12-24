# SRS — FUNCTIONAL

> Nguồn: <docs/... · INPUT YYYY-MM-DD> · Cập nhật: <YYYY-MM-DD>
> Quy ước: mỗi FR = một hành vi kiểm thử được; EARS + Given/When/Then; Priority Must/Should/Could/Won't.

## 1. <MODULE> — <Tên module>

**FR-<MODULE>-001** — *<EARS pattern>.* <WHEN/WHILE/IF/WHERE ...>, the system SHALL <...>.
*Given* <...>, *When* <...>, *Then* <...>.
Priority: <Must>. Nguồn: <...>. Liên quan: <R?, NFR-...>.

<!-- Lặp lại cho từng FR, rồi từng module. Business rule dùng BR-<MODULE>-<NNN>. -->

## Business rule — luật cược và trả thưởng

Luật là contract của golden test: mỗi dòng bảng ví dụ dưới đây thành ít nhất một case ở
`tests/golden/<case>/`. Không có bảng số cụ thể thì chưa phải luật.

**BR-<MODULE>-001** — <công thức trả thưởng theo số mặt khớp k = 0..3, có/không hoàn tiền cược>.

| Cược | Kết quả 3 mặt | Số mặt khớp | Nhận về khi settle | Lãi/lỗ ròng của lượt |
|---|---|---|---|---|
| <10 xu vào Cá> | <Bầu, Cua, Tôm> | <0> | <...> | <...> |
| <10 xu vào Cá> | <Cá, Cua, Tôm> | <1> | <...> | <...> |
| <10 xu vào Cá> | <Cá, Cá, Tôm> | <2> | <...> | <...> |
| <10 xu vào Cá> | <Cá, Cá, Cá> | <3> | <...> | <...> |

**BR-<MODULE>-002** — <mệnh giá hợp lệ, trần tổng cược một người một lượt, cược nhiều con, số dư không âm>.

## Mâu thuẫn nguồn đã gỡ

| # | Nguồn A | Nguồn B | Chọn | Lý do |
|---|---|---|---|---|

## Depth Enforcement Pass

| Bước | Kết quả |
|---|---|
| 1. Đếm FR theo module | <...> |
| 2. Truy nguồn | <số FR [ASSUMED], đã xoá FR bịa nào> |
| 3. Phủ ngược | <đoạn nguồn chưa map → bổ sung/ghi scope OUT> |
| 4. Failure path | <nhánh lỗi đã bổ sung> |
| 5. NFR đo được | <...> |
| 6. Phủ non-negotiable | <R1..R12 → FR/NFR/BOUNDARIES> |
