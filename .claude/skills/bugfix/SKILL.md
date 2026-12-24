---
name: bugfix
description: "Sửa bug Bầu Cua Team theo TDD: nhận bug report T-NNN, test đang fail, hoặc mô tả của người chơi/vận hành; phân loại tầng, viết regression test fail trước (bug luật trả thưởng tái hiện bằng golden case, bug ledger/settlement bằng integration DB thật có test race, bug quyền host bằng test hai player), chẩn nguyên nhân gốc, sửa code chứ không sửa test, chạy lại toàn bộ suite của tầng, ghi Resolution. Dùng khi user nói 'sửa bug', 'test đang fail', 'bị trừ xu hai lần', 'số dư sai', 'trả thưởng sai', 'người thường lắc được'."
user-invocable: true
disable-model-invocation: false
argument-hint: "[T-NNN | test-failure | <mô tả triệu chứng>]"
allowed-tools: Read, Grep, Glob, Bash, Edit, Write
---

# BUGFIX

<HARD-GATE>
1. Regression test phải **chạy fail** trước khi chạm dòng code sản xuất nào. Test xanh ngay từ đầu
   nghĩa là chưa tái hiện được bug — không phải bug đã hết. Ngoại lệ duy nhất: bug hạ tầng theo mục
   "Khi KHÔNG viết được regression test", và khi đó phần tách được vẫn phải đỏ trước.
2. Không sửa test để test xanh. Test sai thì sửa kèm lý do + FR/BR-ID viện dẫn, ghi vào bug report.
3. Bug luật trả thưởng phải tái hiện bằng **golden case**, không bằng mô tả. `expected.json` viết từ
   bảng ví dụ của `BR-*`, tính tay — không chép output của code đang hỏng.
4. Sau khi sửa: **toàn bộ** suite của tầng bị chạm phải xanh, không chỉ test vừa thêm.
5. Không nới hook, không sửa non-negotiable trong `CLAUDE.md`, không thêm loại trừ vào boundary scan.
</HARD-GATE>

Lệnh lấy từ `specs/TECHNICAL.md §Lệnh chuẩn` theo tên (`test-one`, `test`, `test-integration`, `golden`…).

## Đầu vào

| Đầu vào | Việc đầu tiên |
|---|---|
| `T-NNN` | đọc task/bug file toàn bộ + FR/BR nó `Implements:` + file nguồn nó chỉ tới |
| `test-failure` | chạy `test`, đọc assertion lệch, xác định test nào và từ commit nào |
| Mô tả người chơi/vận hành | **chưa đủ để sửa.** Thu bằng chứng: sessionId/roundId/betId/playerId, thời điểm, log (không credential), dòng ledger và trạng thái lượt trong DB |

"Số dư của tôi bị lệch" là triệu chứng, ánh xạ tới ít nhất năm nguyên nhân: double-click tạo hai cược
vì idempotency key sinh mới mỗi lần, settlement chạy hai lần khi host bấm lắc từ hai tab, cược lọt vào
sau khi khoá, hoàn cược khi huỷ lượt chạy hai lần (hoặc không chạy), hay chỉ là client hiển thị snapshot
cũ — số dư thật vẫn đúng. Sửa từ một câu kể là cách nhanh nhất để sửa nhầm tầng.

Chưa có bug report thì tạo `tasks/T-NNN.<slug>.md` (số = max hiện có + 1) theo schema của `/tasks`,
thêm dòng `Severity`, và thêm một dòng vào bảng `## Task` của `tasks/BACKLOG.md` đúng 7 cột. Bug
không có dòng backlog thì `session-start` không đếm, `/pipeline` không nhặt, `gate-stop` không giữ.

## Phân loại theo tầng — quyết định cách tái hiện

| Tầng | Dấu hiệu | Cách tái hiện |
|---|---|---|
| Luật cược / trả thưởng | net sai, lãi/lỗ nhà cái lệch, mệnh giá sai hay vượt trần vẫn lọt | golden case `input.json` + `expected.json`, hàm thuần |
| Ledger / settlement | trả thưởng hai lần, số dư ≠ tổng ledger, số dư âm, cược trùng | integration DB thật + test race song song |
| Vòng đời lượt / xới | cược lọt sau `LOCKED`, lượt kẹt `LOCKED`, xới `FINISHED` vẫn nhận cược, sai ngày xới | unit chuỗi transition + clock giả; integration cho điều kiện ở DB |
| Quyền host / actor | player thường lắc được, host cũ vẫn thao tác, giả danh qua cookie | integration hai player trên DB thật |
| Realtime / snapshot | client thấy trạng thái cũ, snapshot lộ field, mất kết nối không tự hồi phục | unit snapshot builder + test polling fallback |
| UI | hiển thị sai, animation dừng khác kết quả server, XSS từ nickname | component test; e2e Playwright hai browser context; payload XSS thành fixture |
| Hạ tầng | realtime rớt, cold start, connection pool cạn | phần tách được test bằng fake; phần còn lại xem mục dưới |

Chi tiết cơ chế từng tầng: [references/regression-tests-by-tier.md](references/regression-tests-by-tier.md).

## Severity — ghi trong thân bug report, không phải cột Priority

| Mức | Triệu chứng | `Priority` |
|---|---|---|
| **CRITICAL** | vi phạm R1–R12; số dư sai, trả thưởng hai lần, số dư âm; player thường làm được thao tác host hoặc giả danh người khác; secret lộ | `P0` |
| **MAJOR** | sai spec nhưng số dư vẫn đúng; thiếu nhánh lỗi; lượt kẹt mà host vẫn huỷ được | `P0` nếu chạm luồng TC01, ngược lại `P1` |
| **MINOR** | sai hiển thị, log thừa, thông báo lỗi chưa rõ | `P1`/`P2` |

Taxonomy này dùng chung với `/review` — không định nghĩa lại. Cột `Priority` chỉ nhận `P0|P1|P2`,
không bao giờ nhận `CRITICAL`: `/pipeline` quét cột đó tìm `P0`.

Trong nhóm CRITICAL: **sai số dư và lộ quyền xử lý trước lỗi hiển thị.** Hai hướng fix đều hợp lý thì
chọn hướng **fail closed**: từ chối thao tác và giữ nguyên ledger tốt hơn ghi một dòng đáng ngờ; huỷ
lượt và hoàn cược tốt hơn settlement không chắc chắn.

## Quy trình

1. **Định danh và phân loại.** Đọc/tạo bug report, xác định tầng + severity. Chỉ đặt dòng backlog về
   `IN_PROGRESS` sau khi chốt bug sẽ chạm code sản xuất, và trước khi chạm file đầu tiên. Rời skill mà
   không sửa code (vấn đề cấu hình, phía dịch vụ hạ tầng) ⇒ đưa dòng về `BLOCKED` kèm lý do hoặc
   `PENDING` trước khi bàn giao.
2. **Tái hiện (red).** Viết regression test đúng tầng. Chạy, xác nhận fail **đúng lý do** — không
   phải lỗi import hay fixture sai format.
3. **Chẩn nguyên nhân gốc.** Điểm gốc là **dòng đầu tiên hành vi lệch spec**, không phải nơi exception
   nổ. Ghi ba câu vào bug report trước khi sửa: spec nói gì (FR/BR-ID), code làm gì, vì sao lệch.
4. **Sửa code.** Tối thiểu, một mối quan tâm, không refactor kèm.
5. **Regression toàn bộ.** Test vừa thêm xanh → suite của tầng (`golden` cho luật, `test-integration`
   cho ledger/settlement/quyền) → `test` → `/verify`.
6. **Ghi Resolution**, cập nhật `tasks/BACKLOG.md`, commit một dòng mang `T-NNN` + `Implements: FR-...`.

Sau **3 lần** sửa mà regression test vẫn đỏ, hoặc mỗi lần sửa làm đỏ test khác: dừng. Chuyển dòng
backlog về `BLOCKED` kèm lý do → ghi `NEEDS_HUMAN_REVIEW` vào mục Notes của bug file (không vào cột
Status) → báo user. Tập Status là tập đóng `PENDING | IN_PROGRESS | DONE | BLOCKED`.

## Khi KHÔNG viết được regression test

Chỉ cho bug hạ tầng thật sự không tái hiện được trong test (realtime của nhà cung cấp chập chờn, giới
hạn tài nguyên production). Làm ba việc thay thế: (1) tách phần test được — timeout có đúng, polling có
tự bật, request retry có idempotent — và phần đó vẫn phải **đỏ trước**; (2) thêm metric/alert để lần
sau hệ thống tự phát hiện; (3) ghi vào bug report "không có regression test tự động", lý do, và điều
kiện đóng cụ thể (ví dụ: 0 lượt kẹt `LOCKED` > 2 phút trong 7 ngày).

## Resolution

Ghi vào cuối bug file:

```markdown
## Resolution
- Root cause: một câu + `file:line` nơi hành vi lệch spec lần đầu.
- Fix: đã đổi gì, vì sao chọn hướng này.
- Bằng chứng: test/golden case nào chứng minh.
- Regression: suite đã chạy + kết quả · /verify verdict.
- Dữ liệu đã hỏng: xới/lượt bị ảnh hưởng, số dòng ledger lệch, ai đối soát và bù thế nào.
- Không có regression test tự động? Lý do + điều kiện đóng.
```

Dòng "dữ liệu đã hỏng" bắt buộc với bug CRITICAL: sửa code chỉ chặn lỗi **tương lai**; số dư đã lệch
vẫn lệch tới khi có người bù. Bù bằng **dòng ledger mới** có audit, không UPDATE dòng cũ (R3); xới đã
`FINISHED` thì dừng hỏi chủ dự án trước khi chạm (R8). Trong `tasks/` chỉ ghi id (sessionId, roundId,
betId, playerId), mã lỗi, khoảng thời gian — không ghi mật khẩu, PIN, cookie.

## Anti-Patterns

- **Sửa công thức trả thưởng từ một ảnh chụp bàn chơi.** Không có golden case thì không có bằng chứng;
  công thức sẽ được vá theo trí nhớ và hồi quy ở ca khác (ví dụ 3 mặt trùng).
- **Sửa `expected.json` cho khớp output mới.** Đó là sửa test để test xanh, chỉ đổi tên gọi.
- **Fix cược trùng bằng cách disable nút sau khi bấm.** Retry mạng và hai tab vẫn gửi request thứ hai;
  cách đúng là idempotency key unique ở DB.
- **Fix số dư âm bằng cách kiểm số dư trước khi trừ.** Check-then-act vẫn race; cách đúng là update có
  điều kiện hoặc row lock, kèm CHECK `>= 0`.
- **Fix quyền host bằng cách ẩn nút ở frontend.** API vẫn nhận lệnh; quyền phải chặn ở server (R7).
- **UPDATE dòng ledger sai cho khớp số dư.** Xoá dấu vết của chính bug đang sửa (R3).
- **Bọc chỗ nổ exception bằng `try/catch` rồi trả 200.** Transaction đã rollback nhưng client tưởng cược
  thành công — lỗi hiện hình thành lỗi im lặng.
- **Đóng bug "đã cộng tay xu cho người chơi" khi chưa biết vì sao lệch.** Không biết nguyên nhân thì
  nó sẽ lặp lại ở lượt sau, với người khác.
