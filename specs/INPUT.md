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
