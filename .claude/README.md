# Bầu Cua Team — bộ công cụ Claude Code

Skill · workflow · hook · agent cho repo Bầu Cua Team. Framework SDD (vòng đời 6 pha, cổng chất lượng,
BACKLOG-driven control plane), **stack-agnostic** ở tầng skill: không skill nào hard-code lệnh
build/test — tất cả đọc từ `specs/TECHNICAL.md §Lệnh chuẩn`, pattern boundary scan đọc từ
`specs/BOUNDARIES.md §Boundary scan`.

## Cấu trúc

```
.claude/
├── settings.json        # wire hook + permission (deny sửa docs/)
├── skills/<name>/SKILL.md (+ templates/, references/)
├── agents/              # subagent: task-implementer, 2 reviewer
├── hooks/               # enforce non-negotiable ở tầng tool, không ở tầng tin tưởng model
└── workflows/*.wf.js    # orchestration đa agent — chỉ chạy khi user yêu cầu tường minh
```

## Skill

| Nhóm | Skill | Vai trò |
|---|---|---|
| Bootstrap | `using-bau-cua` | auto-load ở SessionStart, không user-invocable |
| Vòng đời | `/specify` | nguồn yêu cầu → SRS trong `specs/`, chốt R1–R12 + module code + luật trả thưởng (`BR-*`); template ở `specify/templates/` |
| | `/plan` | specs → `DESIGN.md` 9 section, chốt stack + `§Lệnh chuẩn` |
| | `/tasks` | DESIGN → `BACKLOG.md` + task file, epic E1..En |
| | `/implement` | TDD một task |
| | `/verify` | cổng 7 check, read-only, phát verdict |
| | `/review` | 6 trục, read-only với code |
| | `/bugfix` | regression test đỏ trước, sửa code không sửa test |
| Orchestration | `/autopilot` | toàn tuyến yêu cầu → code, 2 điểm dừng |
| | `/pipeline` | Phase 4→7 trên backlog, cổng giữa các pha |
| | `/resume` | dựng lại trạng thái sau compact/crash, đóng sổ task `IN_PROGRESS` |

## Ba loại test mà mọi skill đều đòi

| Loại | Áp cho | Đặc điểm |
|---|---|---|
| Golden luật trả thưởng | luật cược, settlement, tổng kết | `tests/golden/<case>/input.json` + `expected.json`; hàm thuần, không DB, không mạng; `expected.json` tính tay từ `BR-*` |
| Race trên DB thật | betting, ledger, settlement | cược song song vượt số dư, cùng idempotency key hai lần, lắc trùng; assert `balance = SUM(ledger)` |
| Hai player | API host, dữ liệu theo actor | player thường gọi API host → 403; cookie sai chữ ký → 401 |

## Hook

Hook chặn ở tầng tool nên đúng cả khi model quên rule. Tất cả **fail open**: lỗi parse, thiếu Python,
payload lạ đều exit 0.

| Hook | Sự kiện | Làm gì |
|---|---|---|
| `session-start` | SessionStart | inject bootstrap + phase SDD (0–3) + trạng thái backlog + pha pipeline cuối |
| `guard-secrets-pii` | PreToolUse Edit/Write | chặn secret literal (key Supabase/cloud, JWT, private key, DB URL kèm mật khẩu, gán `apiKey/secret/password/serviceRoleKey` bằng chuỗi dài) và lệnh log mang mật khẩu, PIN, cookie, token, secret, header Authorization, request body trong file nguồn (`.ts .tsx .js .py .java .kt .go .php .rb .cs .rs .vue .svelte`) |
| `gate-stop` | Stop | chặn kết thúc lượt khi BACKLOG còn task `IN_PROGRESS` |

Nickname, avatar và `sessionId` (id xới) **không** bị chặn khi log — chúng là nội dung game, không phải
thông tin xác thực.

Miễn trừ: thư mục `test/ tests/ __tests__/ spec/ e2e/ fixtures/ golden/ mocks/ docs/ specs/ tasks/
.claude/` và file `*.test.* *.spec.* *_test.py test_*.py`.

Hook chỉ active từ phiên Claude Code mở sau khi `settings.json` tồn tại. Tự test:

```bash
echo '{"tool_name":"Write","tool_input":{"file_path":"modules/auth/login.ts","content":"console.log(password)"}}' \
  | .claude/hooks/run-hook.cmd guard-secrets-pii; echo "exit=$?"   # kỳ vọng 2
echo '{"tool_name":"Write","tool_input":{"file_path":"modules/betting/place.ts","content":"log.info(\"bet.placed\", { roundId })"}}' \
  | .claude/hooks/run-hook.cmd guard-secrets-pii; echo "exit=$?"   # kỳ vọng 0
```

Hook theo domain (ví dụ chặn `Math.random` trong module `game`, chặn ghi `balance` ngoài module
`ledger`) **chưa có**: thêm sau khi `specs/BOUNDARIES.md` chốt — trước đó dùng boundary scan của `/verify`.

## Workflow

| Workflow | Dùng khi | args |
|---|---|---|
| `spec-to-backlog` | `specs/`, `tasks/` rỗng, muốn dựng SRS + DESIGN + backlog một nhát | `{}` |
| `implement-epic` | epic có ≥ 4 task độc lập về file | `{epic:"E4"}` hoặc `{tasks:[...]}` |

Chi tiết: `workflows/README.md`. Kiểm cú pháp sau khi sửa: `node --check` trên file `.wf.js` thô không
đáng tin (file có `export` + `return` top-level, Node có thể trả exit 0 kể cả khi file hỏng). Kiểm bằng
cách bỏ `export` và bọc trong async function:

```bash
for f in .claude/workflows/*.wf.js; do
  printf '(async function(){\n%s\n})' "$(sed 's/^export const meta/const meta/' "$f")" > /tmp/wf-check.js
  node --check /tmp/wf-check.js && echo "OK $f"
done
```

## Nguồn gốc

Port từ bộ khung SDD của repo `tarot-platform` (2026-12-24), giữ nguyên quy trình, định dạng BACKLOG,
cổng 7 check và cơ chế hook. Đổi phần domain: golden diễn giải LLM → golden luật trả thưởng; test
webhook thanh toán → test race ledger trên DB thật; owner check → quyền host + actor từ cookie ký; agent
`security-privacy-reviewer` → `security-integrity-reviewer`; danh sách biến cấm log từ PII sang thông
tin xác thực của game.

## Convention authoring

- Frontmatter bắt buộc: `name` (== tên thư mục), `description` (≥ 30 ký tự, quyết định khả năng discover).
- Frontmatter dùng `user-invocable` (chính tả của Claude Code), không phải `user-invokable`.
- Skill có cổng phải có khối `<HARD-GATE>...</HARD-GATE>` và mục `## Anti-Patterns`. Body ≤ 250 dòng;
  nội dung dài đẩy sang `references/`.
- Anti-Patterns nêu **cái bẫy cụ thể của domain này**, không phải lời khuyên chung chung.
- Voice: senior solution architect Việt Nam — tiếng Việt có dấu, technical term giữ English.

## Ranh giới

- `docs/` là nguồn yêu cầu — read-only (deny trong `settings.json`).
- Non-negotiable sống ở `CLAUDE.md`. Muốn ngoại lệ thì ghi `specs/BOUNDARIES.md §Ngoại lệ đã duyệt`
  có lý do và người duyệt, không nới hook.
