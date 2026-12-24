# INPUT — yêu cầu nhận qua hội thoại

Append-only. Mỗi lần chủ dự án đưa yêu cầu qua hội thoại, thêm một mục mới ở cuối file và dán
**nguyên văn** — không diễn giải, không sửa chính tả, không gộp với mục cũ. FR trích nguồn bằng
`INPUT <YYYY-MM-DD>`. Mục sau mâu thuẫn mục trước thì mục sau thắng.

## 2026-12-24 — triển khai web game Bầu Cua thành repo riêng theo tài liệu thiết kế

> Ngữ cảnh: yêu cầu đưa ở phiên làm việc của repo tarot-platform; tài liệu được chép sang
> `docs/Thiết kế game Bầu Cua.pdf` của repo này. Nguyên văn yêu cầu gốc của chủ dự án nằm ở trang 1
> của tài liệu (mục "You said").

tiếp tục triển khai repo riêng với web game bầu cua
docs/Thiết kế game Bầu Cua.pdf

## 2026-12-24 — uỷ quyền tự quyết các điểm chờ duyệt; deploy lên Vercel

> Ngữ cảnh: trả lời 5 điểm cần quyết sau pipeline (A15 luật trả thưởng, A1 nhà cái ảo, push GitHub, hạ tầng,
> ngoại lệ E1).

1. các phần cần tôi quyết tự suggestion luôn
2. deploy lên vercel

## 2026-12-24 — đổi mật khẩu chung production

> Mật khẩu được che theo R10 (repo public); giá trị thật chỉ nằm ở env `SHARED_LOGIN_PASSWORD_HASH` (dạng hash).

đổi password cho tôi thành "[đã che — R10]"

## 2026-12-24 — tên đăng nhập do mỗi người tự đặt, chỉ kiểm mật khẩu, tên là định danh người chơi

tên đăng nhập mỗi người tự nghĩ, chỉ kiểm tra password, và dùng tên đăng nhập là id của user luôn

## 2026-12-24 — chủ xới là nhà cái thật; tự chuyển chủ xới khi hết xu hoặc 2 phút không thao tác

kiểm tra lại,
- người chơi nào bấm start xới thì sẽ làm chủ xới, phải dùng xu của mình trả người thắng và được ăn của người thua
- chủ xới được quyền gán lại chủ xới cho thành viên khác, hoặc khi về 0 xu sẽ tự chuyển cho người đang nhiều xu nhất trong xới
- việc lắc là chủ xới tự ấn hay đang tự động -> cần chủ xới làm thủ công, hoặc nếu sau 2 phút không thao tác sẽ chuyển cho chủ xới khác (người đang có xu cao nhất)
=> đã đáp ứng được 3 yêu cầu này chưa, cần hoàn thiện

## 2026-12-24 — chơi chậm lại mỗi lượt; câu trêu người thua cả team cùng thấy

hiện tại mỗi lượt lắc chơi rất nhanh, chưa có hiệu ứng cảm xúc hài hước cho team
- cần sửa để trải nghiệm chơi chậm lại mỗi lượt
- có các câu đùa trêu cho mỗi người chơi bị thua ở lượt đó, cả team đều nhìn thấy text này

## 2026-12-24 — chủ xới mời thành viên hết xu ra khỏi xới

và bổ sung thêm tính năng chủ xới có thể kích các thành viên 0 xu
