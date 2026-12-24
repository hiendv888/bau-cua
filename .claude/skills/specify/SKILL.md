---
name: specify
description: "Phase 1 — biến yêu cầu của chủ dự án (docs/* hoặc yêu cầu gửi trong hội thoại) thành SRS có cấu trúc trong specs/: OVERVIEW, FUNCTIONAL (EARS + Given/When/Then), NON_FUNCTIONAL, TECHNICAL, BOUNDARIES; chốt non-negotiable R1–R12 và module code đang ở trạng thái [ĐỀ XUẤT]. Dùng khi user đưa yêu cầu game Bầu Cua, nói 'viết spec', 'specify', 'bắt đầu từ yêu cầu', hoặc khi specs/ còn rỗng."
user-invocable: true
disable-model-invocation: true
argument-hint: "[--module=ROUND|BET|LEDG|...] [--revise]"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write, AskUserQuestion
---

# Phase 1: SPECIFY

<HARD-GATE>
KHÔNG được gọi `/plan`, scaffold project, cài dependency hay viết bất kỳ dòng code game nào cho đến
khi TẤT CẢ điều kiện sau đúng:
1. 5 file spec lõi tồn tại VÀ đã populate (không còn placeholder `<...>` của template)
2. Mọi FR dùng một trong 5 EARS pattern + có acceptance criteria Given/When/Then
3. Depth Enforcement Pass đã chạy và ghi kết quả
4. Không còn `[NEEDS CLARIFICATION]`
5. Non-negotiable và module code đã được chủ dự án xác nhận; `CLAUDE.md` không còn nhãn `[ĐỀ XUẤT]`
   ở hai mục đó
Áp dụng cả khi yêu cầu "đơn giản". Spec skeleton là nguyên nhân rework số 1.
</HARD-GATE>

## Bước 0 — Thu nhận nguồn

Hai loại nguồn, đọc cả hai nếu có:

| Nguồn | Cách đọc |
|---|---|
| `docs/*.pdf` | `pdftotext -layout "$f" "$TMP/$(basename "${f%.*}").txt"`; không có `pdftotext` thì Read với `pages` |
| `docs/*.docx` | `pandoc -t gfm "$f" -o "$TMP/....md"` |
| `docs/*.md`, ảnh, bảng tính | Read trực tiếp |
| Yêu cầu gửi trong hội thoại | **ghi nguyên văn** vào `specs/INPUT.md` trước, rồi mới phân tích |

`$TMP` là scratchpad của phiên, không phải `docs/` (read-only).

`specs/INPUT.md` là append-only: mỗi lần nhận yêu cầu thêm một mục `## <YYYY-MM-DD> — <tóm tắt 1 dòng>`
và dán nguyên văn bên dưới. Không diễn giải, không sửa chính tả, không gộp với mục cũ — đây là bằng
chứng cho câu "nguồn: INPUT 2026-12-24" trong FR. Mục sau mâu thuẫn mục trước thì mục sau thắng.

## Bước 1 — Vòng làm rõ (bắt buộc khi nguồn mỏng hoặc tự mâu thuẫn)

Tài liệu thiết kế game thường mô tả cùng một luật bằng nhiều cách (bảng ví dụ, công thức, ví dụ một
lượt) — đối chiếu từng con số trước khi viết FR. Câu nào nguồn chưa trả lời, hoặc trả lời hai cách khác
nhau, thì hỏi chủ dự án (AskUserQuestion, gom tối đa 4 câu một lượt, mỗi câu có phương án đề xuất):

1. **Luật trả thưởng** — khớp k mặt (k = 0..3) thì người chơi nhận về bao nhiêu, có hoàn tiền cược
   không; lãi/lỗ ròng tính thế nào. Đây là contract của golden test — một con số sai là sai mọi lượt.
2. **Luật cược** — mệnh giá hợp lệ, trần tổng cược một người một lượt, cược nhiều con cùng lượt, sửa/huỷ
   cược trước khi khoá, hết xu thì làm gì (xem, chờ ngày mới).
3. **Xới theo ngày** — ai tạo xới, ranh giới ngày (`Asia/Ho_Chi_Minh`), xới `FINISHED` có mở lại trong
   ngày không, người vào giữa xới có 100 xu không, lượt đang mở lúc qua ngày xử lý sao.
4. **Host** — host đầu tiên là ai, chuyển host thế nào, host offline thì sao (host dự phòng hay chờ),
   host có được cược không.
5. **Đăng nhập** — mật khẩu chung đổi thế nào và ai giữ, PIN cá nhân tuỳ chọn hay bắt buộc, chống giả
   danh nickname, cookie sống bao lâu.
6. **Realtime** — số người chơi đồng thời, độ trễ chấp nhận được, hành vi khi mất kết nối.
7. **Stack và hạ tầng** — tài liệu có đề xuất stack thì xác nhận lại; ai tạo project hạ tầng và chịu
   chi phí.
8. **Non-negotiable** — xác nhận/sửa/bỏ từng rule R1–R12 trong `CLAUDE.md`.

Chủ dự án chưa trả lời được một câu → ghi `[ASSUMED]` kèm giả định và lý do, liệt kê ở
`specs/OVERVIEW.md §9 Giả định chờ xác nhận`. Tự quyết là được; tự quyết im lặng thì không.

## Sản phẩm

Template ở `templates/` cùng thư mục skill này — copy rồi điền, không tự chế cấu trúc khác.

| File | Nội dung |
|---|---|
| `specs/OVERVIEW.md` | vấn đề, sản phẩm, scope IN/OUT, actor, module map, glossary (xới, lượt, cược, xu ảo, ledger, settlement, host, snapshot…), context diagram, giả định chờ xác nhận |
| `specs/FUNCTIONAL.md` | `FR-{MODULE}-{NNN}` theo EARS + Given/When/Then, nhóm theo module; luật trả thưởng thành `BR-*`; cuối file: mâu thuẫn nguồn đã gỡ + kết quả Depth Enforcement |
| `specs/NON_FUNCTIONAL.md` | `NFR-{TYPE}-{NNN}` có metric + cách đo |
| `specs/TECHNICAL.md` | stack (hoặc `[DECISION NEEDED]`), **§Lệnh chuẩn**, §Golden test, môi trường, tích hợp bên ngoài |
| `specs/BOUNDARIES.md` | R1–R12 thành NEVER/ALWAYS/ASK, **§Boundary scan**, scope OUT kỹ thuật |
| `specs/features/{module}.md` | cho module phức tạp: thường là `ROUND`, `BET`, `LEDG` |

`§Lệnh chuẩn` và `§Boundary scan` là hai bảng mà `/verify`, `/pipeline`, `/resume` đọc trực tiếp.
Stack chưa chốt thì để ô lệnh là `TBD — chốt ở /plan`, không bịa lệnh.

## Bản đồ module → FR prefix

Danh sách đề xuất ở `CLAUDE.md §Module code`. Chốt với chủ dự án rồi ghi vào `specs/OVERVIEW.md
§5 Module`, ghi rõ module ngoài scope (`CHAT` v1.1, `PAY` không bao giờ — R9). Sau đó cập nhật `CLAUDE.md`.

## Quy tắc viết FR

- 1 trong 5 EARS pattern (Ubiquitous, Event-driven, State-driven, Optional, Unwanted). `SHALL` chỉ ở
  mệnh đề hệ quả.
- Given/When/Then tách riêng khỏi câu EARS. Atomic: một FR = một hành vi kiểm thử được.
- Priority: `Must` | `Should` | `Could` | `Won't`. Nguồn: `docs/<file> §N` hoặc `INPUT <ngày>`.
- Điểm chưa rõ → `[NEEDS CLARIFICATION]` + 2–3 phương án, giải quyết trước cổng.
- Luật trả thưởng, mệnh giá, trần cược viết thành `BR-{MODULE}-{NNN}` có bảng ví dụ số cụ thể — bảng đó
  là nguồn của golden case.

Ví dụ đúng cho domain này:

> **FR-ROUND-004** — *Event-driven.* WHEN host yêu cầu lắc cho lượt đang `LOCKED`, the system SHALL
> sinh 3 mặt xúc xắc bằng CSPRNG phía server, ghi kết quả vào lượt, trả thưởng mọi cược của lượt theo
> BR-LEDG-001 và chuyển lượt sang `SETTLED` trong cùng một transaction.
> *Given* lượt `LOCKED` có 3 cược của 2 người chơi, *When* host gửi yêu cầu lắc kèm trường `dice` tự
> chọn, rồi gửi lại đúng yêu cầu đó lần hai, *Then* trường `dice` của client bị bỏ qua, cả hai response
> trả cùng một bộ 3 mặt, `coin_transactions` có đúng một dòng trả thưởng cho mỗi cược trúng, và lượt ở
> `SETTLED`.
> Priority: Must. Nguồn: docs/Thiết kế game Bầu Cua.pdf §3.1, §9.3. Liên quan: R1, R5.

## NFR bắt buộc có metric

Không chấp nhận "phải nhanh", "phải mượt". Ví dụ mức đo (con số thật chốt với chủ dự án):

- `NFR-PERF-*` — đặt cược < 300ms p95; kết quả lượt tới mọi client < 1s p95 sau commit qua realtime,
  ≤ chu kỳ polling khi mất realtime; animation 60fps trên mobile tầm trung; LCP < 2.5s p75 mobile 4G.
- `NFR-REL-*` — 0 settlement chạy hai lần trên test race 100 vòng; 0 cược trùng khi retry cùng key;
  chơi tiếp được khi realtime rớt (polling).
- `NFR-DATA-*` — `balance - SUM(ledger)` = 0 cho mọi `session_players` (query đối soát chạy được);
  số dư âm = 0; lịch sử các ngày giữ ≥ N ngày.
- `NFR-SEC-*` — rate limit đăng nhập chung (N lần/phút/IP); cookie `HttpOnly`/`Secure`/`SameSite`;
  0 secret trong log và bundle client (đo bằng scan).
- `NFR-A11Y-*` — WCAG 2.1 AA cho bàn chơi; cược được bằng bàn phím; tôn trọng
  `prefers-reduced-motion`; âm thanh tắt được và mặc định không tự phát.
- `NFR-COMPAT-*` — chơi được ở viewport 360px; trình duyệt mobile phổ biến hai bản gần nhất.

## Depth Enforcement Pass (bắt buộc — chống spec skeleton)

Sau khi sinh xong, tự review đối kháng, ghi kết quả vào cuối `FUNCTIONAL.md`:

1. **Đếm.** Mỗi module trong scope ≥ 3 FR. Module chạm số dư (`BET`, `LEDG`, `ROUND`) ít FR hơn module
   giao diện là dấu hiệu thiếu.
2. **Truy nguồn.** Mỗi FR chỉ tới một đoạn cụ thể trong `docs/` hoặc `INPUT`. Không truy được =
   FR bịa → xoá hoặc đánh `[ASSUMED]`.
3. **Phủ ngược.** Duyệt từng đoạn nguồn: đoạn nào không map vào FR nào thì bổ sung FR hoặc ghi vào
   scope OUT có lý do.
4. **Failure path.** Mỗi FR happy path có FR cho nhánh lỗi liên quan: cược khi lượt không `BETTING`,
   mệnh giá sai, vượt trần, vượt số dư, request trùng, lắc trùng, player thường gọi API host, cookie
   sai chữ ký hoặc hết hạn, sai mật khẩu chung + rate limit, xới `FINISHED`, host offline, mất
   realtime, qua ngày khi lượt đang mở.
5. **Đo được.** Mọi NFR có con số + cách đo.
6. **Phủ non-negotiable.** R1–R12 (bản đã chốt) mỗi rule truy ra ≥ 1 FR/NFR và ≥ 1 dòng trong
   `BOUNDARIES.md`. Rule không xuất hiện trong spec sẽ không xuất hiện trong code.

## Anti-Patterns

- **FR "người chơi đặt cược và nhận thưởng".** Đó là cả một luồng. Tách: kiểm mệnh giá/trần/số dư,
  trừ xu + ghi ledger, idempotency, khoá lượt, lắc, tính trả thưởng, ghi ledger thưởng, broadcast,
  cập nhật xếp hạng — mỗi bước fail theo cách riêng.
- **Gỡ mâu thuẫn luật trả thưởng im lặng.** Nguồn cho hai con số khác nhau cho cùng một kết quả lắc thì
  ghi vào "Mâu thuẫn nguồn đã gỡ", chọn có lý do, và `[ASSUMED]` cho tới khi chủ dự án xác nhận. Golden
  test viết trên lựa chọn im lặng sẽ xanh mà sai.
- **Lắc ở client cho khớp animation, hoặc "random cho vui".** Vi phạm R1 ngay từ spec; sau này không
  ai chứng minh được kết quả không bị chỉnh.
- **Bỏ race vì "chỉ chơi vui trong team".** Xu ảo không làm race biến mất; cả team cùng bấm cược trong
  ba giây cuối là kịch bản chính. Cược đồng thời, lắc trùng, cược sát lúc khoá — FR first-class.
- **Spec settlement chỉ có happy path.** Lắc trùng, host mất kết nối giữa lượt, huỷ lượt hoàn cược,
  kết thúc xới khi lượt còn mở — mỗi cái một FR.
- **Thêm nạp/rút, quy đổi, "phần thưởng thật cho người thắng".** R9 — đó là scope OUT, không phải FR
  để sau.
- **Tự chọn stack trong `/specify` khi nguồn không nói.** Ghi `[DECISION NEEDED]` trong TECHNICAL, để
  `/plan` đề xuất có lý do. Nguồn có đề xuất stack thì vẫn ghi lý do và phương án đã loại.
- **Sửa `specs/INPUT.md` cho khớp spec.** INPUT là bằng chứng nguồn; sửa nó là xoá dấu vết.
- **Giải quyết `[NEEDS CLARIFICATION]` bằng cách xoá nó.** Hoặc hỏi, hoặc `[ASSUMED]` kèm lý do.

## Output Checklist

- [ ] Yêu cầu qua hội thoại đã ghi nguyên văn vào `specs/INPUT.md`
- [ ] Vòng làm rõ đã chạy; câu chưa trả lời thành `[ASSUMED]` trong OVERVIEW
- [ ] Mọi con số của luật trả thưởng trong nguồn đã đối chiếu; mâu thuẫn ghi ở FUNCTIONAL
- [ ] 5 file lõi populated, không còn placeholder template
- [ ] Mọi FR: EARS + Given/When/Then + priority + nguồn
- [ ] Mọi NFR có metric + cách đo
- [ ] `TECHNICAL.md §Lệnh chuẩn` và `BOUNDARIES.md §Boundary scan` có mặt (ô `TBD` được phép)
- [ ] R1–R12 và module code đã chốt; `CLAUDE.md` bỏ nhãn `[ĐỀ XUẤT]` ở hai mục đó
- [ ] Depth Enforcement 6 bước đã chạy, kết quả ở cuối FUNCTIONAL.md
- [ ] Đã báo user: số FR/NFR theo module, danh sách `[ASSUMED]`, câu hỏi còn mở
