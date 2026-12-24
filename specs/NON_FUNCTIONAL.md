# SRS — NON_FUNCTIONAL

> Nguồn: DOC · INPUT 2026-12-24 · Cập nhật: 2026-12-24
> Mỗi NFR có metric (con số) + cách đo. Không có cách đo thì chưa phải NFR.

| ID | Yêu cầu | Metric | Cách đo | Priority | Liên quan |
|---|---|---|---|---|---|
| NFR-PERF-001 | Lệnh đặt cược phản hồi nhanh | p95 ≤ 300 ms phía server (không tính mạng client) | Integration test đo 200 lệnh tuần tự trên DB local; log `durationMs` ở production | Must | FR-BET-001 |
| NFR-PERF-002 | Mọi client thấy cùng kết quả gần như cùng lúc | Snapshot tới client ≤ 1 s sau commit khi realtime bật; ≤ 3 s khi polling | e2e hai browser context: thời gian từ lắc tới lúc client B thấy xúc xắc | Must | FR-RT-001, FR-RT-003 |
| NFR-PERF-003 | Animation mượt trên điện thoại tầm trung | Chỉ animate `transform`/`opacity`; không canvas/WebGL; JS route bàn chơi ≤ 250 KB gzip | Review CSS/motion; `next build` output | Should | FR-UI-006 |
| NFR-SCALE-001 | Đủ cho một team | 20 người chơi, 30 cược/người/lượt không lỗi, không vượt trần free tier | Integration test 20 player × cược song song; ước lượng request ở DESIGN §6 | Must | DOC §12.2 |
| NFR-REL-001 | Không mất số dư khi refresh/mất mạng | 0 sai lệch giữa số dư hiển thị sau reload và `session_players.balance` | e2e: đặt cược → reload → số dư và cược còn nguyên | Must | FR-RT-005, R2 |
| NFR-REL-002 | Toàn vẹn ledger | 0 vi phạm bất biến FR-LEDG-004 sau mọi test integration | Hàm `assertLedgerInvariants(sessionId)` chạy cuối mỗi test integration game | Must | R3, R4 |
| NFR-REL-003 | Không trả thưởng hai lần | 0 dòng `PAYOUT` trùng cược khi bắn 10 lệnh lắc song song | Integration test race | Must | R5 |
| NFR-REL-004 | Fail closed | Lỗi DB/transaction → không đổi số dư, trả lỗi `INTERNAL`; không có trạng thái nửa vời | Integration test mô phỏng lỗi giữa transaction (rollback) | Must | FR-LEDG-001 |
| NFR-SEC-001 | Không lộ secret | 0 hit của pattern secret trong bundle `.next/static` và repo | `scan:bundle` + boundary scan | Must | R10 |
| NFR-SEC-002 | Chống dò mật khẩu chung | ≤ 10 lần sai/IP/15 phút, ≤ 5 lần sai PIN/nhân vật/15 phút | Integration test rate limit | Should | FR-AUTH-004, FR-PLAY-002 |
| NFR-SEC-003 | Cookie không giả được | Cookie sửa 1 byte → 401 | Unit test sign/verify | Must | FR-SEC-001 |
| NFR-SEC-004 | Không leo quyền host | 100% API host trả 403 với player không phải host | Integration test hai player cho từng API host | Must | R7 |
| NFR-SEC-005 | Realtime không mang dữ liệu xác thực | Snapshot không có field nào trong {pinHash, cookie, secret, password} | Unit test schema snapshot | Must | R11 |
| NFR-PRIV-001 | Thu tối thiểu | Không thu email, SĐT, tên thật; không analytics bên thứ ba | Review schema + `package.json` | Must | OVERVIEW §8 |
| NFR-FAIR-001 | Xúc xắc công bằng | 60 000 mặt sinh ra: mỗi mặt trong [0.16, 0.1733]; chi-square p > 0.001 | Unit test thống kê trên CSPRNG thật | Must | R1 |
| NFR-A11Y-001 | Truy cập được | axe-core 0 lỗi `serious`/`critical` ở 5 trang chính | e2e `@axe-core/playwright` | Should | FR-UI-013 |
| NFR-UX-001 | Dùng tốt trên mobile | 360 × 640: không cuộn ngang, mọi nút thao tác chính trong 1 màn hình bàn chơi | e2e project `mobile` (Pixel 7) + kiểm `scrollWidth ≤ clientWidth` | Must | FR-UI-008 |
| NFR-COST-001 | Chạy trong free tier | ≤ 20 000 function invocation/giờ chơi với 20 người; Supabase Realtime ≤ 100 msg/s | Ước lượng DESIGN §6 + log đếm request | Should | FR-RT-003 |
| NFR-OPS-001 | Quan sát được | Mỗi lệnh ghi có log JSON `event`, `result`, `durationMs`, id xới/lượt; không PII | Review + unit test logger redact | Must | FR-OPS-005 |
| NFR-COMPAT-001 | Trình duyệt | Chrome/Edge/Safari/Firefox 2 bản gần nhất, iOS Safari 17+, Android Chrome | e2e Chromium + thử tay Safari trước release | Should | — |

## Ngưỡng cổng chất lượng

| Ngưỡng | Giá trị | Dùng ở |
|---|---|---|
| Coverage line, module lõi (`modules/game`, `modules/betting`, `modules/round`, `modules/ledger`) | ≥ 85% | `/verify` check 3 |
| Coverage line, phần còn lại của `modules/` + `lib/` | ≥ 60% | `/verify` check 3 |
| Golden luật trả thưởng | 100% case pass | `/verify` check 4 |
| Boundary scan | 0 hit | `/verify` check 5 |
| e2e smoke | 100% pass trên project `desktop` + `mobile` | `/verify` check 7 |
