# Bầu Cua Team

> **Trạng thái: spec chốt 2026-12-24.** Giả định A1–A15 đã chốt (chủ dự án uỷ quyền tự quyết, INPUT
> 2026-12-24) — ở `specs/OVERVIEW.md §9`; đổi thì sửa ở đó rồi chạy `/specify --revise`.

Web game Bầu Cua Tôm Cá cho team chơi vui, dùng **xu ảo** (không nạp/rút, không quy đổi tiền thật).
Cả team đăng nhập bằng một tài khoản chung → mỗi người chọn nickname + avatar → host mở xới trong
ngày → mỗi người có 100 xu → host mở lượt, mọi người đặt cược 1/2/5/10 xu vào 6 con vật → host khoá
cược → **server** lắc 3 xúc xắc và trả thưởng → hết ngày host kết thúc xới, có tổng kết. Nguồn:
`docs/Thiết kế game Bầu Cua.pdf`.

## Nguồn chân lý

1. `docs/` — tài liệu yêu cầu chủ dự án cung cấp. Read-only (deny trong `.claude/settings.json`).
2. `specs/INPUT.md` — yêu cầu đưa qua hội thoại, ghi **nguyên văn** kèm ngày, chỉ append.
3. `specs/` — SRS + DESIGN sinh từ hai nguồn trên. Code và task trace vào đây, không trace vào docs.

Hai nguồn mâu thuẫn: bản mới hơn thắng, và chỗ mâu thuẫn được ghi ra ở `specs/FUNCTIONAL.md`.

## Định vị kiến trúc

```
Login chung · chọn nickname ─┐
Lobby xới hôm nay            ├─► /api ─► Game core ─────────────────► PostgreSQL
Bàn chơi (đặt cược, lắc)     │          (luật cược, xúc xắc CSPRNG,    (session_players, bets,
Tổng kết · lịch sử           ┘           settlement, ledger)           coin_transactions)
        ▲                                        │ sau commit
        └──── snapshot công khai ◄── Supabase Realtime Broadcast  (mất kết nối → polling)
```

Đọc từ trái sang: client chỉ gửi lệnh; **server** quyết định xúc xắc, số dư và trạng thái lượt; realtime
chỉ đẩy snapshot đã commit, không phải nơi ghi trạng thái.

## Non-negotiable

Sau khi chốt, đây là contract của sản phẩm: vi phạm là defect, không phải style issue.
`specs/BOUNDARIES.md` ánh xạ từng rule thành NEVER/ALWAYS/ASK và pattern boundary scan.

- **R1 — Server lắc xúc xắc.** 3 viên do server sinh bằng CSPRNG (`crypto.randomInt`), ghi vào lượt
  trong cùng transaction với settlement. Client không gửi kết quả; không có API sửa kết quả.
- **R2 — Server giữ số dư.** Client không tự tính số dư, tiền thắng, xếp hạng; localStorage không là
  nguồn dữ liệu game. Refresh hay mất mạng không làm đổi số dư.
- **R3 — Ledger bất biến.** Mọi biến động xu là một dòng `coin_transactions` (chỉ INSERT, trigger chặn
  UPDATE/DELETE). `session_players.balance` luôn bằng tổng ledger của người đó trong xới.
- **R4 — Luật cược áp ở server.** Mỗi lần cược ∈ {1, 2, 5, 10} xu; tổng cược một người trong một lượt
  ≤ trần cấu hình; không cược quá số dư; số dư không bao giờ âm; chỉ đặt/huỷ khi lượt `BETTING`.
- **R5 — Settlement đúng một lần.** Lượt chuyển `LOCKED → SETTLED` đúng một lần (update có điều kiện +
  unique ledger theo bet); gọi lắc trùng trả lại kết quả đã có, không trả thưởng lần hai.
- **R6 — Chống request trùng.** Đặt cược mang idempotency key; double-click hay retry không tạo cược
  thứ hai.
- **R7 — Quyền host kiểm ở server.** Actor lấy từ session cookie đã ký; host lấy từ
  `game_sessions.host_player_id`; không tin `playerId`, role hay cờ host từ client.
- **R8 — Xới theo ngày, đã kết thúc là bất biến.** Mỗi ngày (giờ `Asia/Ho_Chi_Minh`) một xới; xới mới
  khởi tạo 100 xu/người ở `session_players`, không reset bảng `players`; xới `FINISHED` không nhận
  cược, không mở lượt, không sửa kết quả.
- **R9 — Xu ảo, không tiền thật.** Không nạp/rút/quy đổi/thanh toán, không tích hợp cổng thanh toán;
  UI ghi rõ "xu ảo, chơi cho vui".
- **R10 — Secret không hardcode, không log, không trả ra API.** Mật khẩu chung (dạng hash), session
  secret, DB URL, Supabase service key đọc từ env qua module config server-only.
- **R11 — Realtime chỉ là kênh thông báo.** Broadcast chỉ mang snapshot công khai của bàn (không
  cookie, không PIN, không secret); client không ghi trạng thái qua realtime; mất realtime vẫn chơi
  đúng nhờ polling.
- **R12 — Audit thao tác quản trị xới.** Tạo/start/end xới, chuyển/nhận host, khoá/lắc lượt có log sự
  kiện; chuyển host lưu bảng `host_transfers`. Log không chứa mật khẩu, PIN, cookie.

## Module code

Trong scope: `AUTH` đăng nhập chung, session cookie · `PLAY` nickname, avatar, PIN · `SESS` xới theo
ngày, host · `ROUND` vòng đời lượt, xúc xắc · `BET` đặt/huỷ cược · `LEDG` ledger, settlement, số dư ·
`RT` realtime, presence · `STAT` xếp hạng, tổng kết, lịch sử · `UI` giao diện, hiệu ứng, âm thanh,
responsive · `SEC` bảo mật · `OPS` vận hành, CI/CD.
Ngoài scope MVP: `CHAT` chat/emoji (v1.1), `PAY` (không bao giờ — R9).

Danh sách chốt nằm ở `specs/OVERVIEW.md §5 Module`. Không dùng code ngoài danh sách đó.

## Layout dự án

```
bau-cua/
├── docs/                # nguồn yêu cầu — read-only
├── specs/               # INPUT · OVERVIEW · FUNCTIONAL · NON_FUNCTIONAL · TECHNICAL · BOUNDARIES · DESIGN
├── tasks/               # BACKLOG.md + T-NNN.<slug>.md + reports/
├── app/ components/     # Next.js 16 App Router: routes, route handler mỏng, UI
├── modules/             # domain: auth · player · game (luật, xúc xắc) · session · round · betting
│                        #         · ledger · realtime · stats
├── lib/ prisma/         # config, db, http, log, time · schema + migrations
├── public/              # icon, âm thanh tĩnh (nếu có)
├── tests/               # unit · integration · golden · e2e
└── .claude/             # skills · hooks · agents · workflows
```

## Convention

- Traceability ID: `FR-{MODULE}-{NNN}`, `NFR-{TYPE}-{NNN}`, `BR-{MODULE}-{NNN}`.
- Task file `tasks/T-NNN.<slug>.md` có dòng `Implements: FR-...`; file code/test mang comment
  `Implements: FR-...` ở đầu file hoặc trên class/hàm public.
- Lệnh build/test/lint **không hard-code trong skill**. Nguồn duy nhất: bảng `specs/TECHNICAL.md
  §Lệnh chuẩn`. Pattern boundary scan: bảng `specs/BOUNDARIES.md §Boundary scan`.
- Commit message một dòng, chứa `T-NNN` và `Implements: FR-...`.
- Voice tài liệu: senior solution architect Việt Nam — tiếng Việt có dấu, technical term giữ English.
  Không marketing adjective, bold tiết kiệm, không emoji decorator. (Emoji trong UI game — avatar,
  danh hiệu — là nội dung sản phẩm, không thuộc quy tắc này.)

## Ràng buộc code do hook enforce

Hook `guard-secrets-pii` (PreToolUse) chặn write (exit 2) vào file nguồn ngoài thư mục test/fixture
khi phần text thêm vào:

- chứa secret dạng literal: key cloud/Supabase, private key, hoặc gán `apiKey|secret|password|token`
  bằng chuỗi dài không phải placeholder (R10);
- gọi log (`console.*`, `logger.*`, `log.*`…) với biến mang thông tin xác thực: `password`, `pin`,
  `token`, `cookie`, `secret`, `authorization`, `req.body`… (R10, R12).

Đây là quy tắc viết code, không phải gợi ý. Bị chặn thì file chưa hề thay đổi — sửa cách viết rồi ghi
lại. Các rule còn lại do `/verify` (boundary scan) và `/review` kiểm.

## Vòng đời làm việc

`/specify` → `/plan` → `/tasks` → `/implement` → `/verify` → `/review`. `/pipeline` chạy tự động Phase
4→7 trên backlog; `/autopilot` bọc toàn tuyến từ yêu cầu ra code; `/resume` dựng lại trạng thái khi
phiên đứt. Bug lọt ra ngoài vòng này sửa bằng `/bugfix` — regression test fail trước, sửa code chứ
không sửa test. Chi tiết bộ công cụ: `.claude/README.md`.

## Git, CI/CD, deploy

Repo `git@github.com:hiendv888/bau-cua.git`, nhánh `main`. Production: Vercel project `bau-cua` (team
hiendv888s-projects, function region `sin1`) + Supabase qua Vercel Marketplace (region `ap-southeast-1`),
env Postgres/Supabase do integration quản lý. Build `vercel-build` = `prisma migrate deploy` + `next build` +
quét bundle. Push `main` = deploy production. URL: https://bau-cua-two.vercel.app. Mật khẩu chung production
khác mật khẩu mẫu trong DOC (repo public) — đổi bằng `npm run hash-password` rồi cập nhật env
`SHARED_LOGIN_PASSWORD_HASH` trên Vercel và redeploy.
