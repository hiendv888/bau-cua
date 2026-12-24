# DESIGN — Bầu Cua Team

> Nguồn: `specs/` (OVERVIEW, FUNCTIONAL, NON_FUNCTIONAL, TECHNICAL, BOUNDARIES) · Cập nhật: 2026-12-24
> 9 section bắt buộc. Không còn `[DECISION NEEDED]`.

## 1. Kiến trúc tổng thể và ranh giới module

```mermaid
flowchart LR
  subgraph Client[Trình duyệt]
    UI[Pages + components/game] --> Hook[useTableSnapshot]
  end
  Hook -->|fetch lệnh / GET snapshot| API[app/api/** route handler]
  Hook <-.->|WebSocket broadcast| SRT[(Supabase Realtime)]
  API --> AUTH[modules/auth]
  API --> SVC[session · round · betting · player · stats]
  SVC --> GAME[modules/game<br/>luật thuần + xúc xắc]
  SVC --> LEDG[modules/ledger]
  SVC --> DB[(PostgreSQL)]
  LEDG --> DB
  API -->|after(): snapshot| RT[modules/realtime] -->|REST broadcast| SRT
```

Monolith Next.js. Route handler mỏng: `withApi` (request id, Origin check, map lỗi) → `requireActor`
(cookie) → parse Zod → gọi một hàm service → build snapshot → trả JSON → `after()` phát snapshot.

| Module | Được gọi | Không được |
|---|---|---|
| `modules/game` | không phụ thuộc gì (thuần) | DB, mạng, `Math.random` |
| `modules/ledger` | Prisma `tx` do caller truyền | Tự mở transaction; bị module khác vượt mặt ghi `balance`/`coin_transactions` |
| `modules/betting` | game, ledger, `session/lock` | Sinh xúc xắc |
| `modules/round` | game (dice), ledger, `session/lock` | Nhận xúc xắc từ ngoài vào (ngoài `RandomSource` cho test) |
| `modules/session` | ledger (`openAccount`), `round/cancel` | Ghi bets |
| `modules/realtime` | đọc DB (snapshot), `fetch` Supabase | Ghi DB |
| `modules/stats` | đọc DB; hàm tính thuần | Ghi DB |
| `modules/auth`, `modules/security` | `lib/config`, DB (rate limit) | Domain game |

Chốt: **chỉ `modules/game/dice.ts` sinh xúc xắc**, chỉ được gọi từ `modules/round/roll.ts`; **chỉ
`modules/ledger` ghi `coin_transactions` và `session_players.balance`**.

Điểm tuần tự hoá duy nhất: **khoá dòng `game_sessions` (`SELECT … FOR UPDATE`)** ở đầu mọi transaction ghi
lên một xới (`withSessionLock`). Mọi lệnh ghi của cùng xới chạy tuần tự → không có race giữa cược ∥ cược,
cược ∥ khoá, lắc ∥ lắc, lắc ∥ chuyển host. Thông lượng: transaction ~5–20 ms → 50+ lệnh/giây/xới, dư cho
20 người.

## 2. Data model

```mermaid
erDiagram
  players ||--o{ session_players : "tham gia"
  game_sessions ||--o{ session_players : "có"
  game_sessions ||--o{ game_rounds : "gồm"
  game_rounds ||--o{ bets : "nhận"
  session_players ||--o{ bets : "đặt"
  session_players ||--o{ coin_transactions : "biến động"
  game_sessions ||--o{ host_transfers : "lịch sử host"
  players {
    uuid id PK
    varchar nickname
    varchar nickname_key UK "lower + NFC + gộp khoảng trắng"
    varchar avatar
    text pin_hash "nullable, scrypt"
    timestamptz last_seen_at "heartbeat"
  }
  game_sessions {
    uuid id PK
    date game_date UK "Asia/Ho_Chi_Minh"
    enum status "WAITING|ACTIVE|FINISHED"
    uuid host_player_id FK
    uuid created_by_id FK
    int version "tăng mỗi lệnh ghi"
  }
  session_players {
    uuid id PK
    uuid session_id FK
    uuid player_id FK
    int starting_balance
    int balance "CHECK >= 0"
  }
  game_rounds {
    uuid id PK
    uuid session_id FK
    int round_number "UNIQUE(session_id, round_number)"
    enum status "BETTING|LOCKED|SETTLED|CANCELLED"
    enum_array dice "0 hoặc 3 phần tử"
  }
  bets {
    uuid id PK
    uuid round_id FK
    uuid session_player_id FK
    uuid player_id FK
    enum animal
    int amount "CHECK IN (1,2,5,10)"
    enum status "PLACED|CANCELLED|WON|LOST|REFUNDED"
    int match_count
    int payout
    uuid request_id "UNIQUE(round_id, player_id, request_id)"
  }
  coin_transactions {
    bigint id PK
    uuid session_id FK
    uuid session_player_id FK
    uuid round_id FK
    uuid bet_id FK
    enum type "INITIAL|BET|BET_CANCEL|PAYOUT|REFUND"
    int amount "có dấu"
    int balance_after "CHECK >= 0"
  }
  host_transfers {
    uuid id PK
    uuid session_id FK
    uuid from_player_id FK "nullable khi CREATE"
    uuid to_player_id FK
    enum reason "CREATE|TRANSFER|CLAIM"
  }
```

Ràng buộc ngoài Prisma (migration SQL):
- `session_players_balance_nonneg CHECK (balance >= 0)`; `bets_amount_chip CHECK (amount IN (1,2,5,10))`;
  `coin_transactions_balance_nonneg CHECK (balance_after >= 0)`; dấu theo loại: `INITIAL/BET_CANCEL/PAYOUT/
  REFUND > 0`, `BET < 0`.
- `game_rounds_dice_len CHECK (cardinality(dice) IN (0, 3))`, `CHECK (status <> 'SETTLED' OR cardinality(dice) = 3)`.
- Partial unique: một xới chưa kết thúc toàn hệ thống `ON game_sessions ((true)) WHERE status <> 'FINISHED'`;
  một lượt mở mỗi xới `ON game_rounds (session_id) WHERE status IN ('BETTING','LOCKED')`; một `INITIAL` mỗi
  `session_player`.
- Unique `coin_transactions (bet_id, type)` — một payout/hoàn/huỷ cho mỗi cược (R5).
- Trigger `coin_transactions_immutable` BEFORE UPDATE OR DELETE → `RAISE EXCEPTION` (R3). TRUNCATE không
  chặn (test dọn DB bằng TRUNCATE; production không có lệnh TRUNCATE nào trong code).
- RLS bật trên mọi bảng, không policy + revoke quyền `anon`/`authenticated` (anon key nằm ở client để
  subscribe realtime, không được đọc bảng qua PostgREST).
- `rate_limit_buckets (key PK, window_start, count)` cho đăng nhập.

Không cột nào chứa dữ liệu nhạy cảm cao: tên tự đặt. Cột `pin_hash`, `pin_changed_at` còn trong schema nhưng không
dùng từ khi bỏ PIN (INPUT 2026-12-24). Không xoá dữ liệu (A6).

## 3. State machine

```mermaid
stateDiagram-v2
  [*] --> WAITING: tạo xới (player bất kỳ → host)
  WAITING --> ACTIVE: start (host)
  WAITING --> FINISHED: end (host)
  ACTIVE --> FINISHED: end (host) — lượt mở bị CANCELLED + hoàn cược
  FINISHED --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> BETTING: mở lượt (host, xới ACTIVE, không có lượt mở)
  BETTING --> BETTING: đặt / huỷ cược (player đã join)
  BETTING --> LOCKED: khoá (host)
  BETTING --> SETTLED: lắc (host) — khoá ngầm trong cùng transaction
  LOCKED --> SETTLED: lắc (host) — sinh xúc xắc + settlement
  BETTING --> CANCELLED: end xới — hoàn cược
  LOCKED --> CANCELLED: end xới — hoàn cược
  SETTLED --> [*]
  CANCELLED --> [*]
```

| Transition | Ai | Kiểm | Tác động ledger |
|---|---|---|---|
| tạo xới | player | không có xới chưa kết thúc; hôm nay chưa có xới | `INITIAL +100` cho host |
| join | player | xới ≠ FINISHED; idempotent | `INITIAL +100` |
| start | host | WAITING | — |
| mở lượt | host | ACTIVE, không lượt mở | — |
| đặt cược | player đã join | BETTING, chip, con vật, trần, số dư, idempotency | `BET −a` |
| huỷ cược | chủ cược | BETTING | `BET_CANCEL +a` mỗi cược |
| khoá | host | BETTING (LOCKED → no-op) | — |
| lắc | host | BETTING/LOCKED (SETTLED → trả kết quả cũ) | `PAYOUT +a×(m+1)` cho cược thắng |
| end | host | ≠ FINISHED | `REFUND +a` cho cược của lượt mở |
| chuyển host | host | ≠ FINISHED, người nhận đã join | — |
| nhận host | player đã join | ≠ FINISHED, host offline > 300 s | — |

Không có timeout tự động (không cron trên Vercel Hobby). Lượt treo khi host biến mất được gỡ bằng
"nhận host" (FR-SESS-009). Pha `ROLLING`/`RESULT` của DOC là animation client (A9).

## 3b. Chủ xới là nhà cái (INPUT 2026-12-24)

- Nhà cái của lượt = chủ xới lúc mở lượt (`game_rounds.banker_player_id`); chủ xới không cược; chuyển quyền thủ công
  chỉ khi không có lượt mở. Nhận/huỷ cược chỉ khi `bankerWorstLoss(stakes) ≤ số dư chủ xới`
  (`modules/game/banker.ts`, duyệt 216 kết quả) — settlement không bao giờ làm số dư nhà cái âm.
- Settlement: `PAYOUT` cho người thắng; `HOST_COLLECT` (+) trước, `HOST_PAYOUT` (−) sau cho nhà cái. Tổng số dư + cược
  đang chờ = tổng xu khởi tạo (`assertLedgerInvariants`).
- Tự chuyển chủ xới (`modules/session/host.ts`): `pickNextHost` = nhiều xu nhất, ưu tiên online, bỏ người bị mời ra.
  Về 0 xu → trong transaction lắc. Quá `HOST_IDLE_SECONDS` từ `game_sessions.host_action_at` → `enforceHostRules` chạy ở
  `GET /api/sessions/current` và đầu các route host, huỷ lượt mở rồi giao quyền.
- Nhịp lượt: server từ chối khoá/lắc trước `MIN_BETTING_SECONDS`, mở lượt trước `RESULT_HOLD_SECONDS` sau lắc
  (`ROUND_TOO_EARLY`); client: rung 3 s → hồi hộp 1,5 s → lật 1 s/viên.
- Câu trêu (`modules/game/taunts.ts`): server dựng trong snapshot (`round.taunts`), chọn tất định bằng hash (lượt, người).
- Mời người hết xu ra: `session_players.kicked_at` (CHECK chỉ khi balance = 0); snapshot bỏ người đã bị mời ra.

## 4. Game engine (`modules/game`)

- Con vật, thứ tự hiển thị chiếu truyền thống: hàng trên `nai`, `bau`, `ga`; hàng dưới `ca`, `cua`, `tom`.
  Nhãn: Nai, Bầu, Gà, Cá, Cua, Tôm.
- `CHIP_VALUES = [1, 2, 5, 10]`; `isChip`, `isAnimal`.
- `RandomSource { int(maxExclusive): number }`; `cryptoRandom` = `node:crypto.randomInt`. Test truyền nguồn
  tất định.
- `rollDice(rng) → [Animal, Animal, Animal]`, mỗi viên `ANIMALS[rng.int(6)]` độc lập.
- `countMatches(dice, animal)`; `payoutFor(amount, matches) = matches > 0 ? amount × (matches + 1) : 0`.
- `settleBets(bets, dice) → [{ betId, status: WON|LOST, matchCount, payout }]` — thuần, dùng cho cả
  settlement thật và golden test.
- Không lưu seed; audit = 3 mặt + thời điểm `settled_at` + log `round.rolled`.

## 5. Betting, settlement, ledger

`withSessionLock(db, sessionId, fn)`: `db.$transaction` (Read Committed, timeout 10 s) → `SELECT … FROM
game_sessions WHERE id = $1 FOR UPDATE` → `fn(tx, session)` → nếu `fn` báo có thay đổi thì `UPDATE
game_sessions SET version = version + 1`. Lỗi bất kỳ → rollback toàn bộ (NFR-REL-004).

`ledger.applyEntries(tx, entries[])`: `SELECT id, balance FROM session_players WHERE id = ANY($1) FOR
UPDATE` → tính `balance_after` tuần tự trong bộ nhớ → có số âm thì ném `INSUFFICIENT_BALANCE` → một câu
`UPDATE … FROM (VALUES …)` cho số dư → một `createMany` cho ledger. Số round-trip cố định, không phụ thuộc số
cược (settlement 200 cược vẫn ~6 câu SQL). `ledger.openAccount(tx, sessionId, playerId, starting)` tạo
`session_players` + `INITIAL`.

**Đặt cược** (`betting.placeBet`):
1. Validate `animal`, `amount` ngoài transaction (422).
2. Đọc lượt → biết `session_id` → `withSessionLock`.
3. Đã có cược cùng `(round_id, player_id, request_id)` → trả cược đó, `duplicate: true`, không bump version (R6).
   Kiểm idempotency trước kiểm trạng thái để retry sau khi khoá vẫn nhận lại kết quả thành công.
4. Xới FINISHED → 409; lượt ≠ BETTING → 409 `ROUND_NOT_OPEN`; chưa join → 403.
5. Tổng `PLACED` của người đó trong lượt + amount > trần → 409; số dư < amount → 409.
6. Insert bet → `applyEntries([BET −amount])` → bump version.

**Huỷ cược**: khoá → BETTING → cược `PLACED` của actor (lọc theo con vật nếu có) → `CANCELLED` →
`BET_CANCEL` từng cược.

**Lắc** (`round.rollRound`): khoá → host → lượt SETTLED → trả kết quả cũ (R5, không bump); CANCELLED → 409;
`dice = rollDice(cryptoRandom)` → `UPDATE game_rounds SET status='SETTLED', dice, locked_at =
COALESCE(locked_at, now()), settled_at = now() WHERE id = $1 AND status IN ('BETTING','LOCKED')` (0 dòng →
lỗi, rollback) → `settleBets` → cập nhật bets một câu `UPDATE … FROM (VALUES …)` → `applyEntries(PAYOUT…)`
→ bump. Unique `(bet_id, type)` là lưới cuối nếu logic sai.

**End xới**: khoá → host → huỷ lượt mở (`CANCELLED`, bets `REFUNDED`, ledger `REFUND`) → `FINISHED`.

**Tạo xới**: không khoá dòng nào có sẵn; dựa vào unique `game_date` + partial unique "một xới chưa kết
thúc". Vi phạm unique (P2002/23505) → 409 tương ứng. Cùng transaction: insert xới (version 1) →
`openAccount(host)` → `host_transfers CREATE`.

Bất biến kiểm trong test (`assertLedgerInvariants`): balance = Σ ledger theo `session_player`; Σ net người
chơi = Σ (payout − amount) của cược WON/LOST; mỗi cược WON có đúng một PAYOUT; không balance âm.

## 6. Realtime và presence

**Snapshot** (`modules/realtime/snapshot.ts`, đọc trong transaction Repeatable Read, read-only):

```ts
type TableSnapshot = {
  version: number; serverTime: string;
  session: { id; gameDate; status; hostPlayerId; startedAt; endedAt; roundsPlayed };
  config: { chips; maxBetPerRound; startingBalance; hostClaimAfterSeconds; onlineWindowSeconds };
  players: { playerId; nickname; avatar; balance; startingBalance; joinedAt; lastSeenAt }[];
  round: null | { id; number; status; startedAt; lockedAt; settledAt; dice: Animal[] | null;
                  stakes: { playerId; animal; amount }[];            // gộp theo người × con vật
                  results: { playerId; staked; payout; net }[] | null };
  recentRounds: { number; dice: Animal[] }[];                         // 10 lượt SETTLED gần nhất
};
```

Không có `pinHash`, cookie, request id hay bet id trong snapshot (R11, NFR-SEC-005). Phần riêng của
người xem (`me`: playerId, tên, avatar, đã join chưa) trả kèm ở `GET /api/sessions/current`, không broadcast.

**Phát**: route ghi build snapshot sau commit, trả trong response cho người thao tác, rồi
`after(() => publish(snapshot))` — chỉ khi lệnh thật sự đổi trạng thái (lệnh no-op không phát). Snapshot dựng
lỗi sau commit → response 200 `snapshot: null`, client tự poll (không để client tưởng lệnh thất bại rồi bấm lại).

**Chữ ký**: kênh Broadcast public cho phép mọi client có anon key gửi tin, nên payload là `{ data, sig }` —
`data` là JSON snapshot, `sig` là ECDSA P-256/SHA-256 (IEEE P1363) bằng khoá dẫn xuất HKDF từ `SESSION_SECRET`
(`modules/realtime/signing.ts`). `GET /api/sessions/current` trả khoá công khai (JWK); client verify bằng Web
Crypto (`components/game/verify-snapshot.ts`) và bỏ tin không hợp lệ. Snapshot có thêm `ranking` (thứ tự do
server tính) để client không tự xếp hạng. Publisher Supabase: `POST {URL}/realtime/v1/api/broadcast` body
`{ messages: [{ topic: "bau-cua:<sessionId>", event: "snapshot", payload }] }`, header `apikey` +
`Authorization: Bearer <service key>`, timeout 3 s; lỗi chỉ log `realtime.publish_failed` (không ảnh hưởng
lệnh đã commit). Thiếu env → `noopPublisher`.

**Client** (`useTableSnapshot`): giữ snapshot `version` lớn nhất; nguồn = response lệnh, broadcast, polling.
Polling `GET /api/sessions/current`: 2 s khi không có realtime; 15 s khi realtime `SUBSCRIBED`. Nếu một lần
poll thấy version mới hơn mà realtime không gửi trong 10 s qua dù version đã đổi → coi realtime hỏng, poll 3 s
trong 60 s (quota Supabase hết hay kênh câm). Tab ẩn (`visibilitychange`) → dừng poll, quay lại thì lấy ngay.

**Presence** (`modules/player/presence.ts`, chủ bảng `players`): `GET /api/sessions/current` ghi `players.last_seen_at = now()` khi giá trị cũ > 10 s
(`UPDATE … WHERE last_seen_at IS NULL OR last_seen_at < now() - interval '10 seconds'`). Online = `serverTime −
lastSeenAt ≤ 45 s`, tính ở client theo `serverTime` của snapshot. Presence không bump version (không broadcast).

**Tải ước tính** (20 người, 30 lượt/giờ, ~4 cược/người/lượt): poll 15 s → 4 800 req/h; lệnh ≈ 30 × (80 + 3)
≈ 2 500 req/h; tổng ≈ 7 300 invocation/h (NFR-COST-001). Broadcast ≈ 2 500 × 20 người nhận ≈ 50 000 message/h
→ quota Supabase Free 2 triệu message/tháng ≈ 40 giờ chơi/tháng; quá quota thì client tự chuyển poll 3 s.

## 7. API và auth

Cookie `bc_session` = `base64url(JSON{v:1, iat, exp, pid?})` + `.` + `base64url(HMAC-SHA256)`, Web Crypto
(chạy được ở proxy và route). Hạn 30 ngày. `proxy.ts` chỉ chặn trang: không cookie hợp lệ → `/dang-nhap`;
cookie không có `pid` → `/dang-nhap`. Route API tự kiểm (`requireMember`, `requirePlayer`) —
defense in depth. Player trong cookie không còn tồn tại → 403 `PLAYER_REQUIRED`.

Mật khẩu chung: `scrypt:16384:8:1:<salt>:<hash>` (keylen 32), so `timingSafeEqual`. Rate limit
`rate_limit_buckets`: `login:<sha256(ip+secret)>` 10 lần thử/900 s (giữ chỗ trước khi kiểm, xoá khi đúng).
CSRF: mọi POST/PATCH/DELETE phải có `Origin` thuộc host hiện tại/`APP_URL`/Vercel URL, hoặc không có
Origin mà `Sec-Fetch-Site` ≠ `cross-site`; ngược lại 403 `CSRF_REJECTED`.

| Method | Path | Quyền | Body / query | Trả |
|---|---|---|---|---|
| POST | `/api/auth/login` | public | `{username (tên tự đặt), password (chung)}` | `{ok, player, created}` + cookie có `pid` |
| POST | `/api/auth/logout` | public | — | `{ok}` + xoá cookie |
| GET | `/api/me` | member | — | `{player \| null}` |
| PATCH | `/api/players/me` | player | `{avatar}` | `{player}` |
| GET | `/api/sessions/current` | player | — | `{snapshot \| null, me}` + heartbeat |
| GET | `/api/sessions` | player | — | `{sessions[]}` (lịch sử) |
| POST | `/api/sessions` | player | — | `{snapshot}` |
| POST | `/api/sessions/:id/start` · `/join` · `/end` | host · player · host | — | `{snapshot}` |
| POST | `/api/sessions/:id/kick` | host | `{playerId}` | `{snapshot}` (mời người 0 xu ra) |
| POST | `/api/sessions/:id/transfer-host` | host | `{toPlayerId}` | `{snapshot}` |
| POST | `/api/sessions/:id/rounds` | host | — | `{snapshot}` (mở lượt) |
| GET | `/api/sessions/:id/rounds` | player | — | `{rounds[]}` |
| GET | `/api/sessions/:id/summary` | player | — | `{summary}` |
| GET | `/api/sessions/:id/ledger` | player | — | `{transactions[]}` của chính mình |
| POST | `/api/rounds/:id/bets` | player | `{animal, amount, requestId}` | `{snapshot, duplicate}` |
| DELETE | `/api/rounds/:id/bets` | player | `?animal=` tuỳ chọn | `{snapshot, cancelled}` |
| POST | `/api/rounds/:id/lock` · `/roll` | host | — | `{snapshot}` |
| GET | `/api/rounds/:id` | player | — | `{round}` |
| GET | `/api/health` | public | — | `{ok}` / 503 |

Lệch DOC §9 có chủ đích: không `PATCH /api/bets/:id` (mâu thuẫn #3), không `/settle` (A9), mở lượt nằm
dưới `/api/sessions/:id/rounds` để quyền host kiểm theo xới.

Lỗi: `{ error: { code, message } }`. Bảng mã:

| Code | HTTP | Khi |
|---|---|---|
| `VALIDATION_ERROR` | 400 | body/query sai schema |
| `UNAUTHENTICATED` / `INVALID_CREDENTIALS` | 401 | không cookie / sai mật khẩu chung |
| `PLAYER_REQUIRED` · `NOT_HOST` · `NOT_JOINED` · `PIN_REQUIRED` · `PIN_INVALID` · `CSRF_REJECTED` | 403 | |
| `SESSION_NOT_FOUND` · `ROUND_NOT_FOUND` · `PLAYER_NOT_FOUND` | 404 | |
| `SESSION_EXISTS_TODAY` · `UNFINISHED_SESSION` · `SESSION_FINISHED` · `SESSION_NOT_ACTIVE` · `ROUND_IN_PROGRESS` · `ROUND_NOT_OPEN` · `INSUFFICIENT_BALANCE` · `ROUND_LIMIT_EXCEEDED` · `HOST_ONLINE` · `ALREADY_HOST` · `NICKNAME_TAKEN` | 409 | |
| `INVALID_CHIP` · `INVALID_ANIMAL` · `INVALID_NICKNAME` · `INVALID_AVATAR` · `TARGET_NOT_JOINED` · `INVALID_TARGET` | 422 | |
| `RATE_LIMITED` | 429 | kèm `retry-after` |
| `INTERNAL_ERROR` / `SERVICE_UNAVAILABLE` | 500 / 503 | lỗi không lường / thiếu cấu hình |

## 8. Frontend

| Route | Loại | Nội dung |
|---|---|---|
| `/dang-nhap` | client form | Logo, "Tên của bạn" + "Mật khẩu chung", "Vào xới ngay", disclaimer |
| `/` | client (snapshot) | Lobby: thẻ xới, nút ngữ cảnh, người online, link tổng kết/lịch sử |
| `/xoi` | client (snapshot) | Bàn chơi |
| `/tong-ket/[id]` | client | Podium, bảng chỉ số, danh hiệu, tổng xu, nhà cái, lịch sử host |
| `/lich-su` | client | Danh sách xới |

Bàn chơi (`components/game`): `TableHeader` · `PlayerRing` (desktop ≥ 1024 px: avatar xếp trên elip quanh
bàn, người xem ở đáy; mobile: dải cuộn ngang) · `DiceBowl` (đĩa + bát úp, 3 `Die` là khối CSS 3D 6 mặt,
mặt là SVG con vật) · `Board` (lưới 3×2 `AnimalTile`: tổng cược ô, chip của mình, sáng khi thắng) ·
`ChipBar` (số dư, chip 1/2/5/10, huỷ cược) · `HostPanel` (nút chính theo ngữ cảnh: Bắt đầu xới → Mở lượt →
Khoá cược → Lắc; menu phụ: chuyển host, kết thúc xới) · `RecentRounds` · `SidePanel` (Xếp hạng | Lịch sử
lượt; mobile dạng sheet) · `FlyingChips` (lớp overlay: chip bay từ avatar tới ô khi snapshot có stake mới) ·
`Confetti` · `SoundToggle`.

Trình tự lắc phía client khi nhận snapshot lượt chuyển sang `SETTLED`: bàn tối + bát rung 1,4 s → nhấc bát
→ lật lần lượt 3 viên (0,35 s/viên) → ô thắng sáng, kết quả từng người nổi lên, confetti nếu mình thắng → cập
nhật số dư hiển thị. Trong lúc diễn, số dư hiển thị giữ giá trị trước lắc (chỉ trì hoãn, không tự tính).

Phong cách: chiếu Bầu Cua ngày Tết — nền đỏ son, viền vàng kim, ô con vật nền kem, chip nhiều màu. Font
`Be Vietnam Pro` (subset vietnamese) qua `next/font`. 6 con vật là SVG tự vẽ (`components/art`), không
dùng ảnh bên ngoài. Animation bằng `motion` + CSS keyframes, chỉ `transform`/`opacity` (NFR-PERF-003);
`prefers-reduced-motion` → tắt rung/lật/bay, hiện kết quả ngay. Âm thanh: Web Audio sinh tiếng lắc (noise
lọc dải), chip (sine ngắn), thắng (arpeggio); `SoundToggle` lưu `localStorage`.

A11y: ô con vật và chip là `<button>` có `aria-label` ("Đặt 5 xu vào Cá, đang có 10 xu"), kết quả lắc vào
vùng `aria-live="polite"`, focus ring rõ, tương phản ≥ 4,5:1 trên nền đỏ (chữ kem/vàng nhạt).

Mã lỗi → câu tiếng Việt ở `components/game/messages.ts` (FR-UI-012). Toast cho lỗi lệnh; banner khi mất
kết nối ("Đang kết nối lại…") dựa trên lỗi poll liên tiếp.

## 9. Error handling và vận hành

- `withApi`: AppError → status theo bảng §7; ZodError → 400; `ConfigError` → 503; còn lại → 500 và log
  `api.unhandled_error` chỉ với tên lỗi (không message gốc — có thể chứa giá trị).
- Log JSON một dòng qua `lib/log` với allowlist field (`event`, `result`, `requestId`, `sessionId`,
  `roundId`, `playerId`, `code`, `durationMs`, `count`, `route`, `method`, `errorName`). Không có field cho
  password/cookie (R10). Sự kiện audit R12: `session.created|started|ended`, `host.transferred|claimed`,
  `round.started|locked|rolled|cancelled`, `auth.login` (result ok/denied/limited).
- Cấu hình `lib/config.ts` (Zod, server-only): thiếu biến bắt buộc → `ConfigError` → 503, không lộ tên giá trị.
- Deploy: Vercel, `vercel-build` = `prisma migrate deploy && next build`; region function đặt cùng region
  Supabase (đề xuất `sin1` + Supabase `ap-southeast-1` cho người chơi ở Việt Nam). Push `main` = production.
- Backup: Supabase Free không có PITR → script `db:backup` (`pg_dump` vào `backups/`, gitignore) chạy tay
  trước dịp chơi lớn; dữ liệu là xu ảo nên RPO 1 ngày chấp nhận được.
- Health: `/api/health` → `SELECT 1`.
- CI GitHub Actions: job `quality` (lint, typecheck, unit, integration, golden, build, scan-bundle) và `e2e`.
