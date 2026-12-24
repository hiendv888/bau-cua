---
name: verify
description: "Phase 5 — cổng chất lượng Bầu Cua Team, read-only: build, lint + typecheck, test + coverage, golden test luật trả thưởng, boundary scan theo specs/BOUNDARIES.md, traceability FR-ID, e2e smoke. Phát verdict PASS/WARN/FAIL. Dùng khi user nói 'verify', 'chạy cổng chất lượng', hoặc sau khi implement xong task."
user-invocable: true
disable-model-invocation: false
argument-hint: "[T-NNN | --module=LEDG | --full]"
allowed-tools: Read, Grep, Glob, Bash
---

# Phase 5: VERIFY

Read-only gate. Skill này **không sửa code** — nó phát verdict. Sửa là việc của `/implement`,
`/bugfix`, hoặc vòng auto-fix của `/pipeline`.

Mọi lệnh lấy từ `specs/TECHNICAL.md §Lệnh chuẩn` theo tên; pattern scan lấy từ `specs/BOUNDARIES.md
§Boundary scan`. Skill này không chứa lệnh của stack nào. Ô lệnh còn `TBD` ⇒ check đó FAIL (không
phải SKIPPED): thiếu lệnh nghĩa là không ai kiểm được, và đó là lỗi của Phase 2.

## 7 check

Chạy theo thứ tự; check không chạy được thì ghi `SKIPPED` kèm lý do — chỉ check 4 và 7 được phép
SKIPPED, và chỉ với lý do nêu ở từng check.

### 1. Build
Lệnh `build`. FAIL → dừng luôn, các check sau ghi `KHÔNG CHẠY — build FAIL`.

### 2. Lint + typecheck
Lệnh `lint` và `typecheck`. Lỗi = FAIL. Warning không chặn, ghi số lượng.

### 3. Test + coverage
Lệnh `test`, `test-integration`, rồi `coverage`. `test-integration` chạy trên DB thật và gồm test race
— không dựng được DB thì check 3 FAIL, không SKIPPED: race của ledger chỉ kiểm được ở đó. Ngưỡng ở
`specs/NON_FUNCTIONAL.md §Ngưỡng cổng chất lượng`; không có thì mặc định 80% line cho module lõi
`game`, `betting`, `round`, `ledger`. Test đỏ = FAIL; coverage dưới ngưỡng = WARN.

### 4. Golden test luật trả thưởng
Lệnh `golden`. Mọi case dưới thư mục golden phải pass; báo số case và tên case đỏ:
`golden: 23/24 (FAIL: payout-triple-same-animal)`. Thêm hai kiểm tra rẻ:

```bash
# case thiếu file bắt buộc
for d in <golden-dir>/*/; do for f in input.json expected.json; do
  [ -f "$d$f" ] || echo "THIẾU $f: $d"; done; done
# dòng ví dụ của BR-* luật trả thưởng/luật cược trong FUNCTIONAL mà không case nào phủ
```

SKIPPED chỉ khi chưa có code nào trong module `game`, `betting`, `ledger` (đầu E1). Có code ở một
trong ba module đó mà không có golden case nào = FAIL.

### 5. Boundary scan
Với từng dòng của `BOUNDARIES.md §Boundary scan`:

```bash
grep -rnE '<pattern>' <phạm vi> | grep -vE '<loại trừ>'
```

Bất kỳ hit nào = **FAIL**, không phải WARN. Ngoài bảng, luôn chạy thêm hai scan không phụ thuộc stack
(hook chỉ chặn lúc ghi, code có thể đã vào bằng đường khác — merge, copy tay):

```bash
grep -rnE 'sb_secret_|sbp_[a-f0-9]{40}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|postgres(ql)?://[^:/@ ]+:[^@ ]+@' \
  --exclude-dir={node_modules,.git,dist,build,.next,.venv,.claude,specs,docs,tasks} . \
  | grep -vE '@(localhost|127\.0\.0\.1)[:/]'                                  # R10
git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'    # .env bị commit
```

### 6. Traceability
Mọi `Implements: FR-...`/`BR-...` trong code/test trỏ tới ID có thật. Orphan = FAIL. FR `Must` chưa có
code = WARN (bình thường giữa Phase 4).

```bash
T="${TMPDIR:-/tmp}"
git grep -hoE '(FR|BR)-[A-Z]+-[0-9]{3}' -- ':!specs' ':!tasks' ':!docs' ':!.claude' | sort -u > "$T/code-ids.txt"
grep -ohE '(FR|BR)-[A-Z]+-[0-9]{3}' specs/FUNCTIONAL.md | sort -u > "$T/spec-ids.txt"
comm -23 "$T/code-ids.txt" "$T/spec-ids.txt"     # orphan — phải rỗng
```

### 7. E2E smoke
Lệnh `e2e` với hai browser context cho luồng TC01 (đăng nhập chung → nickname → cược → host khoá →
lắc → cả hai context thấy cùng kết quả và số dư) và TC05 (player thường gọi API host → 403).
SKIPPED chỉ khi môi trường chạy e2e không dựng được (ghi rõ thiếu gì).

## Verdict

| Verdict | Điều kiện |
|---|---|
| **PASS** | 1–6 pass (4 có thể SKIPPED theo đúng điều kiện), 7 pass hoặc SKIPPED có lý do |
| **WARN** | như PASS nhưng coverage dưới ngưỡng, hoặc có FR `Must` chưa implement |
| **FAIL** | bất kỳ check 1–6 fail, hoặc check 4 SKIPPED sai điều kiện |

Báo cáo: bảng 7 dòng (check · kết quả · chi tiết), verdict, và hành động cụ thể cho từng FAIL.
Không diễn giải FAIL thành "gần pass".

## Anti-Patterns

- **Ghi PASS cho check đã SKIPPED.** SKIPPED nói ta chưa biết, không nói là ổn.
- **Hạ boundary scan xuống WARN** vì "chỉ một chỗ". Một `Math.random()` trong module `game` là xúc
  xắc đoán được; một lệnh ghi `balance` ngoài module `ledger` là số dư không còn bằng tổng ledger; một
  `console.log(req.body)` ở route đăng nhập là mật khẩu chung nằm trong log.
- **Thêm path vào cột loại trừ để scan xanh.** Đó là sửa cổng thay vì sửa code; ngoại lệ thật đi qua
  `BOUNDARIES.md §Ngoại lệ đã duyệt` có người duyệt.
- **Coi golden test xanh là settlement đúng.** Golden là hàm thuần: nó chứng minh công thức khớp
  fixture, không nói gì về trả thưởng hai lần hay race — phần đó nằm ở `test-integration`. Đừng viết
  verdict vượt quá cái check đo được.
- **Chạy integration trên SQLite hay DB mock "cho nhanh".** Lock, trigger chặn UPDATE/DELETE ledger và
  CHECK constraint không giống Postgres; test xanh ở đó không chứng minh gì cho production.
- **Chạy verify rồi tự sửa code luôn.** Trộn verify với fix làm mất tín hiệu cổng.
