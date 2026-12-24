# Dispatch, hook và cách đọc kết quả implement

Chi tiết cho Phase 4 của `.claude/skills/pipeline/SKILL.md`.

## Chọn lô song song: phát hiện xung đột file trước khi fan out

Đọc `## Requirements` và `## Technical Constraints` của từng task, rút ra tập file/module task đó sẽ
chạm (`touches`). Hai task giao nhau ở bất kỳ đường dẫn nào ⇒ cả hai rời lô song song, chạy tuần tự.
Thà bảo thủ.

Trong Bầu Cua Team, các điểm hội tụ hay bị bỏ sót:

- **migration DB** — hai task cùng thêm migration là xung đột số thứ tự hoặc thứ tự áp dụng;
- **schema `session_players` / `bets` / `game_rounds` / `coin_transactions`** — gần như mọi task
  `BET`, `ROUND`, `LEDG`, `STAT` đều chạm;
- **module `ledger`** — điểm ghi số dư duy nhất; hai task cùng thêm loại giao dịch là ghi đè nhau;
- **middleware actor + policy host** — task thêm endpoint host thường thêm rule vào cùng một file;
- **định nghĩa snapshot và danh sách event realtime** — mỗi tính năng bàn chơi thêm một field;
- **route registry, file config chung, bảng mã lỗi** — mỗi module mới thêm một dòng;
- **golden case cùng nhóm luật** — hai task cùng đổi luật trả thưởng hoặc luật cược;
- **design system / layout bàn chơi** của frontend.

Vì sao phải tuần tự: mỗi subagent chạy trong worktree riêng, merge sau. Xung đột thấy được chỉ mất
thời gian; xung đột "sạch" nguy hiểm hơn — một nhánh ghi đè policy host của nhánh kia, test của mỗi
bên vẫn xanh, và endpoint mới mất kiểm quyền.

## Hook active và ảnh hưởng tới vòng retry

| Hook | Sự kiện | Hành vi khi trúng |
|---|---|---|
| `session-start` | SessionStart | inject bootstrap `using-bau-cua`, báo phase SDD, đếm trạng thái BACKLOG, pha cuối của `pipeline-status.md` |
| `guard-secrets-pii` | PreToolUse `Edit\|Write\|MultiEdit` | exit 2 — write bị TỪ CHỐI khi file nguồn ngoài test/fixture có secret literal hoặc log mật khẩu/PIN/cookie/token/request body |
| `gate-stop` | Stop | exit 2 — chặn kết thúc lượt khi BACKLOG còn `IN_PROGRESS`/`RUNNING`; fail-open với `stop_hook_active` |

Kế toán retry: PreToolUse chặn ⇒ file không đổi ⇒ test đỏ y hệt. Đó không phải một lượt retry.

## Vì sao đường tuần tự không đọc được STATUS

`/implement` chạy in-session và không phát dòng `STATUS:`. Chỉ subagent `task-implementer` có
contract `STATUS: DONE | NEEDS_CONTEXT | BLOCKED`. Đường tuần tự suy trạng thái từ ba tín hiệu phải
khớp nhau:

```bash
grep -nE "^\s*\|\s*T-NNN\s*\|" "${CLAUDE_PROJECT_DIR:-$PWD}/tasks/BACKLOG.md"   # ô Status
<lệnh test-one trong TECHNICAL §Lệnh chuẩn> <pattern của task>                   # test của task
git log --oneline -5 --grep='T-NNN'                                             # có commit thật chưa
git status --porcelain                                                          # còn dở dang gì
```

Ô `DONE` một mình không phải bằng chứng: lượt bị cắt giữa chừng vẫn để lại ô `DONE` với cây làm việc bẩn.

## Quy ước commit của Phase 4

- Đang ở nhánh mặc định ⇒ tạo `pipeline/<scope>-<date>` trước commit đầu tiên.
- Message một dòng, bắt buộc chứa `T-NNN` và `Implements: FR-...`, để `git log --grep='T-NNN'` tra
  ngược được từ backlog về commit.
