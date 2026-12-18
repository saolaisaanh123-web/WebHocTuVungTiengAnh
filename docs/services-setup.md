# Hướng dẫn thiết lập đồng bộ với Supabase Free

Chỉ dùng **Supabase Free** (không bật gói Pro hay yêu cầu thẻ thanh toán). Học, hội thoại, kiểm tra cấu trúc viết tại máy và xuất/nhập JSON hoạt động hoàn toàn không cần Supabase. Chưa có project thật được cấu hình sẵn trong repo — không tuyên bố đã kiểm chứng auth/RLS/hai thiết bị thật khi chưa tự cấu hình.

## Thiết lập một lần trên Supabase Dashboard

1. Tạo project **Free** tại Supabase; giữ mật khẩu database ở nơi riêng. Chạy toàn bộ [supabase/schema.sql](../supabase/schema.sql) trong SQL Editor.
2. Trong **Project Settings**, lấy Project URL (`https://PROJECT.supabase.co`) và **publishable / legacy anon key** (tuyệt đối không dùng `service_role`, `sb_secret_` hoặc mật khẩu database).
3. Trong **Authentication → URL Configuration**, đặt Site URL và Redirect URL khớp đúng đường dẫn con và dấu `/` cuối:
   - Production: `https://saolaisaanh123-web.github.io/WebHocTuVungTiengAnh/`
   - Cục bộ: `http://localhost:5173/`
   - Không mở wildcard cho mọi domain.
4. Trong **Authentication → Users**, tự tạo/mời tài khoản email cá nhân, sau đó **tắt cho phép đăng ký công khai (Signups)** để tránh người lạ dùng hạn mức Free. Bật Email provider; nếu dùng mã OTP, đảm bảo template Magic Link có `{{ .Token }}`.
5. *(Tùy chọn)* Bật Google OAuth: tạo OAuth client miễn phí với callback `https://PROJECT.supabase.co/auth/v1/callback`, chỉ nhập client secret tại dashboard Supabase.
6. Trên mỗi thiết bị, mở **Cài đặt → Đồng bộ → Cấu hình** và nhập cùng URL/public key (hoặc điền `.env` cục bộ khi build qua `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`).
7. **Xuất JSON dự phòng trước**, đăng nhập, kiểm tra đúng email rồi bấm **Liên kết và hợp nhất dữ liệu của tôi**. Đăng xuất khi dùng máy công cộng.

## Kiểm tra thủ công sau khi cấu hình

- Đăng nhập hai trình duyệt/thiết bị cùng tài khoản, học offline các từ khác nhau rồi nối mạng để kiểm tra hợp nhất lịch sử và lịch ôn.
- Sửa cùng một nghĩa trên hai thiết bị để kiểm tra luồng tải hai bản JSON dự phòng và chọn giải quyết xung đột.
- Thử đọc dữ liệu tài khoản A bằng tài khoản B qua REST (phải bị RLS chặn).
- Đăng xuất giữa lúc đang đồng bộ và thử mất mạng/hết hạn JWT để xác nhận dữ liệu cục bộ không bị xóa.
