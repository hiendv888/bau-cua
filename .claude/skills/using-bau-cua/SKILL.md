---
name: using-bau-cua
description: "Bootstrap context cho repo Bầu Cua Team — định vị sản phẩm, non-negotiable R1–R12, nguồn chân lý, vòng đời SDD, skill map và quy ước traceability. Auto-load ở SessionStart, không gọi trực tiếp."
user-invocable: false
disable-model-invocation: true
---

# Bầu Cua Team — Bản đồ định hướng

Web game Bầu Cua Tôm Cá cho team, dùng **xu ảo**: đăng nhập chung → chọn nickname → vào xới hôm nay
(100 xu/người) → host mở lượt → mọi người đặt cược → host khoá → **server** lắc 3 xúc xắc và trả thưởng
→ hết ngày host kết thúc xới, có tổng kết. Mô tả đầy đủ và trạng thái chốt: `CLAUDE.md`. Mục nào còn
nhãn `[ĐỀ XUẤT]` hoặc `[ASSUMED]` là chưa chốt — không coi như requirement.

## Ba câu dễ hiểu sai nhất

1. **Xúc xắc và số dư là dữ liệu của server, không phải của client.** Animation lắc trên UI chỉ là
   trình diễn: kết quả đã được server sinh bằng CSPRNG và persist cùng settlement trước khi client
   nhận được nó (R1). Số dư, tiền thắng, xếp hạng do server tính; client chỉ hiển thị (R2). Refresh hay
   mất mạng không làm đổi số dư.
2. **Xu ảo nhưng ledger nghiêm như tiền thật.** Mọi biến động là một dòng `coin_transactions` chỉ
   INSERT (R3); settlement chạy đúng một lần (R5); đặt cược mang idempotency key (R6); số dư không bao
   giờ âm (R4). Mười người cùng bấm cược trong ba giây cuối là kịch bản bình thường, không phải edge
   case: race condition phải được chặn ở DB (transaction, lock, unique constraint), không ở UI. Một lần
   lệch số dư là cả team thôi tin bảng xếp hạng.
3. **Đăng nhập chung không phải xác thực cá nhân.** Mật khẩu chung chỉ chứng minh "người trong team".
   Actor là player ghi trong session cookie đã ký (HMAC); quyền host kiểm từ
   `game_sessions.host_player_id` trong DB (R7). Không tin `playerId`, role hay cờ host gửi từ client.
   Hook `guard-secrets-pii` chặn write log mật khẩu, PIN, cookie, token và secret literal (R10).

## Non-negotiable (tóm tắt — bản đầy đủ ở CLAUDE.md)

R1 Server lắc xúc xắc (CSPRNG, cùng transaction với settlement) · R2 Server giữ số dư · R3 Ledger bất
biến, balance = tổng ledger · R4 Luật cược áp ở server · R5 Settlement đúng một lần · R6 Chống request
trùng (idempotency) · R7 Quyền host kiểm ở server · R8 Xới theo ngày, `FINISHED` là bất biến · R9 Xu
ảo, không tiền thật · R10 Secret không hardcode/log/trả ra API · R11 Realtime chỉ là kênh thông báo ·
R12 Audit thao tác quản trị xới.

## Nguồn chân lý

`docs/` (read-only) và `specs/INPUT.md` (yêu cầu qua hội thoại, nguyên văn, append-only) là input.
`specs/` là output của `/specify` + `/plan`, và là thứ code trace vào. Luật trả thưởng, mệnh giá cược,
trần cược lấy từ `specs/FUNCTIONAL.md`, không lấy từ trí nhớ về luật Bầu Cua ngoài đời. Lệnh build/test
chỉ có một nguồn: `specs/TECHNICAL.md §Lệnh chuẩn` — skill không hard-code lệnh của stack nào.

## Vòng đời SDD

```
Phase 0  chờ yêu cầu        docs/ hoặc specs/INPUT.md
Phase 1  /specify           → specs/{OVERVIEW,FUNCTIONAL,NON_FUNCTIONAL,TECHNICAL,BOUNDARIES}.md
Phase 2  /plan              → specs/DESIGN.md (9 section)
Phase 3  /tasks             → tasks/BACKLOG.md + tasks/T-NNN.<slug>.md
Phase 4  /implement         TDD từng task
Phase 5  /verify            cổng 7 check, read-only
Phase 6  /review            6 trục, read-only
Phase 7  report             tasks/reports/QUALITY-REPORT-<date>.md
```

Hook `session-start` báo phase hiện tại. Không nhảy phase: không viết code khi spec chưa qua cổng,
không sinh task khi DESIGN còn `[DECISION NEEDED]`.

## Ba loại test không được thiếu

| Loại | Chạm khi | Ở đâu |
|---|---|---|
| Golden luật trả thưởng | luật cược, settlement, tổng kết | `tests/golden/<case>/` — `input.json` + `expected.json`, thuần, không DB, không mạng |
| Race trên DB thật | đặt/huỷ cược, settlement, ledger | integration: cược song song vượt số dư, lắc trùng hai request, cùng idempotency key hai lần |
| Hai player | API host, dữ liệu theo actor | integration: player thường gọi API host → 403; cookie sai chữ ký → 401 |

Đường dẫn và lệnh thật chốt ở `specs/TECHNICAL.md` (§Golden test, §Lệnh chuẩn).

## Skill map

| Nhóm | Skill |
|---|---|
| Vòng đời | `/specify` · `/plan` · `/tasks` · `/implement` · `/verify` · `/review` |
| Orchestration | `/autopilot` (toàn tuyến) · `/pipeline` (Phase 4→7) · `/resume` (sau gián đoạn) |
| Sửa lỗi | `/bugfix` — regression test đỏ trước, sửa code không sửa test |

Workflow đa agent (`.claude/workflows/`): `spec-to-backlog` · `implement-epic`. Chỉ chạy khi user
yêu cầu tường minh — chúng spawn nhiều subagent và tốn token.

## Traceability

`FR-{MODULE}-{NNN}` · `NFR-{TYPE}-{NNN}` · `BR-{MODULE}-{NNN}`. Module code (`AUTH`, `PLAY`, `SESS`,
`ROUND`, `BET`, `LEDG`, `RT`, `STAT`, `UI`, `SEC`, `OPS`) chốt ở `specs/OVERVIEW.md §5 Module`. Mỗi task
file có `Implements: FR-...`; mỗi file code/test mang comment `Implements: FR-...`. Không bịa FR-ID
chưa có trong `specs/FUNCTIONAL.md`.

Trạng thái task trong `tasks/BACKLOG.md` là tập đóng `PENDING | IN_PROGRESS | DONE | BLOCKED`. Hook
`gate-stop` chặn kết thúc lượt khi còn `IN_PROGRESS` — đưa task về trạng thái terminal trước khi dừng.
