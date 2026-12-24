# SRS — OVERVIEW

> Nguồn: <docs/... · INPUT YYYY-MM-DD> · Cập nhật: <YYYY-MM-DD>

## 1. Vấn đề

<Team đang gặp gì, vì sao cách chơi hiện tại chưa đủ. 3–6 câu, không marketing.>

## 2. Sản phẩm

<Sản phẩm làm gì, cho ai, giá trị cốt lõi. Luồng chính một dòng: đăng nhập chung → nickname → vào xới
hôm nay → cược → host khoá → server lắc + trả thưởng → xếp hạng → tổng kết cuối ngày.>

## 3. Scope

| IN | OUT (kèm lý do) |
|---|---|
| <...> | <...> |

## 4. Actor

| Actor | Mô tả | Quyền chính |
|---|---|---|
| Thành viên team (player) | <đã qua đăng nhập chung, có nickname> | <...> |
| Host (chủ xới) | <player đang giữ `game_sessions.host_player_id`> | <...> |
| Hệ thống bên ngoài | PostgreSQL, dịch vụ realtime, hosting | <...> |

## 5. Module

| Code | Tên | Trong scope | Ghi chú |
|---|---|---|---|
| <ROUND> | <...> | <Có/Không> | <...> |

Chỉ dùng code trong bảng này cho `FR-{MODULE}-{NNN}`.

## 6. Glossary

| Thuật ngữ | Định nghĩa trong hệ thống |
|---|---|
| Xới | <phiên chơi của một ngày theo `Asia/Ho_Chi_Minh`; `WAITING → ACTIVE → FINISHED`> |
| Lượt | <một lần cược + lắc trong xới; `BETTING → LOCKED → SETTLED`, nhánh `CANCELLED`> |
| Cược | <một lần đặt xu vào một con vật trong một lượt> |
| Xu ảo | <đơn vị chơi, không quy đổi tiền thật (R9)> |
| Ledger | <`coin_transactions`, chỉ INSERT; số dư = tổng ledger (R3)> |
| Settlement | <trả thưởng cho mọi cược của lượt, đúng một lần (R5)> |
| Host | <...> |
| Snapshot | <trạng thái công khai của bàn có version, đẩy qua realtime hoặc lấy bằng polling (R11)> |
| Idempotency key | <...> |

## 7. Context diagram

```mermaid
flowchart LR
  U[Thành viên team] --> W[Web]
  W -->|lệnh| API[API]
  API --> DB[(PostgreSQL)]
  API -->|snapshot sau commit| RT[(Realtime)]
  RT --> W
  W -.->|polling khi mất realtime| API
```

## 8. Ràng buộc

<Xu ảo không quy đổi tiền thật (tránh thành hoạt động cờ bạc), múi giờ `Asia/Ho_Chi_Minh`, ngân sách
hạ tầng (free tier?), thời hạn, đội ngũ, hạ tầng có sẵn.>

## 9. Giả định chờ xác nhận

| # | Giả định `[ASSUMED]` | Lý do | FR/NFR bị ảnh hưởng |
|---|---|---|---|
| A1 | <...> | <...> | <...> |
