# BACKLOG — Bầu Cua Team

Nguồn: specs/FUNCTIONAL.md + specs/DESIGN.md. Trạng thái hợp lệ: PENDING, IN_PROGRESS, DONE, BLOCKED.
Một task chỉ DONE khi có code + test xanh + /verify pass + commit mang T-NNN.

## Epic

| Epic | Tên | Depends | Milestone |
|---|---|---|---|
| E1 | Foundation: scaffold, config/log/http, DB schema, CI | — | M1 |
| E2 | Identity: đăng nhập chung, nhân vật | E1 | M1 |
| E3 | Game core: luật, ledger, xới, lượt, cược, realtime, thống kê | E1, E2 | M2 |
| E4 | Frontend: design system, đăng nhập, lobby, bàn chơi, hiệu ứng, tổng kết | E2, E3 | M3 |
| E5 | Quality + production: header, health, e2e, deploy | E4 | M4 |

## Dependency

```mermaid
flowchart LR
  E1 --> E2 --> E3 --> E4 --> E5
  E1 --> E3
```

Thứ tự build theo topological của cột `Depends`. Mọi task tạo endpoint có acceptance bảo mật riêng
(cookie, Origin, quyền host).

## Test case xương sống

| TC | Kịch bản | Task phủ |
|---|---|---|
| TC01 | Đăng nhập chung → chọn nhân vật → tạo xới → start → mở lượt → cược → khoá → lắc → số dư đúng | T-009, T-010, T-011, T-021 |
| TC02 | Double-click / retry đặt cược cùng `requestId` → 1 cược, trừ xu 1 lần | T-011 |
| TC03 | 3 cược 5 xu song song khi số dư 10 → đúng 2 thành công, số dư 0 | T-011 |
| TC04 | 10 lệnh lắc song song → 1 bộ xúc xắc, mỗi cược thắng đúng 1 PAYOUT | T-010 |
| TC05 | Player thường gọi mọi API host → 403 `NOT_HOST` | T-009, T-010 |
| TC06 | UPDATE/DELETE ledger trực tiếp bằng SQL → DB từ chối | T-003 |
| TC07 | End xới khi lượt đang BETTING → lượt CANCELLED, hoàn đủ, xới không nhận lệnh ghi | T-009, T-010 |
| TC08 | Người mới join giữa xới → 100 xu, cược được lượt đang mở | T-009, T-011 |
| TC09 | Reload / mất mạng → số dư, cược còn nguyên; client B thấy kết quả lắc của host | T-012, T-016, T-021 |
| TC10 | Chuyển host / nhận host khi host offline > 5 phút | T-009 |
| TC11 | Tổng kết: net, danh hiệu, nhà cái khớp golden | T-013 |

## Task

| ID | Status | Epic | Priority | Title | Depends | Implements |
|---|---|---|---|---|---|---|
| T-001 | DONE | E1 | P0 | Scaffold Next.js 16 + TS + Tailwind 4, Vitest 3 project, Playwright, Docker Postgres | — | FR-OPS-001, FR-OPS-004 |
| T-002 | DONE | E1 | P0 | lib: config Zod, log allowlist, time VN, http (errors, response, withApi + Origin check) | T-001 | FR-OPS-005, FR-SEC-002, FR-SESS-001 |
| T-003 | DONE | E1 | P0 | DB: Prisma schema + migration (CHECK, partial unique, trigger ledger, RLS), lib/db, harness integration | T-001 | FR-OPS-003, FR-LEDG-002, FR-LEDG-004 |
| T-004 | DONE | E1 | P0 | CI GitHub Actions: quality + e2e | T-003 | FR-OPS-001 |
| T-005 | DONE | E2 | P0 | Đăng nhập chung: scrypt, cookie HMAC, login/logout/switch, proxy, rate limit, script hash-password | T-002, T-003 | FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005, FR-SEC-001, FR-SEC-004, FR-OPS-006 |
| T-006 | DONE | E2 | P0 | Nhân vật: nickname/avatar/PIN, nhận lại, gợi ý tên, API players | T-005 | FR-PLAY-001, FR-PLAY-002, FR-PLAY-003, FR-PLAY-004, FR-PLAY-005, FR-SEC-005 |
| T-007 | DONE | E3 | P0 | Luật game thuần: con vật, chip, xúc xắc CSPRNG, settleBets + golden runner | T-001 | FR-ROUND-003, FR-LEDG-003, FR-BET-002 |
| T-008 | DONE | E3 | P0 | Ledger: applyEntries, openAccount, withSessionLock, assertLedgerInvariants | T-003, T-007 | FR-LEDG-001, FR-LEDG-004 |
| T-009 | DONE | E3 | P0 | Xới: current, tạo, start, join, end, chuyển/nhận host + API | T-006, T-008 | FR-SESS-001, FR-SESS-002, FR-SESS-003, FR-SESS-004, FR-SESS-005, FR-SESS-006, FR-SESS-007, FR-SESS-008, FR-SESS-009 |
| T-010 | DONE | E3 | P0 | Lượt: mở, khoá, lắc + settlement, huỷ + hoàn, chi tiết lượt + API | T-009 | FR-ROUND-001, FR-ROUND-002, FR-ROUND-003, FR-ROUND-004, FR-ROUND-005, FR-LEDG-003, FR-LEDG-005 |
| T-011 | DONE | E3 | P0 | Cược: đặt (idempotency, trần, số dư, race), huỷ + API | T-010 | FR-BET-001, FR-BET-002, FR-BET-003, FR-BET-004, FR-BET-005, FR-BET-006, FR-BET-007 |
| T-012 | DONE | E3 | P0 | Realtime: snapshot builder, publisher Supabase/noop, heartbeat presence, GET current | T-011 | FR-RT-001, FR-RT-004, FR-RT-005 |
| T-013 | DONE | E3 | P0 | Thống kê: chỉ số, tổng kết, danh hiệu, lịch sử xới/lượt, ledger của tôi + golden tổng kết | T-011 | FR-STAT-001, FR-STAT-002, FR-STAT-003, FR-STAT-004, FR-STAT-005, FR-STAT-006, FR-LEDG-006, FR-ROUND-006 |
| T-014 | DONE | E4 | P0 | Design system: theme Tết, font, SVG 6 con vật, avatar, primitive, thông báo lỗi, disclaimer | T-001 | FR-UI-011, FR-UI-012 |
| T-015 | DONE | E4 | P0 | UI đăng nhập + chọn nhân vật | T-005, T-006, T-014 | FR-UI-001, FR-UI-002 |
| T-016 | DONE | E4 | P0 | Hook useTableSnapshot (realtime + polling + version) + lobby | T-012, T-014 | FR-UI-003, FR-RT-002, FR-RT-003 |
| T-017 | DONE | E4 | P0 | Bàn chơi: board, chip bar, vòng người chơi, host panel, panel xếp hạng/lịch sử, responsive, a11y | T-016 | FR-UI-004, FR-UI-005, FR-UI-008, FR-UI-009, FR-UI-013 |
| T-018 | DONE | E4 | P1 | Hiệu ứng + âm thanh: bát + xúc xắc 3D, chip bay, confetti, Web Audio, reduced motion | T-017 | FR-UI-006, FR-UI-007 |
| T-019 | DONE | E4 | P0 | UI tổng kết (podium, danh hiệu) + lịch sử các ngày | T-013, T-014 | FR-UI-010 |
| T-020 | DONE | E5 | P0 | Security headers, /api/health, scan-bundle | T-002 | FR-SEC-003, FR-SEC-006, FR-OPS-002 |
| T-021 | DONE | E5 | P0 | e2e Playwright: luồng chính 2 người, reload, mobile, axe | T-017, T-019 | FR-OPS-001, FR-UI-008 |
| T-022 | DONE | E5 | P0 | Deploy production: GitHub remote, Supabase, Vercel, env, smoke | T-021 | FR-OPS-003 |
| T-023 | DONE | E2 | P0 | Đăng nhập bằng tên tự đặt + mật khẩu chung; tên là định danh (INPUT 2026-12-24) | T-005, T-006 | FR-AUTH-001, FR-AUTH-005, FR-PLAY-001, FR-PLAY-002, FR-PLAY-003, FR-UI-001, FR-UI-002 |
| T-024 | DONE | E3 | P0 | Chủ xới là nhà cái thật; tự chuyển khi hết xu / 2 phút không thao tác (INPUT 2026-12-24) | T-009, T-010, T-011 | FR-LEDG-007, FR-BET-001, FR-BET-008, FR-SESS-006, FR-SESS-009, FR-SESS-010 |
| T-025 | DONE | E4 | P0 | Lượt chậm lại + câu trêu người thua cả bàn thấy (INPUT 2026-12-24) | T-017, T-018 | FR-ROUND-007, FR-UI-006, FR-UI-014 |
| T-026 | DONE | E3 | P1 | Chủ xới mời thành viên hết xu ra khỏi xới (INPUT 2026-12-24) | T-024 | FR-SESS-012 |
