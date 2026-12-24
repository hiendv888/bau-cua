---
name: review
description: "Phase 6 — review code Bầu Cua Team theo 6 trục, read-only: spec compliance, non-negotiable R1–R12, toàn vẹn game (xúc xắc CSPRNG, state machine lượt, settlement một lần, idempotency, race), ledger + nhất quán dữ liệu, bảo mật (đăng nhập chung, cookie ký, quyền host, CSRF, XSS nickname, realtime), chất lượng code + web. Sinh report CRITICAL/MAJOR/MINOR có file:line và kịch bản hỏng. Dùng khi user nói 'review code', 'review trước release', hoặc sau /verify."
user-invocable: true
disable-model-invocation: false
argument-hint: "[T-NNN | --module=LEDG | --full]"
allowed-tools: Read, Grep, Glob, Bash, Write, Agent
---

# Phase 6: REVIEW

Read-only với code — chỉ ghi đúng một file `tasks/reports/REVIEW-<scope>-<date>.md`. Với `--full` có
thể giao trục 1–2 cho subagent `spec-compliance-reviewer` và trục 4–5 cho `security-integrity-reviewer`
(`.claude/agents/`), chạy song song; tự làm trục 3 và 6 rồi hợp nhất.

## 6 trục review

### 1. Spec compliance
Mỗi FR trong scope: code có đúng câu EARS không, Given/When/Then có test phủ **đúng kịch bản** không,
có hành vi code làm mà spec không nói (scope creep) không. Luật trả thưởng trong code khớp bảng ví dụ
của `BR-*` từng con số.

### 2. Non-negotiable R1–R12
Đi từng rule, không chỉ những rule hook/scan bắt được. Rule mà máy không bắt được thì soi kỹ nhất:

- **R1** — có đường nào kết quả xúc xắc đến từ request, được sinh trước khi lượt `LOCKED`, hay được
  sinh lại khi host bấm lắc lần hai? Có API nào sửa kết quả không?
- **R2** — client có tự tính số dư, tiền thắng, xếp hạng; có đọc localStorage làm dữ liệu game không?
- **R4** — mệnh giá, trần, số dư, trạng thái `BETTING` kiểm ở server trong transaction, hay chỉ ở UI?
- **R5** — `LOCKED → SETTLED` là update có điều kiện? Unique ledger theo bet có thật trong migration?
- **R6** — idempotency key sinh một lần cho mỗi ý định cược và giữ nguyên khi retry?
- **R7** — mọi endpoint host đi qua policy chung đọc `game_sessions.host_player_id`? Có endpoint nào
  nhận `playerId`/role/cờ host từ client?
- **R8** — xới `FINISHED` còn đường nào nhận cược, mở lượt, đổi kết quả? `game_date` theo giờ Việt Nam?
- **R11** — client có ghi trạng thái qua realtime không? Broadcast có xảy ra trước commit không?
- **R12** — tạo/start/end xới, chuyển host, khoá/lắc lượt có audit event kèm actor không?

### 3. Toàn vẹn game
- Xúc xắc: CSPRNG, đúng 3 viên, 6 mặt đều nhau, chỉ module `game` sinh, chỉ `round` gọi.
- State machine: transition nào không có điều kiện trạng thái nguồn; lượt có thể kẹt `LOCKED` khi lỗi
  giữa chừng không; huỷ lượt hoàn cược đúng một lần không.
- Settlement một lần: hai request lắc đồng thời ra sao; retry sau timeout ra sao.
- Idempotency + race: cược đồng thời vượt số dư, cược sát lúc khoá, chuyển host song song với lắc — mỗi
  ca có cơ chế DB chặn **và** có test song song trên DB thật.

### 4. Ledger và nhất quán dữ liệu
`coin_transactions` chỉ INSERT (trigger thật, không chỉ quy ước); `session_players.balance` bằng tổng
ledger — có query đối soát và test assert nó; số dư không âm (CHECK + logic); mọi cột xu là số nguyên;
chỉ module `ledger` ghi hai bảng đó; xới `FINISHED` và tổng kết của nó không đổi sau khi chốt.

### 5. Bảo mật
Đăng nhập chung: hash, rate limit, so sánh an toàn. Cookie ký HMAC: verify, hạn, cờ `HttpOnly`/`Secure`/
`SameSite`. CSRF/`Origin` cho endpoint đổi trạng thái. Authz host ở server. Secret trong code, config,
bundle client, log, response lỗi. XSS từ nickname/avatar. Realtime chỉ mang snapshot công khai, client
không publish được.

### 6. Chất lượng code và web
Ranh giới module theo DESIGN §1 (ai sinh xúc xắc, ai ghi ledger, handler có mỏng không); tên khớp
DESIGN; lỗi nghiệp vụ có mã rõ; không code chết. Web: a11y bàn chơi (bàn phím, `aria-live`,
`prefers-reduced-motion`), mobile 360px, hiệu năng animation (60fps, không layout thrash), animation
kết thúc đúng kết quả server, âm thanh tắt được.

## Phân loại finding

| Mức | Nghĩa |
|---|---|
| **CRITICAL** | vi phạm R1–R12; số dư sai, trả thưởng hai lần, số dư âm; player thường làm được thao tác host hoặc giả danh player khác; secret lộ; XSS lưu trữ qua nickname |
| **MAJOR** | sai spec; thiếu nhánh lỗi; race có cơ chế chặn nhưng chưa có test song song; thiếu rate limit/timeout; golden thiếu case cho luật đã đổi; animation lệch kết quả server |
| **MINOR** | naming, duplicate nhỏ, thiếu comment ở chỗ khó, test đặt sai chỗ |

Mỗi finding: `file:line` thật · defect một câu · **kịch bản hỏng cụ thể** (input/tình huống → hậu
quả) · đề xuất sửa. Finding không nêu được kịch bản hỏng thì chưa phải finding — bỏ.

## Anti-Patterns

- **Review kiểu checklist.** "R7: OK" vô giá trị. Ghi đã đọc đường code nào và vì sao nó thoả.
- **Đẩy mọi thứ lên CRITICAL.** CRITICAL dành cho thứ làm sai số dư, trao quyền host sai người, hoặc
  lộ secret.
- **Review code mà không đọc spec.** Không có FR/BR thì chỉ biết code đẹp hay xấu, không biết số xu
  trả ra đúng hay sai.
- **Kết luận "không có race" bằng cách đọc code.** Đọc chỉ ra cơ chế; chỉ test song song trên DB thật
  chứng minh nó chạy. Không có test thì ghi MAJOR, kể cả khi cơ chế trông đúng.
- **Tin golden xanh là settlement an toàn.** Golden thuần không có DB, không có request trùng; soi riêng
  đường code transaction, lock và unique constraint.
- **Sửa code trong lúc review.** Read-only; fix đi qua `/implement` hoặc `/bugfix`.
