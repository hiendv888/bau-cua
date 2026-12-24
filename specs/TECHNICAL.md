# SRS — TECHNICAL

> Nguồn: DOC §7, §8, §9 · Cập nhật: 2026-12-24

## 1. Lựa chọn công nghệ

| Hạng mục | Lựa chọn | Lý do | Phương án đã loại |
|---|---|---|---|
| Frontend | Next.js 16 App Router + React 19 + TypeScript, Tailwind CSS 4, `motion` (Framer Motion) cho chuyển động | DOC §7.1; cùng stack với tarot-platform nên dùng lại config, CI, kinh nghiệm deploy | shadcn/ui (DOC §7.1): bàn chơi là UI tự vẽ, form ít — component tự viết nhẹ hơn; Lottie: cần file asset, CSS + motion đủ |
| State client | React state + một hook `useTableSnapshot` | Snapshot server là nguồn duy nhất; không cần store toàn cục | Zustand (DOC §7.1): một nguồn snapshot không cần thêm thư viện |
| Backend/API | Next.js Route Handler (`app/api/**`), domain ở `modules/**` | DOC §7 "monolith, không microservices" | Server Actions cho lệnh game: khó gắn idempotency key/mã lỗi chuẩn, khó test HTTP |
| Database | PostgreSQL 16 (Supabase), Prisma 7 + `@prisma/adapter-pg`; SQL thô cho lock/conditional update/trigger | DOC §7.1; transaction + `SELECT … FOR UPDATE` + CHECK + trigger cho ledger | Supabase JS client ghi DB: phải mở RLS cho client, trái R2 |
| Realtime | Supabase Realtime Broadcast: server gửi qua REST `/realtime/v1/api/broadcast`, client subscribe bằng `@supabase/supabase-js` | DOC §7.1; serverless không giữ được WebSocket | Postgres Changes: lộ bảng ra client, cần RLS; SSE/WebSocket tự host: Vercel không giữ kết nối lâu |
| Auth | Credential chung trong env (username + hash scrypt), cookie ký HMAC-SHA256 (Web Crypto) | DOC §6.1; không cần thư viện auth | NextAuth/Supabase Auth: định danh cá nhân, ngoài nhu cầu |
| Xúc xắc | `node:crypto.randomInt(0, 6)` | DOC §7.3, R1 | `Math.random` — cấm |
| Test | Vitest (unit · integration · golden), Playwright + axe-core (e2e) | Cùng tarot-platform | Jest |
| Hosting/deploy | Vercel (Node 22) + Supabase Free | DOC §7 | VPS tự vận hành |

## 2. Cấu trúc thư mục

```
app/
  (auth)/dang-nhap/            trang đăng nhập chung
  page.tsx                     lobby
  xoi/                         bàn chơi
  tong-ket/[id]/  lich-su/     tổng kết, lịch sử
  api/                         route handler mỏng: parse → gọi module → map lỗi
components/
  ui/                          nút, dialog, toast, sheet
  game/                        Board, AnimalTile, DiceBowl, Die, PlayerRing, ChipBar, HostPanel, …
  art/                         SVG 6 con vật, logo
modules/
  auth/        credential chung, cookie ký, getActor()
  player/      nickname, avatar, PIN
  game/        luật thuần: con vật, chip, trả thưởng, xúc xắc (RandomSource)
  session/     xới: tạo, start, join, end, host
  round/       mở lượt, khoá, lắc + settlement
  betting/     đặt, huỷ cược
  ledger/      ghi ledger + cập nhật số dư (module duy nhất)
  realtime/    snapshot builder, publisher (Supabase REST | noop)
  stats/       xếp hạng, tổng kết, danh hiệu, lịch sử
  security/    rate limit, Origin check
lib/           config (Zod, server-only), db, log, time, http (response, errors, route wrapper)
prisma/        schema.prisma, migrations/
scripts/       hash-password, scan-bundle, e2e
tests/         unit/ integration/ golden/ e2e/ helpers/
```

## Lệnh chuẩn

Nguồn duy nhất cho mọi skill. Đổi lệnh thì đổi ở đây, không sửa skill. Lệnh chạy từ repo root.
Integration/e2e cần PostgreSQL: `npm run db:up` (Docker, cổng 54330) trước.

| Tên | Lệnh | Ghi chú |
|---|---|---|
| install | `npm ci` | kèm `prisma generate` qua `postinstall` |
| dev | `npm run dev` | cần `.env.local` (copy `.env.example`) + `npm run db:up` + `npm run db:deploy` |
| build | `npm run build` | `/verify` check 1 |
| typecheck | `npm run typecheck` | `/verify` check 2 |
| lint | `npm run lint` | `/verify` check 2 |
| test | `npm test` | unit, offline, không DB — `/verify` check 3 |
| test-integration | `npm run test:integration` | DB thật (`TEST_DATABASE_URL`, mặc định Docker `bau_cua_test`) — `/verify` check 3 |
| coverage | `npm run coverage` | unit + integration + golden, báo cáo `coverage/` |
| golden | `npm run test:golden` | golden luật trả thưởng + tổng kết — `/verify` check 4 |
| e2e | `npm run e2e` | build + Playwright trên `next start`, DB `bau_cua_e2e`, realtime tắt (polling) — `/verify` check 7 |
| migrate | `npm run db:migrate` | `prisma migrate dev` ở local; production `npm run db:deploy` |
| db-up | `npm run db:up` | Docker Postgres local |
| scan-bundle | `npm run scan:bundle` | quét `.next/static` tìm secret sau build |
| hash-password | `npm run hash-password -- '<mật khẩu>'` | sinh `SHARED_LOGIN_PASSWORD_HASH` |
| test-one | `npx vitest run --project <unit\|integration\|golden> -t "<pattern>"` | chạy test theo tên — dùng trong `/implement` |

## Golden test

Không có thành phần LLM. Golden ở dự án này là **golden luật trả thưởng**: `tests/golden/cases/<case>/`
gồm `input.json` (người chơi + số dư đầu, danh sách cược theo người, 3 mặt xúc xắc) và `expected.json`
(trạng thái + payout từng cược, net từng người, số dư sau, lãi/lỗ nhà cái, danh hiệu nếu case là tổng
kết). Runner `tests/golden/payout.golden.test.ts` gọi hàm thuần ở `modules/game` + `modules/stats`,
không DB, không mạng. Task chạm luật cược/settlement/tổng kết phải thêm hoặc cập nhật case.

## 3. Data model (mức SRS)

`players` (toàn cục) 1—n `session_players` n—1 `game_sessions` (một xới/ngày) 1—n `game_rounds` 1—n
`bets`; `coin_transactions` tham chiếu `session_players` (+ `game_rounds`, `bets` khi có);
`host_transfers` tham chiếu `game_sessions` + `players`; `rate_limit_buckets` độc lập. Chi tiết:
DESIGN §2.

## 4. Tích hợp bên ngoài

| Hệ thống | Mục đích | Contract/tài liệu | Sandbox/credential |
|---|---|---|---|
| Supabase PostgreSQL | Lưu trữ | Postgres 16 qua pooler (runtime) + direct (migration) | Local: Docker; production: env `DATABASE_URL`, `DIRECT_URL` |
| Supabase Realtime | Broadcast snapshot | `POST {SUPABASE_URL}/realtime/v1/api/broadcast` (server) · `supabase.channel(topic).on('broadcast')` (client) | Env `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; thiếu → tắt realtime, chạy polling |
| Vercel | Hosting, CI deploy | `vercel-build` = migrate deploy + build | Chưa tạo project — chờ chủ dự án |

## 5. Môi trường

| Môi trường | URL | Ghi chú |
|---|---|---|
| local | http://localhost:3000 | Docker Postgres `bau_cua`, realtime tắt (polling) trừ khi đặt env Supabase |
| test/CI | — | DB `bau_cua_test`, `bau_cua_e2e` |
| production | https://bau-cua-two.vercel.app | Vercel `bau-cua` (sin1) + Supabase `bau-cua-prod` (Free, sin1) qua Marketplace; push `main` = deploy |

## 6. Biến môi trường

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `DATABASE_URL` | Có | Postgres runtime (pooler ở production) |
| `DIRECT_URL` | Production | Kết nối trực tiếp cho migration |
| `SESSION_SECRET` | Có | ≥ 32 ký tự, ký cookie |
| `SHARED_LOGIN_PASSWORD_HASH` | Có | `scrypt:…` từ `npm run hash-password` |
| `STARTING_BALANCE` | Không | Mặc định 100 |
| `MAX_BET_PER_ROUND` | Không | Mặc định 30 |
| `HOST_IDLE_SECONDS` | Không | Mặc định 120 — chủ xới không thao tác quá hạn thì quyền tự chuyển |
| `MIN_BETTING_SECONDS` | Không | Mặc định 10 — mở cược tối thiểu trước khi khoá/lắc |
| `RESULT_HOLD_SECONDS` | Không | Mặc định 12 — giữ kết quả tối thiểu trước lượt sau |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Không | Bật realtime phía client |
| `SUPABASE_SERVICE_ROLE_KEY` | Không | Server broadcast; chỉ server |
