---
name: autopilot
description: "Dựng Bầu Cua Team end-to-end từ yêu cầu: orchestrate /specify → /plan → /tasks cho Phase 1-3 (workflow spec-to-backlog thay được cả ba khi repo rỗng), rồi uỷ nhiệm Phase 4-7 cho /pipeline --epic=<E_n> theo thứ tự dependency epic. Hai điểm dừng: chốt spec + non-negotiable (tắt được bằng --autonomous), và dữ liệu/credential bên ngoài trước epic cần chúng (không tắt được). Dùng khi user nói 'dựng cả dự án từ yêu cầu', 'autopilot', 'chạy từ yêu cầu ra code'."
user-invocable: true
disable-model-invocation: true
argument-hint: "[--autonomous | --interactive] [--from=specify|plan|tasks|build] [--epic=E1,E2] [--dry-run]"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write, Skill, Workflow, TodoWrite, AskUserQuestion
---

# Autopilot: yêu cầu → Bầu Cua Team chơi được

<HARD-GATE>
1. Autopilot **orchestrate**, không implement. Việc thật do `/specify`, `/plan`, `/tasks`, `/pipeline`,
   `/resume` làm. Không inline lại logic của chúng — bản sao sẽ trôi lệch khỏi bản gốc.
2. Cổng 1→2, 2→3, 3→4 KHÔNG được bỏ qua, kể cả khi `--autonomous`.
3. STOP #1: hết Phase 1, dừng cho chủ dự án chốt spec + R1–R12 **trước khi** sinh DESIGN và backlog.
   Chỉ `--autonomous` tường minh mới bỏ được, và khi đó mọi `[ASSUMED]` phải nằm trong
   `specs/OVERVIEW.md §9 Giả định chờ xác nhận`.
4. STOP #2: trước epic cần dữ liệu/credential bên ngoài, autopilot tự kiểm sự tồn tại. Thiếu thì task
   phụ thuộc sang `BLOCKED` — không tự đặt mật khẩu chung, không tự tạo project hạ tầng, không dùng
   secret giả cho môi trường thật.
5. Mọi đường ra đi qua **Bước T** (đóng backlog) và ghi `pipeline-status.md`.
6. `--dry-run` không ghi file nào.
7. Không đổi format bảng `tasks/BACKLOG.md`.
</HARD-GATE>

## Argument

| Cờ | Mặc định | Ý nghĩa |
|---|---|---|
| `--interactive` | mặc định | dừng ở cả hai STOP |
| `--autonomous` | | bỏ STOP #1; **không** bỏ được STOP #2 |
| `--from=specify\|plan\|tasks\|build` | tự suy | vào lại giữa chừng |
| `--epic=E1,E2` | tất cả | giới hạn Phase 4-7, vẫn giữ thứ tự dependency |
| `--dry-run` | tắt | in kế hoạch + ước lượng, không ghi gì |

Vào lại giữa chừng thì chạy `/resume --status-only` trước. Khi phải tự suy `--from`, nguồn trên thắng:

| # | Nguồn | Suy ra |
|---|---|---|
| 1 | BACKLOG còn `IN_PROGRESS` | dừng suy luận, chạy `/resume` trước |
| 2 | `pipeline-status.md` có cổng `FAILED` | không đi tiếp qua cổng đã fail |
| 3 | chưa có nguồn yêu cầu | dừng: chờ chủ dự án |
| 4 | thiếu `specs/FUNCTIONAL.md` hoặc `CLAUDE.md` còn `[ĐỀ XUẤT]` | `specify` |
| 5 | thiếu `specs/DESIGN.md` | `plan` |
| 6 | thiếu `tasks/BACKLOG.md` | `tasks` |
| 7 | có BACKLOG | `build` |

## Bản đồ

```
docs/* + specs/INPUT.md
  ├─ Phase 1 SPECIFY → specs/{OVERVIEW,FUNCTIONAL,NON_FUNCTIONAL,TECHNICAL,BOUNDARIES}.md
  │      ▼ GATE 1→2      ══════ STOP #1: chốt spec + R1–R12 ══════
  ├─ Phase 2 PLAN    → specs/DESIGN.md (9 section) + §Lệnh chuẩn
  │      ▼ GATE 2→3
  ├─ Phase 3 TASKS   → tasks/BACKLOG.md + tasks/T-NNN.<slug>.md
  │      ▼ GATE 3→4
  └─ Phase 4-7 BUILD → /pipeline --epic=<E_n> theo dependency
                        ══════ STOP #2 trước epic cần dữ liệu/credential ══════ → báo cáo cuối
```

## Phase 1-3

Hai đường, chọn có lý do — chi tiết và preflight ở [references/phases-1-3.md](references/phases-1-3.md):

- **Skill tuần tự** `/specify` → `/plan` → `/tasks`: mặc định, user thấy từng lớp.
- **Workflow `spec-to-backlog`**: chỉ khi `--autonomous` **và** `--from=specify` **và** `specs/`,
  `tasks/` còn rỗng. Nó ghi ~20 file và GHI ĐÈ `specs/`, `tasks/`.

| Cổng | Điều kiện | Fail thì |
|---|---|---|
| 1→2 | 5 file lõi populated · EARS + GWT · 0 `[NEEDS CLARIFICATION]` · R1–R12 chốt, mỗi rule truy ra ≥ 1 FR/NFR · luật trả thưởng có bảng ví dụ số | `/specify --module=<MÃ>` |
| 2→3 | DESIGN 9 section, 0 `[DECISION NEEDED]` · `§Lệnh chuẩn` có `build/test/lint/typecheck` | `/plan` |
| 3→4 | mọi FR `Must` map ≥ 1 task · TC01..TC10 có task phủ · dependency acyclic · BACKLOG đúng 7 cột | sửa Phase 3, chạy lại cổng tối đa 2 lần |

Cổng fail ghi vào `pipeline-status.md` trước khi kết thúc lượt.

## STOP #1 — chốt spec

Sửa một câu trong `FUNCTIONAL.md` ở Phase 1 tốn một lượt; sửa sau Phase 4 tốn cả epic — và với luật trả
thưởng, tốn cả golden suite. In khối STOP #1 ([references/output-templates.md](references/output-templates.md))
rồi dừng.

## Phase 4-7: build theo dependency epic

Thứ tự lấy từ `tasks/BACKLOG.md §Dependency`, không theo số task. Mỗi epic đúng một lệnh:
`/pipeline --epic=<E_n>`. Trước khi dispatch: `Depends` của epic đã xong; chưa xong ⇒ epic `Chờ`.

| Kết quả `/pipeline` | Quyết định |
|---|---|
| verdict PASS, 0 `CRITICAL` | sang epic kế |
| `/verify` WARN ở epic nền (có epic khác phụ thuộc) | xử như FAIL: dừng, sinh task sửa |
| `/verify` WARN ở epic lá | ghi vào mục nợ của báo cáo cuối, sang epic kế |
| `/verify` FAIL hoặc `/review` có `CRITICAL` | dừng vòng lặp, sinh task sửa `PENDING` cùng epic, làm **trước** epic phụ thuộc |
| còn task `P0` `BLOCKED` | dừng, ghi mục Blocked kèm ai gỡ |

CRITICAL chặn epic vì epic sau kế thừa vi phạm R chứ không kế thừa test đỏ: một CRITICAL R5 (settlement
chạy hai lần) ở epic ledger không biến mất khi bàn chơi, xếp hạng, tổng kết xây tiếp lên — nó nhân
thành mọi con số sai trên mọi màn hình.

**Cap**: tối đa 3 vòng sửa mỗi epic, 2 lần chạy lại một cổng; mỗi lượt đổi ít nhất một biến. Chạm cap
⇒ task còn lại `BLOCKED`, epic vào mục Blocked, **phát báo cáo** — không quay vòng im lặng.

## STOP #2 — dữ liệu và credential bên ngoài

Ranh giới của tự động hoá: có những thứ model không được tự quyết hay tự tạo. Trước khi dispatch epic
cần chúng, kiểm sự tồn tại (kiểm tên biến, không in giá trị):

| Cần cho | Kiểm | Vì sao không tự sinh |
|---|---|---|
| Mọi epic có `test-integration` | DB Postgres cho test có thật (local hoặc project test), biến DB URL có trong `.env` local | race và trigger ledger chỉ kiểm được trên Postgres thật; thay bằng mock là cổng xanh giả |
| Epic đăng nhập | biến hash mật khẩu chung + session secret có trong `.env` local | mật khẩu cả team dùng là quyết định của chủ dự án; secret model tự sinh nằm lại trong transcript |
| Epic realtime (chạy thật, không chỉ fake) | project realtime + URL + key trong `.env` local | tạo project là quyết định hạ tầng và chi phí; test vẫn chạy với fake publisher |
| Epic game engine | công thức trả thưởng, mệnh giá, trần cược không còn `[ASSUMED]` — riêng `--autonomous`: build tiếp trên giả định, nhưng giả định phải có ở `OVERVIEW §9` và đứng đầu mục "Cần quyết định" của report | golden test là contract của luật; golden viết trên giả định thì xanh mà sai số xu, nên chủ dự án phải thấy nó trước khi chơi thật |
| Epic UI âm thanh/animation | file âm thanh, hình, animation có giấy phép dùng | bản quyền; model không tự tải asset từ internet |

Thiếu ⇒ task phụ thuộc trực tiếp sang `BLOCKED` (lý do vào `## Notes`), phần còn lại của epic vẫn build
được (schema, interface, fake publisher, test bằng golden). Khối in ra khi dừng: output-templates.

## Bước T — đóng backlog trước khi kết thúc lượt

Ở **mọi** đường ra: STOP, cổng fail, chạm cap, hết epic, hết context.

```bash
grep -nE '^\s*\|\s*T-[0-9]+[^|]*\|\s*(IN_PROGRESS|RUNNING)' tasks/BACKLOG.md
```

Mỗi dòng còn lại về terminal theo bằng chứng (commit + `/verify` ⇒ `DONE`; blocker ghi Notes ⇒
`BLOCKED`; chưa bắt đầu ⇒ `PENDING`). Rồi ghi `pipeline-status.md` đúng schema của `/pipeline`.

## Báo cáo cuối

Luôn phát, kể cả khi dừng vì cổng fail. Mọi con số đếm từ `tasks/BACKLOG.md` và verdict thật · epic phụ
thuộc epic `Blocked` ghi `Chờ`, không ghi `Xong` · mỗi dòng `Blocked` nêu lý do **và ai gỡ**. Mẫu:
[references/output-templates.md](references/output-templates.md).

## Anti-Patterns

- **Chạy `spec-to-backlog` rồi coi backlog là đã chốt.** Tối thiểu đọc lại `FUNCTIONAL.md` và mọi task
  của epic game engine, betting + settlement + ledger, quyền host — ba chỗ quyết định số xu của mọi người.
- **Bỏ STOP #1 vì "yêu cầu rõ rồi".** Non-negotiable đang ở trạng thái đề xuất; chủ dự án chưa nói có.
  Tài liệu thiết kế còn có thể tự mâu thuẫn ở chính luật trả thưởng.
- **Tự đặt mật khẩu chung hay tạo project hạ tầng "cho đỡ chờ".** Đó là quyết định và chi phí của chủ
  dự án; secret model tự sinh đã nằm trong transcript.
- **Build bàn chơi và animation trước engine + ledger vì "demo cho đẹp".** UI không có kết quả server
  sẽ tự tính số dư — R2 bị vi phạm từ đầu và phải viết lại.
- **Coi WARN của `/verify` là qua cổng epic nền.** WARN ở nền là nợ mọi epic sau kế thừa.
- **Đánh epic xong khi task `DONE` hết nhưng chưa `/review`.** Task DONE nói code chạy; review nói code
  không vi phạm R1–R12.
