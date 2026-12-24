---
name: tasks
description: "Phase 3 — sinh backlog thực thi Bầu Cua Team từ specs/DESIGN.md: tasks/BACKLOG.md (bảng epic + bảng 7 cột) và từng file tasks/T-NNN.<slug>.md có dependency, complexity, Implements FR-ID, acceptance criteria kèm lệnh chạy được. Epic E1..En suy từ DESIGN, xếp theo dependency. Dùng khi user nói 'tạo backlog', 'chia task', 'tasks', hoặc sau khi /plan pass cổng."
user-invocable: true
disable-model-invocation: true
argument-hint: "[--epic=E3] [--regen]"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write
---

# Phase 3: TASKS

<HARD-GATE>
Điều kiện vào: `specs/DESIGN.md` tồn tại, không section `pending`, không `[DECISION NEEDED]`, và
`specs/TECHNICAL.md §Lệnh chuẩn` có lệnh thật cho `build`, `test`, `lint`, `typecheck`.
Điều kiện ra: mỗi task file implement được **chỉ bằng nội dung file đó + specs/**, không cần hỏi lại.
Task không có acceptance criteria kiểm chứng được bằng lệnh cụ thể ⇒ chưa xong.
</HARD-GATE>

## Epic: suy từ DESIGN, xếp theo dependency

Epic dùng mã `E1..En`, định nghĩa trong bảng đầu `tasks/BACKLOG.md`. Không chép danh sách module
thành epic — epic là đơn vị giao được, có thể gộp hoặc tách module. Thứ tự gợi ý cho domain này
(chốt theo DESIGN thật):

```
E1 Foundation (repo, CI, DB + migration, config server-only, log không credential, helper giờ Asia/Ho_Chi_Minh)
 → E2 Đăng nhập chung + Player (cookie ký, nickname/avatar, PIN)
 → E3 Xới theo ngày + host (vòng đời xới, join 100 xu, chuyển host, audit)
 → E4 Game engine thuần (luật cược, trả thưởng, xúc xắc CSPRNG — golden test)
 → E5 Lượt + betting + settlement + ledger (transaction, lock, idempotency, race)
 → E6 Realtime + presence (snapshot có version, broadcast sau commit, polling fallback)
 → (E7 Bàn chơi UI + animation + âm thanh ‖ E8 Xếp hạng, tổng kết, lịch sử)
SEC xuyên suốt: mỗi epic có acceptance criteria bảo mật riêng, không dồn về một epic cuối.
```

Ghi đồ thị dependency thật vào `BACKLOG.md`. Không sinh task theo thứ tự xuất hiện trong spec.

## Cấu trúc một task file

`tasks/T-NNN.<slug>.md`:

```markdown
# T-042: round: lắc CSPRNG + settlement trong một transaction

> Status: `pending` · Priority: `P0` · Epic: `E5` · Milestone: `M2`
> Dependencies: T-038, T-040 · Implements: FR-ROUND-004, FR-LEDG-003, NFR-REL-002
> Complexity: `medium`

## Objective
Một câu: task này cho hệ thống khả năng gì mà trước đó chưa có.

## Context
- Read these files: <đường dẫn thật>
- Background: vì sao task tồn tại, DESIGN section nào chi phối, non-negotiable nào áp dụng.

## Requirements
Đánh số. Cụ thể tới mức implement được: tên module/hàm/endpoint, ngưỡng số, mã lỗi, hành vi khi lỗi.

## Technical Constraints
Non-negotiable áp dụng (R1/R3/R5/...), transaction boundary, lock, idempotency key, timeout.

## Testing Requirements
Golden case nào (task chạm luật cược/settlement/tổng kết); test race nào trên DB thật (task chạm
betting/ledger); test hai player nào (task tạo hoặc sửa API host, R7); test snapshot + polling nào
(task chạm realtime, R11).

## Acceptance Criteria
Checklist kiểm chứng được, kèm lệnh thật lấy từ `specs/TECHNICAL.md §Lệnh chuẩn`, ví dụ lệnh
`test-one` với pattern của task, và kết quả mong đợi.

## Out of Scope
Cái gì thuộc task khác — kèm T-NNN.

## Notes
Rủi ro, cross-ref, test case xương sống (TC) task này phủ, quyết định còn treo.
```

## BACKLOG.md

```markdown
# BACKLOG — Bầu Cua Team

Nguồn: specs/FUNCTIONAL.md + specs/DESIGN.md. Trạng thái hợp lệ: PENDING, IN_PROGRESS, DONE, BLOCKED.
Một task chỉ DONE khi có code + test xanh + /verify pass + commit mang T-NNN.

## Epic
| Epic | Tên | Depends | Milestone |

## Dependency
<đồ thị epic>

## Test case xương sống
| TC | Kịch bản | Task phủ |

## Task
| ID | Status | Epic | Priority | Title | Depends | Implements |
|---|---|---|---|---|---|---|
| T-001 | PENDING | E1 | P0 | ... | — | FR-OPS-001 |
```

Bảng `## Task` đúng 7 cột theo thứ tự trên. `Status` ∈ `PENDING` `IN_PROGRESS` `DONE` `BLOCKED` —
tập đóng. Hook `session-start` và `gate-stop` parse đúng cột thứ hai của bảng này; đổi format hay
thêm token trạng thái thứ năm là làm mù cả hai mà không ai được báo. `Priority` ∈ `P0` `P1` `P2`.

## Quy tắc chia task

- **1 task = 1 PR reviewable.** Ước lượng > 2 ngày ⇒ chia nhỏ. Task `large` ghi "MUST split on
  pickup" + subtask dự kiến.
- **Mỗi task map ≥ 1 FR-ID có thật** trong `specs/FUNCTIONAL.md`. Không bịa ID.
- **Settlement tách theo bước, không theo màn hình.** Kiểm luật cược, trừ xu + ghi ledger, khoá lượt,
  sinh xúc xắc, tính trả thưởng (thuần), ghi ledger thưởng, broadcast snapshot — chúng fail độc lập.
- **Mọi task chạm luật cược, settlement hoặc tổng kết kèm golden case** trong Testing Requirements.
  Luật không có golden case = không ai biết lần sửa sau có đổi số xu của ai không.
- **Mọi task chạm betting/ledger kèm test race trên DB thật** — cược song song vượt số dư, cùng
  idempotency key hai lần, lắc trùng (R4, R5, R6).
- **Mọi task tạo hoặc sửa API host kèm test hai player** — player thường gọi → 403, trạng thái không đổi (R7).
- **Mọi task chạm realtime kèm test snapshot** (không field bí mật, version tăng) **và polling fallback** (R11).
- **Nhánh lỗi là task first-class**: cược vượt số dư, lượt đã khoá, lắc trùng, mất realtime, qua ngày
  khi lượt đang mở, host offline.

## 10 test case xương sống — phải có task phủ hết

Bản đề xuất; chốt cùng FUNCTIONAL. TC không có task phủ ⇒ backlog chưa đủ.

TC01 đăng nhập chung → nickname → vào xới hôm nay → cược → host khoá → lắc → số dư và xếp hạng cập nhật
ở mọi client · TC02 double-click/retry cùng idempotency key → 1 cược, trừ xu 1 lần · TC03 hai request
lắc đồng thời → một bộ 3 mặt, settlement đúng một lần · TC04 nhiều cược đồng thời vượt số dư → phần
vượt bị từ chối, số dư không âm, balance = tổng ledger · TC05 player thường gọi API host (khoá, lắc,
kết thúc xới, chuyển host) → 403 · TC06 cược khi lượt `LOCKED`/`SETTLED` hoặc xới `FINISHED` → từ chối ·
TC07 client gửi kèm kết quả xúc xắc, số dư hoặc `playerId` khác → bị bỏ qua · TC08 mất realtime →
polling đưa về đúng trạng thái; refresh không đổi số dư · TC09 chuyển host → host mới có quyền, host
cũ mất quyền, có `host_transfers` + audit · TC10 kết thúc xới → tổng kết đúng, xới `FINISHED` bất biến,
ngày mới 100 xu/người và lịch sử ngày cũ còn xem được.

## Anti-Patterns

- **Task "làm bàn chơi Bầu Cua".** Quá to, không review được, không biết khi nào xong.
- **Acceptance criteria kiểu "hoạt động đúng".** Phải là lệnh chạy được + kết quả mong đợi.
- **Dồn bảo mật về epic cuối.** Rate limit đăng nhập, cookie ký, kiểm quyền host, không log credential
  là acceptance của task tạo ra endpoint đó, không phải việc "hardening" sau này.
- **Để UI + animation (E7) trước engine + ledger vì "demo cho đẹp".** Bàn chơi không có kết quả server
  sẽ tự tính số dư cho có số hiển thị — vi phạm R2 từ commit đầu, và phải viết lại khi E5 chốt.
- **Gộp "đặt cược" và "settlement" vào một task vì cùng chạm ledger.** Hai transaction, hai bộ race
  khác nhau; gộp lại thì một bộ test race bị bỏ.
- **Sinh task 1-1 từ FR.** FR là hành vi; task là đơn vị công việc. Một FR có thể thành 3 task hoặc
  vài FR gộp một task, miễn trace được.
