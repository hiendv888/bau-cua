# SRS — FUNCTIONAL

> Nguồn: `docs/Thiết kế game Bầu Cua.pdf` (DOC) · INPUT 2026-12-24 · Cập nhật: 2026-12-24
> Quy ước: mỗi FR = một hành vi kiểm thử được; EARS + Given/When/Then; Priority Must/Should/Could/Won't.
> Mã lỗi API (`INVALID_CHIP`, `ROUND_NOT_OPEN`…) chốt ở `DESIGN.md §7`.

## 1. AUTH — Đăng nhập chung

**FR-AUTH-001** — *Event-driven.* WHEN một người gửi **tên của mình** + mật khẩu chung đúng, the system SHALL đăng
nhập người đó với tên làm định danh người chơi (FR-PLAY-001) và đặt session cookie đã ký (hạn 30 ngày) có
`playerId`. Server **chỉ kiểm mật khẩu**; tên do mỗi người tự đặt.
*Given* mật khẩu chung đúng, *When* gửi `{username: "Bố Già", password}`, *Then* 200 + cookie `bc_session`;
mật khẩu sai → 401 `INVALID_CREDENTIALS`, không tạo người chơi.
Priority: Must. Nguồn: INPUT 2026-12-24 (thay DOC §6.1 tên đăng nhập chung — mâu thuẫn #9). Liên quan: R10, FR-SEC-001, FR-SEC-004.

**FR-AUTH-002** — *Unwanted.* IF request tới trang hay API không có cookie hợp lệ, the system SHALL chuyển
trang về `/dang-nhap` (trang) hoặc trả 401 `UNAUTHENTICATED` (API). Ngoại lệ: `/dang-nhap`,
`POST /api/auth/login`, `GET /api/health`, tài nguyên tĩnh.
*Given* trình duyệt mới, *When* mở `/xoi`, *Then* về `/dang-nhap`. Priority: Must. Nguồn: DOC §6.

**FR-AUTH-003** — *Event-driven.* WHEN người dùng bấm đăng xuất, the system SHALL xoá session cookie.
Priority: Must. Nguồn: DOC §9.1 `POST /api/auth/logout`.

**FR-AUTH-004** — *Unwanted.* IF một IP đăng nhập sai ≥ 10 lần trong 15 phút, the system SHALL trả 429
`RATE_LIMITED` cho mọi lần thử tiếp theo tới hết cửa sổ, kể cả khi mật khẩu đúng.
Priority: Should. Nguồn: [ASSUMED] — mật khẩu chung dễ đoán (DOC §6.1 "dễ nhớ"). Liên quan: NFR-SEC-002.

**FR-AUTH-005** — *Ubiquitous.* The system SHALL luôn gắn `playerId` vào session cookie lúc đăng nhập; đổi người
chơi = đăng xuất rồi đăng nhập bằng tên khác. API cần người chơi mà cookie không có `playerId` hoặc người chơi
không còn → 403 `PLAYER_REQUIRED`. Priority: Must. Nguồn: INPUT 2026-12-24. Liên quan: R7.

## 2. PLAY — Người chơi

**FR-PLAY-001** — *Event-driven.* WHEN đăng nhập bằng một tên chưa có (2–20 ký tự sau khi trim, chữ Latin/tiếng
Việt, số, khoảng trắng, `.-_'`), the system SHALL tạo người chơi mới với tên đó và một avatar ngẫu nhiên trong
danh sách có sẵn. Tên sai định dạng → 422 `INVALID_NICKNAME`. Hai máy đăng nhập cùng một tên mới đồng thời →
đúng một người chơi. Priority: Must. Nguồn: INPUT 2026-12-24, DOC §6.2. Liên quan: A7.

**FR-PLAY-002** — *State-driven.* WHILE tên đã tồn tại (so không phân biệt hoa thường, gộp khoảng trắng, NFC), the
system SHALL đăng nhập vào đúng người chơi đó (giữ số dư trong xới, lịch sử, thống kê). Không có PIN hay bí mật
riêng: ai biết mật khẩu chung gõ đúng tên là vào được nhân vật đó — chấp nhận cho team nội bộ.
Priority: Must. Nguồn: INPUT 2026-12-24 "chỉ kiểm tra password". Liên quan: A7, BOUNDARIES §3.

**FR-PLAY-003** — *Event-driven.* WHEN người chơi đổi avatar của chính mình (từ danh sách có sẵn), the system SHALL
cập nhật `players.avatar`; avatar ngoài danh sách → 422 `INVALID_AVATAR`. Priority: Should. Nguồn: DOC §6.2.

**FR-PLAY-004** — Won't (INPUT 2026-12-24): màn chọn nhân vật có sẵn và danh sách người chơi bỏ — tên gõ ở màn
đăng nhập là định danh.

**FR-PLAY-005** — *Optional.* WHERE ô tên đang trống, the system SHALL gợi ý vài tên vui (Bố Già, Sếp Tổng…) và điền
sẵn tên đã dùng lần trước trên trình duyệt đó. Priority: Could. Nguồn: DOC §6.2.

## 3. SESS — Xới theo ngày và host

**FR-SESS-001** — *Ubiquitous.* The system SHALL xác định "xới hiện tại" là xới chưa `FINISHED` gần nhất;
nếu không có, là xới của ngày hôm nay (giờ `Asia/Ho_Chi_Minh`) dù đã `FINISHED`; nếu không có nữa thì
rỗng. Ngày chơi `game_date` luôn tính theo `Asia/Ho_Chi_Minh`.
*Given* xới 24/12 còn `ACTIVE` lúc 00:30 ngày 25/12, *Then* xới hiện tại vẫn là xới 24/12.
Priority: Must. Nguồn: DOC §4.2 đề xuất múi giờ, §9.2 `GET /api/sessions/current`. Liên quan: R8, A5.

**FR-SESS-002** — *Event-driven.* WHEN player tạo xới, the system SHALL tạo xới `WAITING` cho ngày hôm
nay, đặt người tạo làm host và cho người tạo join (100 xu) trong cùng transaction. Đang có xới chưa kết
thúc → 409 `UNFINISHED_SESSION`; hôm nay đã có xới → 409 `SESSION_EXISTS_TODAY`. Hai request tạo đồng
thời → đúng một xới được tạo.
Priority: Must. Nguồn: DOC §4.2 quy định 1–2, §10.1. Liên quan: R8, BR-SESS-002.

**FR-SESS-003** — *Event-driven.* WHEN host bấm start, the system SHALL chuyển xới `WAITING → ACTIVE`.
Không phải host → 403 `NOT_HOST`. Priority: Must. Nguồn: DOC §5.1, §9.2.

**FR-SESS-004** — *Event-driven.* WHEN player join xới `WAITING` hoặc `ACTIVE`, the system SHALL tạo
`session_players` với `starting_balance = balance = 100` và ledger `INITIAL +100` trong cùng transaction.
Join lại là idempotent (trả bản ghi cũ, không cộng xu lần hai). Xới `FINISHED` → 409 `SESSION_FINISHED`.
Priority: Must. Nguồn: DOC §4.2 quy định 3–4, §10.3. Liên quan: R3, BR-SESS-001.

**FR-SESS-005** — *State-driven.* WHILE lượt hiện tại đang `BETTING`, the system SHALL cho người vừa join
đặt cược ngay; lượt đã `LOCKED`/`SETTLED` không ghi nhận gì cho người mới.
Priority: Must. Nguồn: DOC §4.2 quy định 5, §10.3. Liên quan: A3.

**FR-SESS-006** — *Event-driven.* WHEN chủ xới chọn một thành viên đã join (không phải chính mình, chưa bị mời ra)
để chuyển quyền **khi không có lượt đang mở**, the system SHALL đổi `host_player_id`, reset đồng hồ thao tác, ghi
`host_transfers (TRANSFER)` và phát snapshot. Lượt đang mở → 409 `ROUND_IN_PROGRESS` (đổi nhà cái giữa lượt sẽ đổi
người chịu cược đã nhận); người nhận chưa join → 422 `TARGET_NOT_JOINED`.
Priority: Must. Nguồn: DOC §5.2, INPUT 2026-12-24 "chủ xới được quyền gán lại chủ xới". Liên quan: R7, R12.

**FR-SESS-007** — *Event-driven.* WHEN host kết thúc xới, the system SHALL chuyển xới `→ FINISHED`, ghi
`ended_at`; lượt còn `BETTING`/`LOCKED` bị `CANCELLED` và hoàn cược (FR-LEDG-005) trong cùng transaction.
Không phải host → 403 `NOT_HOST`. Priority: Must. Nguồn: DOC §4.1 bước 4, §14. Liên quan: A4, A13.

**FR-SESS-008** — *Unwanted.* IF xới đã `FINISHED`, the system SHALL từ chối mọi lệnh ghi lên xới đó (join,
mở lượt, cược, huỷ, khoá, lắc, chuyển/nhận host) với 409 `SESSION_FINISHED`.
Priority: Must. Nguồn: DOC §4.2 quy định 6, REQ-14. Liên quan: R8.

**FR-SESS-009** — *State-driven.* WHILE xới chưa kết thúc và chủ xới không thao tác (start, mở lượt, khoá, lắc, chuyển
quyền) quá `HOST_IDLE_SECONDS` (mặc định 120), the system SHALL tự chuyển quyền chủ xới cho thành viên nhiều xu nhất
(ưu tiên người đang online, hoà → join sớm), ghi `host_transfers (IDLE)`; lượt đang mở bị huỷ và hoàn cược. Không
còn ai khác có xu → giữ chủ xới, tính lại hạn. Kiểm khi client lấy snapshot và trước lệnh của chủ xới (không có cron
phút trên Vercel Hobby); client hết đếm ngược thì đồng bộ ngay.
Priority: Must. Nguồn: INPUT 2026-12-24 "sau 2 phút không thao tác sẽ chuyển cho chủ xới khác". Liên quan: A10.

**FR-SESS-010** — *Event-driven.* WHEN chủ xới về 0 xu sau khi trả thưởng, the system SHALL tự chuyển quyền chủ xới
cho thành viên nhiều xu nhất (như FR-SESS-009), ghi `host_transfers (ZERO_BALANCE)`, trong cùng transaction lắc.
Priority: Must. Nguồn: INPUT 2026-12-24.

**FR-SESS-012** — *Event-driven.* WHEN chủ xới mời một thành viên **0 xu và không còn cược chờ** ra khỏi xới, the system
SHALL đánh dấu `session_players.kicked_at`: người đó rời bàn (không cược, không làm chủ xới, không join lại xới này —
403 `KICKED`), chỉ còn xem; tổng kết vẫn giữ thành tích. Còn xu/cược chờ → 409 `TARGET_HAS_COINS`; không phải chủ
xới → 403 `NOT_HOST`. Priority: Must. Nguồn: INPUT 2026-12-24 "chủ xới có thể kích các thành viên 0 xu".

## 4. ROUND — Lượt chơi và xúc xắc

**FR-ROUND-001** — *Event-driven.* WHEN host mở lượt trong xới `ACTIVE` không có lượt `BETTING`/`LOCKED`,
the system SHALL tạo lượt `BETTING` với `round_number` tăng dần từ 1. Đang có lượt mở → 409
`ROUND_IN_PROGRESS`; xới chưa start → 409 `SESSION_NOT_ACTIVE`.
Priority: Must. Nguồn: DOC §5.1, §10.2 "chỉ sau SETTLED mới mở lượt tiếp".

**FR-ROUND-002** — *Event-driven.* WHEN host khoá cược, the system SHALL chuyển lượt `BETTING → LOCKED`;
từ đó mọi đặt/huỷ cược bị từ chối. Khoá lượt đã `LOCKED` trả trạng thái hiện tại (idempotent).
Priority: Must. Nguồn: DOC §2.2 bước 5, §10.2.

**FR-ROUND-003** — *Event-driven.* WHEN host bấm lắc với lượt `LOCKED` (hoặc `BETTING` — khi đó khoá luôn
trong cùng transaction), the system SHALL sinh 3 mặt độc lập bằng CSPRNG phía server, lưu vào lượt và trả
thưởng (FR-LEDG-003) trong cùng một transaction, chuyển lượt `→ SETTLED`. Lượt không có cược vẫn lắc được.
Client không gửi được kết quả.
Priority: Must. Nguồn: DOC §7.3, REQ-15. Liên quan: R1, R5, A9.

**FR-ROUND-004** — *Unwanted.* IF lệnh lắc tới khi lượt đã `SETTLED` (double-click, retry, hai host cùng
bấm), the system SHALL trả lại kết quả đã có, không sinh xúc xắc mới, không trả thưởng lần hai.
Priority: Must. Nguồn: DOC §7.3 "một round chỉ settlement một lần", §12.2. Liên quan: R5.

**FR-ROUND-005** — *Event-driven.* WHEN player xem chi tiết một lượt, the system SHALL trả số lượt, trạng
thái, 3 mặt xúc xắc (nếu đã lắc), tổng cược theo con vật, cược và lãi/lỗ từng người.
Priority: Must. Nguồn: DOC §9.3 `GET /api/rounds/:id`.

**FR-ROUND-006** — *Ubiquitous.* The system SHALL hiển thị 10 lượt gần nhất của xới (số lượt + 3 mặt) trên
bàn chơi và cho xem toàn bộ lịch sử lượt của xới.
Priority: Must. Nguồn: REQ-04, REQ-07 (P0).

**FR-ROUND-007** — *Unwanted.* IF chủ xới khoá/lắc khi lượt mới mở chưa đủ `MIN_BETTING_SECONDS` (mặc định 10), hoặc
mở lượt mới khi lượt trước lắc chưa đủ `RESULT_HOLD_SECONDS` (mặc định 12), the system SHALL từ chối 409
`ROUND_TOO_EARLY` (kèm `retry-after`); UI hiện nút chờ đếm ngược. Priority: Must. Nguồn: INPUT 2026-12-24 "trải
nghiệm chơi chậm lại mỗi lượt".

## 5. BET — Đặt và huỷ cược

**FR-BET-001** — *Event-driven.* WHEN player đã join đặt một chip vào một con vật trong lượt `BETTING`, the
system SHALL tạo cược `PLACED`, trừ xu ngay và ghi ledger `BET −amount` trong cùng transaction. Một lượt
được cược nhiều con vật, một con vật được cược nhiều lần. Chủ xới đang làm cái không được cược
(409 `HOST_CANNOT_BET`).
Priority: Must. Nguồn: DOC §2.2, §3.2 "khi đặt cược trừ xu ngay". Liên quan: R2, R3, A8.

**FR-BET-002** — *Unwanted.* IF cược vi phạm luật, the system SHALL từ chối và không đổi số dư: chip ngoài
{1, 2, 5, 10} → 422 `INVALID_CHIP`; con vật không hợp lệ → 422 `INVALID_ANIMAL`; vượt số dư → 409
`INSUFFICIENT_BALANCE`; vượt trần lượt → 409 `ROUND_LIMIT_EXCEEDED`; lượt không ở `BETTING` → 409
`ROUND_NOT_OPEN`; chưa join → 403 `NOT_JOINED`.
Priority: Must. Nguồn: DOC §2.2, §12.2. Liên quan: R4, BR-BET-001.

**FR-BET-003** — *Ubiquitous.* The system SHALL giới hạn tổng cược còn hiệu lực (`PLACED`) của một người
trong một lượt ≤ `MAX_BET_PER_ROUND` (mặc định 30).
Priority: Must. Nguồn: DOC §2.2, §14. Liên quan: A2, BR-BET-002.

**FR-BET-004** — *Unwanted.* IF hai request đặt cược mang cùng `requestId` của cùng player trong cùng lượt,
the system SHALL chỉ ghi một cược và trả cùng kết quả cho cả hai.
Priority: Must. Nguồn: REQ-13 (P0). Liên quan: R6.

**FR-BET-005** — *Event-driven.* WHEN player huỷ cược của mình (một con vật hoặc tất cả) trong lượt
`BETTING`, the system SHALL chuyển các cược đó `→ CANCELLED`, hoàn xu và ghi ledger `BET_CANCEL`. Sau khi
khoá → 409 `ROUND_NOT_OPEN`. Không có cược để huỷ → 200 với 0 cược bị huỷ.
Priority: Must. Nguồn: DOC §2.2 bước 4, §5.1 "Hủy cược trước khi khóa".

**FR-BET-006** — *Unwanted.* IF nhiều request đặt cược của cùng một player tới đồng thời, the system SHALL
xử lý tuần tự sao cho số dư không âm và tổng cược lượt không vượt trần.
*Given* số dư 10, *When* 3 request 5 xu song song, *Then* đúng 2 thành công, số dư 0.
Priority: Must. Nguồn: DOC §8 "dùng transaction khi đặt cược". Liên quan: R4.

**FR-BET-007** — *Unwanted.* IF lệnh khoá/lắc tới cùng lúc với lệnh đặt cược, the system SHALL tuần tự hoá
để mọi cược được chấp nhận đều thuộc trạng thái `BETTING` và được settlement; không có cược "lọt" sau khoá.
Priority: Must. Nguồn: DOC §12.2 "không thể sửa cược sau khi khóa". Liên quan: R4, R5.

**FR-BET-008** — *Unwanted.* IF nhận thêm (hoặc huỷ) một cược làm khoản lỗ xấu nhất của nhà cái (trên mọi 216 kết
quả xúc xắc) vượt số dư chủ xới, the system SHALL từ chối 409 `HOST_CANNOT_COVER`. Priority: Must. Nguồn: INPUT
2026-12-24 "chủ xới phải dùng xu của mình trả người thắng". Liên quan: R4.

## 6. LEDG — Ledger, settlement, số dư

**FR-LEDG-001** — *Ubiquitous.* The system SHALL ghi mỗi biến động xu thành một dòng `coin_transactions`
(`INITIAL`, `BET`, `BET_CANCEL`, `PAYOUT`, `REFUND`) kèm `amount` có dấu và `balance_after`, cùng
transaction với cập nhật `session_players.balance`.
Priority: Must. Nguồn: DOC §3.2 "mọi biến động xu phải có lịch sử giao dịch", §8. Liên quan: R3.

**FR-LEDG-002** — *Unwanted.* IF có lệnh UPDATE hoặc DELETE trên `coin_transactions`, the system SHALL từ
chối ở tầng database. Priority: Must. Nguồn: DOC §3.2, §8 "chặn UPDATE/DELETE với ledger". Liên quan: R3.

**FR-LEDG-003** — *Event-driven.* WHEN lượt được lắc, the system SHALL settlement mọi cược `PLACED`: match =
số viên trùng con vật; match > 0 → `WON`, `payout = amount × (match + 1)`, ghi ledger `PAYOUT +payout`;
match = 0 → `LOST`, payout 0. Mỗi cược settlement đúng một lần (unique ledger theo cược + loại).
*Given* cược 10 xu vào Cá, *When* xúc xắc ra Cá-Cá-Gà, *Then* payout 30, net +20.
Priority: Must. Nguồn: DOC §3.1. Liên quan: R5, BR-LEDG-001.

**FR-LEDG-004** — *Ubiquitous.* The system SHALL giữ bất biến: (a) `balance` = tổng `amount` ledger của
người đó trong xới; (b) `balance ≥ 0` (CHECK constraint); (c) tổng số dư người chơi + lãi/lỗ nhà cái =
tổng xu khởi tạo của xới.
Priority: Must. Nguồn: DOC §3.2, §4.3. Liên quan: R3, R4, A1.

**FR-LEDG-005** — *Event-driven.* WHEN lượt bị `CANCELLED`, the system SHALL chuyển mọi cược `PLACED` của
lượt `→ REFUNDED` và ghi ledger `REFUND +amount`. Priority: Must. Nguồn: [ASSUMED] A13.

**FR-LEDG-006** — *Event-driven.* WHEN player mở lịch sử xu của mình, the system SHALL liệt kê giao dịch
của chính player đó trong xới (loại, số xu, số dư sau, lượt, thời điểm). Không xem được của người khác.
Priority: Should. Nguồn: DOC §5.1 "Xem lịch sử". Liên quan: R7.

**FR-LEDG-007** — *Event-driven.* WHEN lượt được lắc, the system SHALL lấy nhà cái là chủ xới lúc mở lượt
(`game_rounds.banker_player_id`): cược thắng → người chơi nhận `PAYOUT = amount × (m + 1)`, nhà cái ghi `HOST_PAYOUT =
−amount × m`; cược thua → nhà cái ghi `HOST_COLLECT = +amount`. Tổng xu của xới được bảo toàn (tổng số dư + cược đang
chờ = tổng xu khởi tạo). Priority: Must. Nguồn: INPUT 2026-12-24. Liên quan: R3, R5, A1.

## 7. RT — Realtime và presence

**FR-RT-001** — *Event-driven.* WHEN một lệnh ghi lên xới commit thành công, the system SHALL tăng
`version` của xới và phát snapshot công khai lên kênh realtime của xới.
Priority: Must. Nguồn: DOC §7.2, §9.4. Liên quan: R11.

**FR-RT-002** — *Ubiquitous.* The system SHALL chỉ áp snapshot broadcast có chữ ký hợp lệ của server
(ECDSA P-256) và có `version` lớn hơn hoặc bằng bản client đang giữ (bằng nhau: cập nhật presence/serverTime);
snapshot cũ hơn bị bỏ qua. Lệnh không đổi trạng thái (join lại, cược trùng, khoá lại, lắc trùng) không phát
broadcast. Priority: Must. Nguồn: DOC §7.2, review 2026-12-24. Liên quan: R11.

**FR-RT-003** — *State-driven.* WHILE realtime chưa cấu hình hoặc mất kết nối, the system SHALL lấy
snapshot bằng polling mỗi 2 giây; WHILE realtime kết nối, polling giãn ra 15 giây (heartbeat + lưới an toàn).
Priority: Must. Nguồn: [ASSUMED] — DOC §12.2 "mất mạng và kết nối lại không làm mất trạng thái". Liên quan: R11.

**FR-RT-004** — *Ubiquitous.* The system SHALL ghi heartbeat của player khi client lấy snapshot (tối đa một
lần ghi DB mỗi 10 giây/player) và coi player online nếu heartbeat trong 45 giây gần nhất.
Priority: Must. Nguồn: REQ-01 (P0), DOC §2.1 "trạng thái online/offline". Liên quan: BR-RT-001.

**FR-RT-005** — *Event-driven.* WHEN client mở lại trang, refresh hoặc kết nối lại, the system SHALL trả
snapshot hiện tại gồm số dư, cược của mình ở lượt đang mở và kết quả lượt gần nhất.
Priority: Must. Nguồn: REQ-11, DOC §12.2 "refresh không làm mất số dư". Liên quan: R2.

## 8. STAT — Xếp hạng, tổng kết, lịch sử

**FR-STAT-001** — *Ubiquitous.* The system SHALL hiển thị bảng xếp hạng xới theo số dư giảm dần (cùng số dư
→ ai join trước đứng trước), cập nhật theo snapshot. Priority: Must. Nguồn: REQ-05 (P0).

**FR-STAT-002** — *Event-driven.* WHEN xem thống kê một người trong xới, the system SHALL tính: số dư đầu,
số dư hiện tại, tổng cược, tổng nhận về (payout), tổng mất (cược thua), lãi/lỗ ròng, số lượt tham gia,
tỉ lệ lượt có ít nhất một cược thắng, lượt thắng lớn nhất (net theo lượt). Cược huỷ/hoàn không tính.
Priority: Must. Nguồn: DOC §3.3.

**FR-STAT-003** — *Event-driven.* WHEN mở tổng kết một xới, the system SHALL trả: ngày, trạng thái, số người,
số lượt đã lắc, xếp hạng theo lãi/lỗ ròng kèm chỉ số FR-STAT-002, top 3 cho podium, tổng xu khởi tạo, tổng
xu hiện tại, lãi/lỗ nhà cái, lịch sử chuyển host. Xới chưa kết thúc → tổng kết tạm tính, ghi rõ.
Priority: Must. Nguồn: DOC §4.3, §9.2 `GET /api/sessions/:id/summary`. Liên quan: A1, FR-STAT-006.

**FR-STAT-004** — *Ubiquitous.* The system SHALL gán danh hiệu vui trong tổng kết, mỗi danh hiệu tối đa
một người (hoà → ai join trước): 👑 Vua Bầu Cua (lãi ròng cao nhất, > 0), 🦈 Cá mập săn mồi (lượt thắng
lớn nhất, > 0), 🍀 Thần may mắn (tỉ lệ lượt thắng cao nhất, ≥ 3 lượt), 🤑 Đại gia xới làng (tổng cược cao
nhất), 💸 Người tài trợ cuộc vui (lỗ ròng nhiều nhất, < 0), 🥲 Thánh cúng xu (nhiều lượt trắng tay nhất —
mọi cược trong lượt đều thua, ≥ 1). Không đủ điều kiện → không gán. "Đại gia" không xếp theo số dư vì
mọi người cùng khởi điểm nên trùng Vua Bầu Cua.
Priority: Should. Nguồn: DOC §3.3, REQ-16. Liên quan: A14.

**FR-STAT-005** — *Ubiquitous.* The system SHALL liệt kê mọi xới đã có (ngày, trạng thái, số người, số lượt,
người dẫn đầu) mới nhất trước, mở được tổng kết từng xới; dữ liệu ngày cũ giữ nguyên.
Priority: Must. Nguồn: REQ-17, DOC §12.2 "dữ liệu ngày cũ vẫn xem được". Liên quan: A6.

**FR-STAT-006** — *Ubiquitous.* The system SHALL lưu và hiển thị lịch sử chuyển host của xới (từ ai, cho ai,
lý do, thời điểm). Priority: Should. Nguồn: REQ-12. Liên quan: R12.

## 9. UI — Giao diện

**FR-UI-001** — Trang `/dang-nhap`: logo Bầu Cua, ô "Tên của bạn" (gợi ý tên, nhớ tên lần trước) + ô "Mật khẩu
chung của team", nút "Vào xới ngay", dòng "Xu ảo — chơi cho vui". Lỗi hiển thị tại form. Priority: Must.
Nguồn: DOC §6.1, INPUT 2026-12-24.

**FR-UI-002** — Lobby có nút đổi avatar (hộp chọn trong danh sách có sẵn) và nút đăng xuất. Trang
`/chon-nhan-vat` bỏ (INPUT 2026-12-24). Priority: Must. Nguồn: DOC §6.2.

**FR-UI-003** — Trang `/` (lobby): thẻ xới hiện tại (ngày, trạng thái, số người, số lượt, host), nút theo
ngữ cảnh (Mở xới hôm nay / Bắt đầu / Vào bàn), danh sách người online, link tổng kết và lịch sử.
Priority: Must. Nguồn: DOC §13 màn 02, REQ-01.

**FR-UI-004** — Trang `/xoi` (bàn chơi): header (tên xới, ngày, trạng thái, lượt #), bàn 6 ô con vật hiển
thị tổng cược mỗi ô và cược của mình, bát + đĩa 3 xúc xắc ở giữa, vòng người chơi (avatar, nickname, số
dư, xu đặt lượt này, chấm online, 👑 host, viền sáng khi vừa đặt cược), thanh dưới gồm số dư + chọn chip
1/2/5/10 + huỷ cược, dải 10 kết quả gần nhất. Chạm ô con vật = đặt chip đang chọn.
Priority: Must. Nguồn: DOC §2.1, §2.2, §13 màn 03.

**FR-UI-005** — Bảng điều khiển host trên bàn chơi: Bắt đầu xới, Mở lượt, Khoá cược, Lắc, Chuyển host,
Kết thúc xới (hộp xác nhận). Player thường không thấy; nút "Nhận quyền host" chỉ hiện khi đủ điều kiện
FR-SESS-009. Priority: Must. Nguồn: DOC §5.

**FR-UI-006** — Hiệu ứng theo DOC §2.3, nhịp chậm (INPUT 2026-12-24: rung 3 s, hồi hộp "mở bát" 1,5 s, lật 1 s/viên): avatar bounce khi join, chip bay từ avatar vào ô, bàn tối + bát
rung khi lắc, lật lần lượt 3 mặt, ô thắng sáng lên, người thắng có coin + confetti, người thua hiện "−x"
nhẹ, podium ở tổng kết. Số dư hiển thị chỉ cập nhật sau khi lật xong. `prefers-reduced-motion` → bỏ
chuyển động, giữ thông tin. Priority: Must. Nguồn: DOC §2.3.

**FR-UI-007** — Âm thanh lắc, chip, thắng (sinh bằng Web Audio, không tải file) + nút bật/tắt, lưu lựa
chọn ở localStorage; mặc định bật sau tương tác đầu tiên. Priority: Should. Nguồn: REQ-08, REQ-09.

**FR-UI-008** — Mọi trang dùng được ở chiều rộng 360px trở lên, không cuộn ngang; vùng chạm ≥ 40px; bàn
chơi trên mobile: vòng người chơi thành dải cuộn ngang phía trên bàn. Priority: Must. Nguồn: REQ-10.

**FR-UI-009** — Bàn chơi có panel Xếp hạng (FR-STAT-001) và Lịch sử lượt (FR-ROUND-006); mobile mở dạng
sheet. Priority: Must. Nguồn: DOC §13 màn 04, REQ-04, REQ-05.

**FR-UI-010** — Trang `/tong-ket/[id]` (podium top 3, bảng xếp hạng với chỉ số, danh hiệu, tổng xu, nhà
cái, lịch sử host) và `/lich-su` (danh sách xới). Priority: Must. Nguồn: DOC §4.3, §13 màn 05.

**FR-UI-011** — Mọi trang sau đăng nhập có dòng "Xu ảo, chơi cho vui — không quy đổi tiền thật".
Priority: Must. Liên quan: R9.

**FR-UI-012** — Mỗi mã lỗi API có thông báo tiếng Việt thân thiện (ví dụ `INSUFFICIENT_BALANCE` → "Hết
xu rồi, cược nhỏ lại nhé"). Lỗi mạng → toast + tự thử lại snapshot. Priority: Must.

**FR-UI-013** — Bàn chơi điều khiển được bằng bàn phím (Tab tới ô con vật/chip, Enter đặt), kết quả lắc
đọc qua `aria-live`, tương phản chữ ≥ 4.5:1. Priority: Should. Liên quan: NFR-A11Y-001.

**FR-UI-014** — Sau mỗi lượt, bản tin trêu: mỗi người thua (kể cả nhà cái lỗ) một câu đùa có tên mình, người ăn đậm
nhất (≥ 10 xu) một câu khen; câu do server chọn tất định theo (lượt, người chơi) và gửi trong snapshot nên cả bàn
thấy giống nhau. Vừa lật bát → overlay hiện lần lượt từng câu; sau đó giữ bản gọn dưới bàn tới lượt sau. Câu đùa bạn
bè, không xúc phạm. Priority: Must. Nguồn: INPUT 2026-12-24.

## 10. SEC — Bảo mật

**FR-SEC-001** — Session cookie `bc_session`: HttpOnly, `Secure` ở production, `SameSite=Lax`, ký
HMAC-SHA256 bằng `SESSION_SECRET`, có hạn; chữ ký sai/hết hạn → coi như chưa đăng nhập. Priority: Must. Liên quan: R7, R10.

**FR-SEC-002** — Request ghi (POST/PATCH/DELETE) phải có `Origin` cùng host (hoặc `Sec-Fetch-Site:
same-origin`) và body JSON; sai → 403 `CSRF_REJECTED`. Priority: Must.

**FR-SEC-003** — Header bảo mật trên mọi response: CSP (connect-src gồm Supabase), `frame-ancestors
'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`. Priority: Must.

**FR-SEC-004** — Mật khẩu chung và PIN lưu dạng hash scrypt có salt; so sánh constant-time.
Priority: Must. Liên quan: R10.

**FR-SEC-005** — Nickname chỉ render dạng text, không HTML; chuẩn hoá Unicode NFC. Priority: Must.

**FR-SEC-006** — Supabase service key và mọi secret chỉ có ở server; bundle client chỉ chứa Supabase URL +
anon key. Priority: Must. Liên quan: R10, R11.

## 11. OPS — Vận hành

**FR-OPS-001** — CI chạy lint, typecheck, unit, integration (Postgres service), golden, build, e2e cho mỗi
PR/push `main`. Priority: Must.

**FR-OPS-002** — `GET /api/health` trả 200 khi DB truy vấn được, 503 nếu không; không cần đăng nhập, không
lộ chi tiết lỗi. Priority: Must.

**FR-OPS-003** — Schema quản lý bằng migration; deploy chạy migration trước khi phục vụ. Priority: Must.

**FR-OPS-004** — PostgreSQL local qua Docker cho dev/test, tách DB test/e2e. Priority: Must.

**FR-OPS-005** — Log JSON có cấu trúc (event, result, id) cho thao tác quản trị xới (R12) và lỗi; không ghi
mật khẩu, PIN, cookie, header Authorization. Priority: Must. Liên quan: R10, R12.

**FR-OPS-006** — Script `hash-password` sinh hash scrypt cho mật khẩu chung để đặt vào env. Priority: Must.

## Business rule

| ID | Rule | Giá trị | Nguồn |
|---|---|---|---|
| BR-BET-001 | Mức chip hợp lệ | {1, 2, 5, 10} | DOC §2.2 |
| BR-BET-002 | Trần cược một người một lượt | 30 (env `MAX_BET_PER_ROUND`) | DOC §2.2, A2 |
| BR-LEDG-001 | Trả thưởng một cược | `match > 0 ? amount × (match + 1) : 0` (net = `amount × match`, thua mất `amount`) | DOC §3.1 bảng chính, A15 |
| BR-SESS-001 | Số dư khởi tạo mỗi xới | 100 xu (env `STARTING_BALANCE`) | DOC §3.2 |
| BR-SESS-002 | Số xới mỗi ngày | 1 (theo `Asia/Ho_Chi_Minh`) | DOC §4.2 |
| BR-SESS-003 | Hạn thao tác của chủ xới | 120 giây (env `HOST_IDLE_SECONDS`) rồi tự chuyển | INPUT 2026-12-24, A10 |
| BR-ROUND-001 | Nhịp lượt | mở cược ≥ 10 s, giữ kết quả ≥ 12 s (env `MIN_BETTING_SECONDS`, `RESULT_HOLD_SECONDS`) | INPUT 2026-12-24 |
| BR-RT-001 | Ngưỡng online | heartbeat ≤ 45 giây | [ASSUMED] |

## Mâu thuẫn nguồn đã gỡ

| # | Nguồn A | Nguồn B | Chọn | Lý do |
|---|---|---|---|---|
| 1 | DOC §3.1: thắng nhận `bet × match` từ đâu không nói; ví dụ một lượt cộng ra +30 | DOC §4.3: "tổng xu luôn bằng tổng khởi tạo, game không tạo hoặc tiêu huỷ xu" | **Chủ xới là nhà cái thật** (INPUT 2026-12-24, thay nhà cái ảo ban đầu): xu chỉ đổi tay giữa người chơi và chủ xới, tổng bảo toàn | INPUT mới nhất; khớp cả §3.1 lẫn §4.3 |
| 2 | DOC §10.2: trạng thái `ROLLING`, `RESULT` riêng; §9.3 có `POST /roll` và `POST /settle` | DOC §7.3: lưu kết quả trước settlement, settlement đúng một lần | Một lệnh lắc = sinh xúc xắc + lưu + settlement trong một transaction (A9) | Không có lượt kẹt ở `RESULT`; ROLLING/RESULT thành pha animation |
| 3 | DOC §9.3 `PATCH /api/bets/:id` điều chỉnh cược | DOC §2.2 bước 4 "thay đổi hoặc huỷ cược trước khi khoá" | Huỷ (theo con vật hoặc tất cả) rồi đặt lại; không có PATCH | Cược là chip rời; sửa amount không thuộc mức chip nào |
| 4 | DOC §4.2 quy định 5: người mới cược từ lượt tiếp theo | DOC §14: để chủ dự án chọn | Cược ngay nếu lượt đang `BETTING` (A3) | Lượt chưa lắc, không ảnh hưởng công bằng |
| 5 | Yêu cầu gốc (DOC trang 1): "cược các mức 1, 2, 5, tối đa 10 đồng" | DOC §2.2: trần lượt đề xuất 30 | Chip tối đa 10, trần lượt 30 (A2) | "Tối đa 10" gắn với danh sách mức chip |
| 6 | DOC §8 `players.nickname UNIQUE` | DOC §8 ghi chú: unique theo session nếu muốn tái sử dụng | Unique toàn cục, không phân biệt hoa thường (A7) | Nhân vật giữ lịch sử qua các ngày |
| 7 | DOC §4.2 trạng thái `ARCHIVED` | DOC §14 "lưu toàn bộ lịch sử" | Không dùng `ARCHIVED` ở MVP | `FINISHED` đã bất biến; không có thao tác lưu trữ riêng |
| 8 | DOC §3.1 công thức `NetProfit = Bet × Match − Bet` và 2 dòng ví dụ (Bố Già 10 Cá ra 2 Cá → +10; Sếp Tổng 10 Bầu ra 3 Bầu → +20) | DOC §3.1 bảng "đặt 10 xu vào Cá" (1 Cá +10, 2 Cá +20, 3 Cá +30), câu "1 mặt trùng được hoàn tiền cược và thêm phần thưởng bằng tiền cược", dòng ví dụ Dev Ế (5 Cua ra 1 Cua → +5) | Net = `Bet × Match` (payout = `Bet × (Match + 1)`) — A15 | Khớp luật Bầu Cua truyền thống, bảng chính và câu giải thích; công thức DOC cho 1 mặt trùng net 0 (không thắng gì) là sai luật |
| 9 | DOC §6.1: một tên đăng nhập + mật khẩu chung cho cả team, chọn nickname ở bước sau | INPUT 2026-12-24: "tên đăng nhập mỗi người tự nghĩ, chỉ kiểm tra password, dùng tên đăng nhập là id của user" | Tên đăng nhập riêng = định danh người chơi; chỉ kiểm mật khẩu chung; bỏ PIN và màn chọn nhân vật | INPUT mới hơn thắng |

## Depth Enforcement Pass

| Bước | Kết quả |
|---|---|
| 1. Đếm FR theo module | AUTH 5 · PLAY 4 (+1 Won't) · SESS 9 · ROUND 6 · BET 7 · LEDG 6 · RT 5 · STAT 6 · UI 13 · SEC 6 · OPS 6 = 74 FR; 7 BR |
| 2. Truy nguồn | 3 FR có nguồn `[ASSUMED]` (FR-AUTH-004, FR-LEDG-005, FR-RT-003); không FR nào bịa ngoài DOC/INPUT |
| 3. Phủ ngược | REQ-01→FR-RT-004/UI-003 · REQ-04/07→FR-ROUND-006 · REQ-05→FR-STAT-001 · REQ-08/09→FR-UI-007 · REQ-10→FR-UI-008 · REQ-11→FR-RT-005 · REQ-12→FR-STAT-006 · REQ-13→FR-BET-004 · REQ-14→FR-SESS-008 · REQ-15→FR-ROUND-003 · REQ-16→FR-STAT-004 · REQ-17→FR-STAT-005. REQ-02 chat, REQ-03 emoji, REQ-06 xếp hạng toàn thời gian, Lucky Streak… → OVERVIEW §3 OUT |
| 4. Failure path | Mã lỗi cho mọi nhánh từ chối của cược/lượt/xới; race cược song song (FR-BET-006), khoá ∥ cược (FR-BET-007), lắc trùng (FR-ROUND-004), tạo xới đồng thời (FR-SESS-002), host mất kết nối (FR-SESS-009), xới qua nửa đêm (FR-SESS-001) |
| 5. NFR đo được | NON_FUNCTIONAL.md: mọi NFR có metric + cách đo |
| 6. Phủ non-negotiable | R1→FR-ROUND-003 · R2→FR-BET-001, FR-RT-005 · R3→FR-LEDG-001/002/004 · R4→FR-BET-002/003/006 · R5→FR-ROUND-004, FR-LEDG-003 · R6→FR-BET-004 · R7→FR-AUTH-005, FR-SESS-003/006 · R8→FR-SESS-001/008 · R9→FR-UI-011 · R10→FR-SEC-004/006 · R11→FR-RT-001..003 · R12→FR-OPS-005, FR-STAT-006 |
