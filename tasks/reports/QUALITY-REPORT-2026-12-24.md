# Quality report — Bầu Cua Team (2026-12-24)

Nguồn: `docs/Thiết kế game Bầu Cua.pdf` + INPUT 2026-12-24. Chạy `/autopilot --autonomous` trong một phiên.

## Kết quả

| Hạng mục | Kết quả |
|---|---|
| Spec | 74 FR · 20 NFR · 7 BR · R1–R12 · 15 giả định `[ASSUMED]` · 8 mâu thuẫn nguồn đã gỡ |
| Backlog | 22 task: 21 DONE · T-022 (deploy) BLOCKED chờ hạ tầng |
| Test | 123 (unit 47 · integration 68 trên Postgres thật · golden 8) + e2e 6 (desktop + Pixel 7) — tất cả xanh |
| Coverage line | 93,8% tổng; `modules/game`, `round`, `ledger`, `stats` 100%; `betting` > 95% |
| Boundary scan | 0 hit / 13 pattern (`specs/BOUNDARIES.md`) |
| Bundle scan | 0 hit |
| a11y | axe 0 lỗi serious/critical ở đăng nhập, chọn nhân vật, lobby, bàn chơi, tổng kết (desktop + mobile) |
| Review | 0 CRITICAL; 3 MAJOR đã sửa; MINOR còn mở ghi ở `REVIEW-2026-12-24.md` |

## Cần chủ dự án quyết định

1. **A15 — luật trả thưởng.** DOC §3.1 tự mâu thuẫn: công thức `Bet × Match − Bet` (1 mặt trùng → lãi 0) vs bảng
   và câu giải thích (1 mặt trùng → +cược). Đang dùng luật truyền thống: trúng m mặt → lãi `cược × m`.
2. **A1 — nhà cái ảo.** DOC §4.3 "tổng xu không đổi" không khớp công thức thắng; đang thêm nhà cái ảo, tổng kết
   hiện lãi/lỗ nhà cái.
3. Các giả định còn lại ở `specs/OVERVIEW.md §9` (trần 30 xu/lượt, người mới cược ngay lượt đang mở, chỉ host
   kết thúc xới, nhận host sau 5 phút vắng, …).
4. Ngoại lệ E1 (`proxy.ts` đọc `SESSION_SECRET`) ở `specs/BOUNDARIES.md §4`.
5. Hạ tầng T-022: Supabase project (đề xuất `ap-southeast-1`) + Vercel project (region `sin1`), env, mật khẩu
   chung production.

## Lệch plan đáng chú ý

- Hash mật khẩu dùng phân cách `:` thay `$` — `@next/env` mở rộng `$abc` kể cả với biến đã có trong process env.
- Lắc + trả thưởng là một lệnh (A9); `ROLLING`/`RESULT` là pha animation phía client.
- Snapshot broadcast có chữ ký ECDSA (sau review) — kênh public cho phép gửi tin.
