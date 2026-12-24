---
name: implement
description: "Phase 4 — implement một task Bầu Cua Team theo TDD: đọc T-NNN, viết test trước và chạy đỏ, viết code, chạy test xanh, /verify, cập nhật BACKLOG + task file, commit mang T-NNN. Task chạm luật cược/settlement dùng golden case thuần, task chạm betting/ledger có test race trên DB thật, task chạm API host có test hai player. Dùng khi user nói 'implement T-NNN', 'làm task tiếp theo', hoặc chỉ định một task file."
user-invocable: true
disable-model-invocation: false
argument-hint: "T-NNN | path/to/task.md | next"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write
---

# Phase 4: IMPLEMENT

<HARD-GATE>
1. Test phải được viết và **chạy fail** trước khi viết code sản xuất. Không có red thì green vô nghĩa.
2. Không sửa test để test pass. Test sai thì sửa test kèm lý do ghi vào task Notes; test đúng mà fail
   thì sửa code.
3. Task chỉ chuyển `DONE` khi: test pass + `/verify` pass + BACKLOG cập nhật + có commit mang `T-NNN`.
4. Không kết thúc lượt khi BACKLOG còn `IN_PROGRESS` (hook `gate-stop` chặn).
</HARD-GATE>

Lệnh trong skill này là **tên** trong bảng `specs/TECHNICAL.md §Lệnh chuẩn` (`test-one`, `test`,
`build`…). Đọc bảng đó trước; ô còn `TBD` ⇒ STOP, quay lại `/plan`.

## Quy trình

`next` ⇒ chọn task `PENDING` đầu tiên theo thứ tự dependency epic trong `tasks/BACKLOG.md` mà mọi
`Depends` đã `DONE`.

1. **Đọc task.** `tasks/T-NNN.*.md` toàn bộ + các FR-ID/BR-ID nó `Implements:` trong
   `specs/FUNCTIONAL.md` + section liên quan trong `specs/DESIGN.md`. Dependency chưa `DONE` → STOP, báo user.
2. **Đánh dấu `IN_PROGRESS`** trong `tasks/BACKLOG.md`, đúng ô Status.
3. **Viết test trước.**
   - Luật cược / trả thưởng / tổng kết → golden case ở đường dẫn `TECHNICAL.md §Golden test`
     (`input.json` + `expected.json`), hàm thuần, không DB, không mạng. `expected.json` viết từ bảng
     ví dụ của `BR-*`, tính tay — không chạy engine vừa viết để sinh ra.
   - Xúc xắc → inject nguồn ngẫu nhiên qua interface để test xác định; assert engine dùng CSPRNG ở
     production; thêm test thống kê nhẹ (6 mặt không lệch rõ rệt) nếu FR yêu cầu.
   - Betting / ledger / settlement → integration test trên DB thật (`test-integration`), gồm test race
     song song: N cược đồng thời vượt số dư, cùng idempotency key gửi hai lần, hai request lắc cùng
     lúc. Mọi test assert `balance = SUM(ledger)` và số dư không âm (R3, R4, R5, R6).
   - API host → test hai player: player thường gọi → 403, trạng thái và ledger không đổi (R7).
   - Realtime → unit test trên snapshot builder (không field bí mật, `version` tăng) + test polling
     fallback khi publisher rớt (R11).
   - Chạy test, xác nhận **fail đúng lý do mong đợi** — không phải fail vì compile/import error.
4. **Viết code.** Đúng module theo DESIGN. File mới mở đầu bằng comment `Implements: FR-...`.
5. **Chạy test** của task (`test-one`) → xanh, rồi `test` toàn bộ → không làm đỏ test cũ.
6. **Chạy `/verify`** cho scope của task.
7. **Cập nhật** BACKLOG (`DONE`) và task file (mục Resolution ngắn: đã làm gì, lệch gì so với plan,
   vì sao). Commit một dòng: `T-NNN <mô tả> — Implements: FR-...`.

## Ràng buộc code

Hook `guard-secrets-pii` chặn write cho hai dòng đầu; các dòng còn lại do `/verify` boundary scan và
`/review` bắt — không có nghĩa là được phép.

| Thay vì | Dùng |
|---|---|
| `console.log(req.body)`, log `password`/`pin`/cookie/token | log event + `playerId`, `sessionId`, `roundId`, `betId`, mã lỗi |
| `const sessionSecret = "..."`, DB URL trong source | đọc từ env qua module config server-only |
| `Math.random()` cho xúc xắc | `crypto.randomInt(0, 6)` chỉ trong module `game`, inject qua interface |
| đọc `dice`, `balance`, `playerId`, `isHost` từ request | xúc xắc server sinh; actor từ cookie đã ký; host từ `game_sessions.host_player_id` |
| `UPDATE session_players SET balance = …` trong handler hay module cược | gọi module `ledger`: INSERT `coin_transactions` + cập nhật balance trong cùng transaction |
| `SELECT balance` rồi `UPDATE` (check-then-act) | update có điều kiện `WHERE balance >= :amount` hoặc row lock `FOR UPDATE` |
| tạo cược mỗi lần request đến | idempotency key unique ở DB; key trùng trả lại cược cũ |
| lắc rồi settle bằng hai request | một transaction: sinh xúc xắc + ghi lượt + trả thưởng + `LOCKED → SETTLED` |
| broadcast trong transaction, hoặc từ client | publish snapshot từ server sau commit |
| `new Date().toISOString().slice(0, 10)` cho ngày xới | helper thời gian chung theo `Asia/Ho_Chi_Minh` |
| số thực cho xu | số nguyên |

## Ba thứ luôn phải nghĩ tới

1. **Nhánh thất bại trước nhánh thành công.** Cược khi lượt đã khoá, vượt số dư, mệnh giá sai, request
   trùng, host bấm lắc hai lần, mất realtime — mỗi cái có hành vi và mã lỗi tường minh. Không
   `catch {}` rỗng, không nuốt lỗi transaction rồi trả 200.
2. **Ai sở hữu sự thật.** Xúc xắc: module `game`, gọi từ `round`. Số dư: ledger. Quyền host:
   `game_sessions.host_player_id`. Client và realtime không sở hữu thứ nào trong ba thứ đó.
3. **Điều gì commit trước.** Kết quả xúc xắc + settlement commit trước khi broadcast, và trước khi
   client chạy animation. Trừ xu nằm cùng transaction tạo cược. Không có đường nào để client thấy một
   trạng thái chưa nằm trong DB.

## Anti-Patterns

- **Viết code trước, test sau "cho nhanh".** Với luật trả thưởng, test-after nghĩa là `expected.json`
  được chép từ output của engine — golden case đó chứng minh code bằng chính nó.
- **Mock DB khi test race hay ledger.** Race chỉ tồn tại ở DB thật với nhiều connection; mock thì chỉ
  chứng minh mock trả đúng.
- **"Tạo race" bằng `sleep` ngẫu nhiên.** Test chập chờn, sẽ bị skip trên CI. Bắn N request đồng thời
  qua nhiều connection rồi assert bất biến, không assert thứ tự.
- **Gom nhiều task vào một lượt** vì "chúng liên quan". Một task, một trạng thái BACKLOG, một verify,
  một commit.
- **Đánh `DONE` khi test xanh nhưng chưa `/verify`.** Test xanh không nói gì về boundary scan, golden
  coverage hay traceability.
- **Sửa non-negotiable trong `CLAUDE.md` hoặc nới hook để thôi bị chặn.** Cần ngoại lệ thật: dừng,
  trình bày với user, ghi `specs/BOUNDARIES.md §Ngoại lệ đã duyệt`, rồi mới làm.
