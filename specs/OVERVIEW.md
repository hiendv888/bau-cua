# SRS — OVERVIEW

> Nguồn: `docs/Thiết kế game Bầu Cua.pdf` (35 trang, gọi tắt **DOC**) · INPUT 2026-12-24 · Cập nhật: 2026-12-24
> Chế độ: `/specify --autonomous` — điểm tự quyết ghi `[ASSUMED]` ở §9, chủ dự án duyệt sau.

## 1. Vấn đề

Team muốn một trò chơi Bầu Cua Tôm Cá để chơi chung trong giờ nghỉ hay dịp cuối năm, trên điện thoại
hoặc máy tính, không phải cài app, không phải đăng ký tài khoản từng người. Chơi bằng bộ bài/xúc xắc
thật đòi hỏi ngồi cùng chỗ và có người ghi sổ; các app Bầu Cua công khai thì gắn với nạp tiền, quảng
cáo, không có khái niệm "xới của team hôm nay". Nhu cầu là một bàn chơi riêng, công bằng (không ai
tác động được kết quả), có tổng kết cuối ngày và ngày mới mọi người bắt đầu lại từ đầu.

## 2. Sản phẩm

Web game Bầu Cua dùng xu ảo cho một team 10–20 người. Luồng chính:
đăng nhập chung → chọn nickname/avatar → vào xới hôm nay (100 xu) → host mở lượt → đặt cược 1/2/5/10 xu
vào 6 con vật → host khoá cược → server lắc 3 xúc xắc, trả thưởng → lặp lượt → host kết thúc xới →
tổng kết, bảng xếp hạng, lịch sử các ngày.

Giá trị cốt lõi: vui (bàn chơi đẹp, có hiệu ứng, có danh hiệu), công bằng (server quyết định xúc xắc và
số dư), gọn (một mật khẩu chung, không email).

## 3. Scope

| IN (MVP 1.0 — DOC §15 "Bắt buộc") | OUT (kèm lý do) |
|---|---|
| Đăng nhập chung một username/password cho cả team | Tài khoản cá nhân, email, OAuth — DOC §6: cả team dùng chung |
| Chọn nickname + avatar; PIN tuỳ chọn giữ nickname | Xác thực danh tính cá nhân — đăng nhập chung không nhằm việc đó |
| Xới theo ngày: tạo, start, join giữa chừng, end, chuyển host | Nhiều xới song song trong một ngày — DOC §4.2 "mỗi ngày một xới chính thức" |
| 100 xu khởi tạo mỗi người mỗi xới | Nạp/rút/quy đổi xu — R9, xu ảo |
| Bàn chơi: 6 con vật, 3 xúc xắc, vòng người chơi, hiệu ứng | Hiệu ứng 3D nặng — DOC §2.3 khuyến nghị CSS, DOC §15 để v1.1 |
| Cược 1/2/5/10 xu, trần mỗi lượt, huỷ trước khoá | Sửa số tiền một cược đã đặt (huỷ rồi đặt lại) — xem mâu thuẫn #3 |
| Realtime multiplayer + online/offline | Chat, emoji reaction — DOC §15 để v1.1 |
| Lịch sử lượt, xúc xắc gần nhất, bảng xếp hạng ngày | Bảng xếp hạng toàn thời gian — DOC §11 REQ-06 P2, §15 v1.1 |
| Tổng kết xới + danh hiệu vui, lịch sử các ngày | Lucky streak, Black hole… — DOC §11 "không đưa vào MVP nếu làm chậm" |
| Âm thanh cơ bản + bật/tắt (REQ-08/09 P1) | Âm thanh nâng cao — DOC §15 v1.1 |
| Nhận lại quyền host khi host offline quá lâu | Commit-reveal kiểm chứng kết quả — DOC §7.3 "giai đoạn sau" |

## 4. Actor

| Actor | Mô tả | Quyền chính |
|---|---|---|
| Khách chưa đăng nhập | Người có link nhưng chưa nhập mật khẩu chung | Chỉ thấy trang đăng nhập |
| Thành viên team | Đã qua đăng nhập chung, chưa chọn nickname | Chọn/tạo nickname, avatar |
| Player | Đã chọn nickname; có thể đã join xới hôm nay | Join xới, đặt/huỷ cược, xem số dư, lịch sử, xếp hạng, tổng kết |
| Host (chủ xới) | Player đang giữ quyền chủ xới (`game_sessions.host_player_id`) | Tạo/start/end xới, mở lượt, khoá cược, lắc, chuyển host — vẫn được đặt cược như player |
| Supabase Realtime | Dịch vụ broadcast | Nhận snapshot từ server, phát tới client đang xem xới |
| PostgreSQL (Supabase) | Lưu trữ | Nguồn dữ liệu duy nhất cho số dư, cược, kết quả |

## 5. Module

| Code | Tên | Trong scope | Ghi chú |
|---|---|---|---|
| AUTH | Đăng nhập chung, session cookie | Có | Một credential chung, cookie ký HMAC |
| PLAY | Người chơi: nickname, avatar, PIN | Có | Bảng `players` toàn cục, không reset theo ngày |
| SESS | Xới theo ngày, host | Có | `game_sessions`, `session_players`, `host_transfers` |
| ROUND | Vòng đời lượt, xúc xắc | Có | State machine lượt, CSPRNG |
| BET | Đặt/huỷ cược | Có | Luật cược, idempotency |
| LEDG | Ledger, settlement, số dư | Có | `coin_transactions` insert-only |
| RT | Realtime, presence | Có | Snapshot công khai + polling fallback |
| STAT | Xếp hạng, tổng kết, lịch sử | Có | Tính từ bets/ledger, không lưu số liệu trùng |
| UI | Giao diện, hiệu ứng, âm thanh, responsive, a11y | Có | |
| SEC | Bảo mật | Có | Rate limit, CSRF, header, secret |
| OPS | Vận hành, CI/CD | Có | |
| CHAT | Chat, emoji reaction | Không | v1.1 (DOC §15) |
| PAY | Thanh toán | Không | Không bao giờ — R9 |

Chỉ dùng code trong bảng này cho `FR-{MODULE}-{NNN}`.

## 6. Glossary

| Thuật ngữ | Định nghĩa trong hệ thống |
|---|---|
| Xới (game session) | Phiên chơi của một ngày theo giờ Việt Nam; một ngày tối đa một xới. Trạng thái `WAITING → ACTIVE → FINISHED`. |
| Lượt (round) | Một ván: mở cược → khoá → lắc → trả thưởng. Trạng thái `BETTING → LOCKED → SETTLED`, nhánh `CANCELLED`. |
| Con vật (animal) | Một trong 6 mặt: `bau` Bầu, `cua` Cua, `tom` Tôm, `ca` Cá, `ga` Gà, `nai` Nai. |
| Chip | Mức một lần cược: 1, 2, 5 hoặc 10 xu. |
| Cược (bet) | Một lần đặt một chip vào một con vật trong một lượt; một con vật có thể nhận nhiều cược. |
| Trần cược lượt | Tổng xu tối đa một người đặt trong một lượt (mặc định 30). |
| Số trùng (match count) | Số viên xúc xắc ra đúng con vật đã cược, 0–3. |
| Trả thưởng (payout) | Số xu cộng lại khi lượt kết thúc: `amount × (match + 1)` nếu match > 0, ngược lại 0. |
| Lãi/lỗ ròng (net) | `payout − amount` của một cược; của người chơi trong xới là `balance − starting_balance`. |
| Nhà cái | Đối ứng ảo của mọi cược. Không phải người chơi; lãi/lỗ nhà cái = −(tổng net của người chơi). |
| Ledger | Bảng `coin_transactions`: mỗi biến động xu một dòng, chỉ INSERT. |
| Snapshot | Trạng thái công khai của bàn tại một `version`: xới, người chơi, số dư, cược đã đặt, lượt hiện tại, xúc xắc gần nhất. |
| Host | Player giữ quyền điều khiển xới; xác định bằng `game_sessions.host_player_id`. |
| Online | Player có heartbeat trong 45 giây gần nhất. |

## 7. Context diagram

```mermaid
flowchart LR
  P[Player / Host<br/>mobile · desktop] -->|HTTPS: lệnh + đọc snapshot| W[Next.js trên Vercel<br/>UI + Route Handler]
  W -->|transaction| DB[(Supabase PostgreSQL)]
  W -->|REST broadcast sau commit| RT[(Supabase Realtime)]
  RT -->|WebSocket: snapshot| P
```

## 8. Ràng buộc

- Không có tiền thật ở bất kỳ đâu (R9). Không quảng bá như sản phẩm cờ bạc; dùng nội bộ team.
- Ngân sách: free tier Vercel Hobby + Supabase Free. 10–20 người chơi đồng thời (DOC §12.2).
- Tiếng Việt là ngôn ngữ duy nhất của UI. Giờ chuẩn `Asia/Ho_Chi_Minh` cho khái niệm "ngày".
- Không lưu mật khẩu chung trong repo hay frontend (DOC §6.1) — chỉ hash ở env server.
- Dữ liệu cá nhân gần như không có (nickname tự đặt, không email/SĐT); không cần quy trình Nghị định
  13/2023 ngoài việc không thu thêm dữ liệu.
- Stack theo DOC §7: Next.js + TypeScript + Tailwind, Supabase PostgreSQL + Realtime, Vercel.

## 9. Giả định đã chốt

> **Chốt 2026-12-24** (INPUT 2026-12-24: chủ dự án uỷ quyền tự quyết theo đề xuất): A1–A15 giữ nguyên như
> bảng dưới. Muốn đổi thì sửa ở đây rồi chạy `/specify --revise`; A2, A10 và số dư khởi tạo đổi được qua env
> mà không cần sửa code.

| # | Giả định `[ASSUMED]` | Lý do | FR/NFR bị ảnh hưởng |
|---|---|---|---|
| A1 | Có một **nhà cái ảo** đối ứng mọi cược. Bảo toàn xu tính cả nhà cái: tổng số dư người chơi + lãi/lỗ nhà cái = tổng xu khởi tạo. | DOC §3.1 (trả thưởng `bet × match`) mâu thuẫn DOC §4.3 ("tổng xu luôn bằng tổng khởi tạo"); ví dụ một lượt ở DOC §3.1 cộng ra +30 xu. Xem mâu thuẫn #1. | FR-LEDG-004, FR-STAT-003 |
| A2 | Trần cược một người một lượt = **30 xu**, cấu hình qua env `MAX_BET_PER_ROUND`. | DOC §2.2 và §14 đề xuất 30. Yêu cầu gốc "cược các mức 1, 2, 5, tối đa 10 đồng" hiểu là mức chip tối đa 10, không phải trần lượt. | FR-BET-003 |
| A3 | Người mới join được đặt cược **ngay** nếu lượt hiện tại đang `BETTING`; lượt đã khoá thì chờ lượt sau. | DOC §4.2 quy định 5 ghi "từ lượt tiếp theo", DOC §14 để mở. Lượt đang mở chưa có kết quả nên cho cược không ảnh hưởng công bằng. | FR-SESS-005 |
| A4 | Chỉ host được kết thúc xới. | DOC §14 lựa chọn "Chỉ Host". | FR-SESS-007 |
| A5 | Xới ngày mới do người chơi chủ động tạo (người tạo thành host), không tự tạo theo giờ. Xới hôm trước chưa kết thúc vẫn chơi tiếp qua nửa đêm; phải kết thúc nó trước khi tạo xới mới. | DOC §10.1 luồng "Host login → check → create"; tự tạo theo giờ cần cron, không đáng ở MVP. | FR-SESS-001, FR-SESS-002 |
| A6 | Lưu toàn bộ lịch sử, không tự xoá. | DOC §14 lựa chọn đầu; dữ liệu nhỏ. | FR-STAT-005 |
| A7 | Nickname duy nhất toàn hệ thống (không phân biệt hoa thường). Chọn nickname đã có = nhận lại nhân vật đó; nếu nhân vật có PIN 4 số thì phải nhập đúng PIN. | DOC §6.2 "một nickname chỉ một người" + đề xuất PIN tuỳ chọn; cho phép chơi trên nhiều thiết bị. | FR-PLAY-001..004 |
| A8 | Host cũng là người chơi, được đặt cược như mọi người. | DOC không cấm; xúc xắc do server sinh nên host không có lợi thế. | FR-BET-001 |
| A9 | Lắc và trả thưởng là **một** thao tác nguyên tử của host (`LOCKED → SETTLED`). `ROLLING`/`RESULT` ở DOC §10.2 là pha trình diễn trên client, không phải trạng thái lưu DB. | Tránh lượt kẹt ở `RESULT` khi server lỗi giữa hai bước; DOC §7.3 "lưu kết quả trước settlement" vẫn giữ trong cùng transaction. Xem mâu thuẫn #2. | FR-ROUND-004, FR-LEDG-003 |
| A10 | Host offline quá **5 phút** thì player khác trong xới được bấm "nhận quyền host" ở mọi trạng thái xới chưa kết thúc. | DOC §10.4 đề xuất 5 phút (ghi cho `BETTING`); mở rộng cho `LOCKED` để lượt không kẹt. | FR-SESS-009 |
| A11 | Realtime dùng Supabase Realtime **Broadcast** kênh public, topic chứa id xới (UUID). Payload là snapshot công khai **có chữ ký ECDSA P-256 của server** (khoá dẫn xuất từ `SESSION_SECRET`); client bỏ mọi tin không ký đúng — vì kênh public cho phép bất kỳ ai có anon key gửi tin (review 2026-12-24). | Private channel cần Realtime Authorization + RLS trên `realtime.messages`, không kiểm được ở môi trường local. | FR-RT-001, FR-RT-002, NFR-SEC-005 |
| A12 | Credential mẫu `team` / `xucxaclaixucxac` (DOC §6.1) chỉ dùng cho môi trường dev; production đặt qua env, chủ dự án tự chọn. | DOC đưa làm ví dụ, và cấm lưu mật khẩu trong repo. | FR-AUTH-001 |
| A13 | Kết thúc xới khi còn lượt `BETTING`/`LOCKED` → lượt đó `CANCELLED`, hoàn toàn bộ cược. | DOC không nói; hoàn cược là cách duy nhất giữ số dư đúng. | FR-SESS-007, FR-LEDG-005 |
| A14 | Danh hiệu vui (DOC §3.3) hiển thị trong tổng kết xới ở MVP; danh hiệu trên bàn chơi để v1.1. | DOC §15 để "danh hiệu người chơi" ở v1.1, nhưng tổng kết có danh hiệu chỉ là phép tính trên dữ liệu có sẵn. | FR-STAT-004 |
| A15 | Luật trả thưởng: trúng `m` mặt (m ≥ 1) → nhận lại tiền cược + `cược × m` (net `+cược × m`); không trúng → mất tiền cược. | DOC §3.1 tự mâu thuẫn: công thức `Bet × Match − Bet` và 2 dòng ví dụ cho net thấp hơn một bậc so với bảng chính + câu giải thích + luật truyền thống. Xem mâu thuẫn #8. | BR-LEDG-001, FR-LEDG-003, golden |
