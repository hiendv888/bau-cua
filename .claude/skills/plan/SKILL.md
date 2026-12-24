---
name: plan
description: "Phase 2 — thiết kế kiến trúc Bầu Cua Team từ specs/ và ghi specs/DESIGN.md đủ 9 section: kiến trúc + ranh giới module, data model + ERD, state machine xới và lượt, game engine (luật cược, xúc xắc CSPRNG, trả thưởng), betting + settlement + ledger, realtime + presence, API + auth, frontend, error handling + vận hành. Chốt stack còn [DECISION NEEDED] và điền §Lệnh chuẩn. Dùng khi user nói 'thiết kế kiến trúc', 'plan', hoặc sau khi /specify pass cổng."
user-invocable: true
disable-model-invocation: true
argument-hint: "[--section=1..9] [--revise]"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write, AskUserQuestion
---

# Phase 2: PLAN

<HARD-GATE>
Điều kiện vào: `specs/FUNCTIONAL.md`, `NON_FUNCTIONAL.md`, `TECHNICAL.md`, `BOUNDARIES.md` tồn tại,
đã populate, không còn `[NEEDS CLARIFICATION]`, và `CLAUDE.md` không còn `[ĐỀ XUẤT]` ở non-negotiable.
Thiếu → STOP, chạy `/specify`.
Điều kiện ra: `specs/DESIGN.md` đủ 9 section, không section nào `pending`, không còn
`[DECISION NEEDED]`; `specs/TECHNICAL.md §Lệnh chuẩn` không còn ô `TBD` cho `build`, `test`, `lint`,
`typecheck`. KHÔNG gọi `/tasks` hay viết code khi chưa đạt.
</HARD-GATE>

## Chốt stack trước khi viết section

Ô nào trong `TECHNICAL.md §1` còn `[DECISION NEEDED]`: đề xuất 2 phương án + tiêu chí chọn (đội ngũ
quen gì; Postgres có transaction + row lock + trigger cho ledger; realtime nhiều người không tự dựng
server WebSocket; serverless và connection pool; chi phí free tier hosting + DB) rồi hỏi chủ dự án.
Chốt xong mới ghi `§Lệnh chuẩn` — lệnh bịa trước khi có stack sẽ làm `/verify` báo xanh giả.

## 9 section bắt buộc của DESIGN.md

### 1. Kiến trúc tổng thể và ranh giới module
Mermaid flowchart các thành phần (web, route handler, module domain, PostgreSQL, realtime). Bảng module:
được phép gọi module nào, cấm gọi module nào. Chốt ngay ba quyền sở hữu:
- **chỉ module `game` sinh xúc xắc** (CSPRNG), và chỉ module `round` gọi nó, đúng một lần cho mỗi lượt;
- **chỉ module `ledger` ghi `coin_transactions` và `session_players.balance`** — `betting`, `round`,
  `session` cần đổi số dư thì gọi interface của `ledger`, không viết SQL vào hai bảng đó;
- **route handler mỏng**: parse input, lấy actor từ cookie, gọi một hàm của module, map lỗi → HTTP.
  Không có luật cược, kiểm quyền host hay transaction nào nằm trong handler.

Module `realtime` chỉ publish snapshot sau khi transaction của module chủ đã commit.

### 2. Data model và ERD
ERD Mermaid. Chốt rõ:
- `players` (nickname, avatar, PIN hash tuỳ chọn) sống qua nhiều ngày; `session_players` giữ số dư
  **theo xới** — xới mới khởi tạo 100 xu ở đây, không reset `players` (R8).
- `coin_transactions`: INSERT-only, trigger chặn UPDATE/DELETE trong migration (R3); có `balance_after`;
  loại giao dịch là tập đóng (cấp xu đầu xới, đặt cược, huỷ cược, trả thưởng, hoàn khi huỷ lượt…);
  unique `(bet_id, transaction_type)` để mỗi bet chỉ được trả thưởng một lần (R5).
- `session_players.balance`: CHECK `>= 0`; luôn bằng tổng ledger của người đó trong xới — cập nhật cùng
  transaction với dòng ledger, và có query đối soát.
- `bets`: CHECK mệnh giá thuộc tập cho phép; unique idempotency key theo `(round_id, player_id, key)` (R6).
- `game_sessions.game_date` unique, tính theo `Asia/Ho_Chi_Minh`; `game_rounds` unique
  `(session_id, round_number)`; `host_transfers` và bảng audit sự kiện (R12).
- Kiểu số nguyên cho mọi cột xu. Index cho truy vấn bàn chơi (lượt hiện tại của xới, cược theo lượt)
  và cho thống kê theo ngày.

### 3. State machine
Mermaid `stateDiagram-v2` cho (a) xới: `WAITING → ACTIVE → FINISHED`; (b) lượt: `BETTING → LOCKED →
SETTLED`, nhánh `CANCELLED` từ `BETTING`/`LOCKED`. Mỗi transition ghi: trigger, ai được kích hoạt (host
kiểm từ DB), điều kiện (update có điều kiện trên trạng thái nguồn), tác động lên ledger (trừ khi cược,
trả thưởng khi settle, hoàn khi huỷ), audit event. Chốt các ca biên: kết thúc xới khi lượt còn mở; qua
00:00 khi lượt đang `BETTING`; host chuyển quyền giữa lượt; host offline. `FINISHED` không có cạnh đi ra.

### 4. Game engine
Luật cược và công thức trả thưởng là **hàm thuần** (input: cược + 3 mặt + cấu hình luật → output: kết
quả từng bet, net từng người, lãi/lỗ nhà cái), trace tới `BR-*`; đây là thứ golden test kiểm. CSPRNG nào
(`crypto.randomInt(0, 6)` ×3), inject qua interface để test xác định. Thời điểm sinh: **sau** khi lượt
`LOCKED`, không có kết quả nào tồn tại trong lúc `BETTING` để dò. Vì sao client không ảnh hưởng được
kết quả; lưu gì để audit (3 mặt, thời điểm, actor kích hoạt).

### 5. Betting, settlement và ledger
Transaction boundary của từng thao tác: đặt cược (kiểm trạng thái lượt + mệnh giá + trần + số dư, trừ
xu, ghi ledger, tạo bet — một transaction); huỷ cược; lắc + settlement (sinh xúc xắc, ghi lượt, trả
thưởng, `LOCKED → SETTLED` — một transaction, R1, R5). Chiến lược lock: update có điều kiện
`WHERE balance >= :amount` hay `SELECT … FOR UPDATE` trên hàng nào, thứ tự lock để tránh deadlock.
Idempotency: key sinh ở client cho mỗi ý định cược, giữ nguyên khi retry; request trùng trả lại cược cũ.
Bảng race phải xử lý: N cược đồng thời vượt số dư · cược đến cùng lúc host khoá · hai request lắc ·
chuyển host song song với lắc · kết thúc xới khi lượt `LOCKED` — mỗi dòng ghi cơ chế DB chặn nó.

### 6. Realtime và presence
Snapshot công khai của bàn (trạng thái xới/lượt, tổng cược theo con, số dư và xếp hạng, kết quả lượt
cuối) có `version` tăng đơn điệu; client bỏ snapshot cũ hơn bản đang giữ. Broadcast từ server sau commit
(R11); client chỉ subscribe, mọi lệnh đi qua API. Danh sách event và payload — không cookie, PIN, hash,
secret. Polling fallback: chu kỳ, endpoint, điều kiện chuyển qua lại. Presence (ai đang online) chỉ để
hiển thị, không dùng làm điều kiện quyền hay settlement.

### 7. API surface và auth
Bảng endpoint (method, path, actor, quyền host?, rate limit, idempotency key, mã lỗi). Đăng nhập chung:
so hash mật khẩu từ env, rate limit theo IP; session cookie ký HMAC chứa player id, `HttpOnly`/`Secure`/
`SameSite`, thời hạn; PIN cá nhân nếu có. Actor resolution và kiểm quyền host là **policy chung** dùng
lại ở mọi endpoint host, đọc `game_sessions.host_player_id` trong transaction của thao tác (R7) — không
viết tay từng handler. CSRF: `SameSite` + kiểm `Origin`. Bảng mã lỗi nghiệp vụ (lượt không ở
`BETTING`, không đủ xu, mệnh giá không hợp lệ, vượt trần, không phải host, xới đã kết thúc…).

### 8. Frontend
Màn hình (đăng nhập, chọn nickname/avatar, lobby xới hôm nay, bàn chơi, tổng kết, lịch sử) và component
chính. State: snapshot từ server là nguồn duy nhất — client không tự tính số dư (R2). Animation lắc chạy
**sau** khi nhận kết quả đã commit và kết thúc đúng 3 mặt đó; perf budget (60fps mobile, kích thước
bundle animation). Âm thanh: bật/tắt, không tự phát trước tương tác. Responsive mobile-first; a11y
(`prefers-reduced-motion`, cược bằng bàn phím, `aria-live` cho kết quả); nickname render đã escape.

### 9. Error handling, quan sát và vận hành
Bảng: lỗi → phát hiện ở đâu → hành vi hệ thống → user thấy gì → ledger có đổi không → alert không.
Logging: field được log (event, playerId, sessionId, roundId, betId, mã lỗi) và field cấm (mật khẩu,
PIN, cookie, token, request body). Audit event cho thao tác quản trị xới (R12). Query đối soát ledger và
ai chạy nó. Topology deploy, migration khi build, backup và khôi phục DB, danh sách biến env (tên, không
giá trị) và nơi cấu hình.

## Quy tắc thiết kế

- Mọi quyết định ghi **lý do và phương án đã loại**, không chỉ kết luận.
- Mỗi section trace ngược tới FR/NFR. Section không phục vụ requirement nào ⇒ over-engineering.
- Diagram bằng Mermaid, không ASCII art.
- Chưa quyết được: `[DECISION NEEDED]` + 2 phương án + tiêu chí, không im lặng chọn bừa.

## Anti-Patterns

- **Lắc và settlement là hai request tách rời.** Giữa hai bước lượt có kết quả mà chưa trả thưởng; lỗi
  ở giữa để lại lượt kẹt, và retry dễ lắc lại ra bộ mặt khác (R1, R5). Một transaction.
- **`UPDATE session_players SET balance = balance - :x` rải trong module cược.** Số dư lệch khỏi ledger
  ở lần đầu có lỗi giữa chừng, và không còn dấu vết để đối soát. Chỉ module `ledger` ghi, cùng dòng
  ledger, cùng transaction (R3).
- **Check-then-act cho số dư.** `SELECT balance` rồi `UPDATE` là hai người cược đồng thời cùng thấy đủ
  xu. Update có điều kiện hoặc row lock, kèm CHECK `>= 0` làm lưới cuối.
- **Realtime làm nguồn sự thật.** Client ghi trạng thái qua channel, hoặc server broadcast trước commit
  rồi rollback: mọi người thấy một kết quả không tồn tại trong DB (R11).
- **Kiểm quyền host ở UI bằng cách ẩn nút.** API vẫn nhận lệnh từ bất kỳ player nào (R7).
- **`game_date` lấy từ ngày UTC.** Từ 00:00 đến 07:00 giờ Việt Nam, xới "hôm nay" là xới hôm qua.
- **Thiết kế chat, nạp xu hay ví "cho sau này".** `CHAT` là v1.1, nạp/rút không bao giờ (R9); dựng
  trước là thêm bề mặt tấn công vào ledger mà không có requirement.
