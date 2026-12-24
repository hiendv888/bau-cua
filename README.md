# bau-cua

Bầu Cua Tôm Cá cho team — web game nhiều người chơi, **xu ảo, chơi cho vui** (không nạp/rút, không quy đổi
tiền thật). Mỗi người tự đặt tên khi đăng nhập (tên là tài khoản) + mật khẩu chung của team, host mở xới trong
ngày, mỗi người có 100 xu, cược 1/2/5/10 xu vào 6 con vật, server lắc 3 xúc xắc và trả thưởng, cuối ngày
có tổng kết + danh hiệu.

Nguồn yêu cầu: `docs/Thiết kế game Bầu Cua.pdf`. Spec: `specs/` · Backlog: `tasks/BACKLOG.md` · Quy ước
làm việc: `CLAUDE.md`.

## Chạy local

Yêu cầu: Node 22, Docker.

```bash
npm ci
npm run db:up                       # Postgres 16 ở cổng 54330 (DB bau_cua, bau_cua_test, bau_cua_e2e)
cp .env.example .env.local          # rồi điền SESSION_SECRET + SHARED_LOGIN_PASSWORD_HASH
npm run hash-password -- 'mật-khẩu-chung'   # in hash để dán vào SHARED_LOGIN_PASSWORD_HASH
DATABASE_URL=postgresql://bau_cua:bau_cua@localhost:54330/bau_cua npm run db:deploy
npm run dev                         # http://localhost:3000
```

Realtime: để trống `NEXT_PUBLIC_SUPABASE_*` thì client đồng bộ bằng polling 2 giây — chơi được bình thường.
Có Supabase thì server phát snapshot qua Supabase Realtime Broadcast, polling giãn ra 15 giây.

## Kiểm thử

| Lệnh | Nội dung |
|---|---|
| `npm test` | unit (luật game, cookie, snapshot store…) |
| `npm run test:integration` | DB thật: ledger, race cược song song, lắc trùng, quyền host |
| `npm run test:golden` | golden luật trả thưởng + tổng kết |
| `npm run e2e` | Playwright desktop + mobile, hai người chơi một lượt, axe |
| `npm run lint` · `npm run typecheck` · `npm run build` · `npm run scan:bundle` | cổng chất lượng |

Danh sách đầy đủ: `specs/TECHNICAL.md §Lệnh chuẩn`.

## Luật

- Mỗi lượt 3 xúc xắc 6 mặt: Nai, Bầu, Gà, Cá, Cua, Tôm — do **server** sinh bằng CSPRNG.
- Mỗi lần cược 1, 2, 5 hoặc 10 xu; tổng cược một lượt tối đa 30 xu (`MAX_BET_PER_ROUND`).
- Con vật ra `m` mặt (m ≥ 1): nhận lại tiền cược + `cược × m`. Không ra: mất tiền cược.
- Nhà cái ảo đối ứng mọi cược; tổng kết hiển thị lãi/lỗ nhà cái.

## Deploy

Production: **https://bau-cua-two.vercel.app** — Vercel (region `sin1`) + Supabase qua Vercel Marketplace. Push
`main` là tự deploy. Build: `npm run vercel-build` (= `prisma migrate deploy && next build` + quét bundle). Biến
môi trường: `specs/TECHNICAL.md §6`. Đổi mật khẩu chung: `npm run hash-password -- '<mật khẩu mới>'` → cập
nhật `SHARED_LOGIN_PASSWORD_HASH` trên Vercel → redeploy.
