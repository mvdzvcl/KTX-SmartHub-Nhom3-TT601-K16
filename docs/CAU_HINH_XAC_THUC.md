# Cấu hình đăng nhập KTX SmartHub

Bạn có thể bật từng dịch vụ độc lập. Chỉ dùng khóa công khai trong biến VITE_. Không đưa mật khẩu SMTP, API key Resend, Google client secret hoặc Turnstile secret vào mã nguồn, GitHub Pages hay tin nhắn.

## 1. Đặt URL cho Supabase Auth

Trong [URL Configuration](https://supabase.com/dashboard/project/ggpgslyjadrpofyhtrfk/auth/url-configuration), đặt Site URL bằng địa chỉ web bên dưới. Thêm cả hai dòng vào Redirect URLs nếu chạy thử tại máy.

- `https://ktxsmarthub.id.vn/`
- `https://mvdzvcl.github.io/KTX-SmartHub-Nhom3-TT601-K16/` (địa chỉ cũ)
- `http://localhost:5173/`

Địa chỉ GitHub Pages gốc được triển khai từ nhánh gh-pages của kho chính với VITE_BASE_PATH=/KTX-SmartHub-Nhom3-TT601-K16/. Tên miền riêng được triển khai từ kho ktx-smarthub-domain với VITE_BASE_PATH=/ và tệp CNAME chứa ktxsmarthub.id.vn. Cả hai bản build cần VITE_TURNSTILE_SITE_KEY. Kiểm tra link trong email dẫn tới đúng thư mục dự án.

## 2. Gửi thư qua Resend

1. Thêm tên miền bạn quản lý vào [Resend Domains](https://resend.com/domains), thêm bản ghi DNS theo hướng dẫn và chờ Verified. Bạn không quản lý DNS của github.io nên cần tên miền riêng để gửi thư.
2. Tạo [API key](https://resend.com/api-keys) chỉ có quyền gửi cho tên miền đó.
3. Bật Custom SMTP trong [Supabase SMTP](https://supabase.com/dashboard/project/ggpgslyjadrpofyhtrfk/auth/smtp) và lưu các giá trị sau.

| Trường | Giá trị |
|---|---|
| Sender email | Địa chỉ thuộc tên miền đã xác minh |
| Sender name | KTX SmartHub |
| Host | smtp.resend.com |
| Port | 465 |
| Username | resend |
| Password | API key Resend |

Giữ xác nhận email khi đăng ký. Kiểm tra Rate Limits trong Authentication và điều chỉnh theo hạn mức gói Resend. Thử đăng ký, gửi lại thư và quên mật khẩu với hộp thư bạn kiểm soát. Đối chiếu Auth Logs với Resend Logs nếu thư chưa đến. Thời gian chờ 60 giây trên web chỉ hạn chế thao tác lặp, máy chủ vẫn có thể trả 429.

[Tài liệu Resend SMTP](https://resend.com/docs/send-with-supabase-smtp)

## 3. Đăng nhập Google

Trong [Google Auth Platform](https://console.cloud.google.com/auth/overview), thiết lập Branding, Audience và thêm tài khoản thử nghiệm nếu ở chế độ Testing. Tạo OAuth client loại Web application.

- Authorized JavaScript origins gồm `https://ktxsmarthub.id.vn`, `https://mvdzvcl.github.io` và `http://localhost:5173` khi phát triển.
- Authorized redirect URI là `https://ggpgslyjadrpofyhtrfk.supabase.co/auth/v1/callback`.

Mở [Providers](https://supabase.com/dashboard/project/ggpgslyjadrpofyhtrfk/auth/providers), chọn Google, nhập Client ID và Client secret, bật và lưu. Tải lại trang đăng nhập của bản web chung để thấy nút Google. Kiểm tra đăng xuất và đăng nhập lại. Khi mở cho mọi người, kiểm tra trạng thái xuất bản ứng dụng Google.

Tài khoản Google mới không tự nhận quyền quản trị hoặc hồ sơ sinh viên. Ban quản lý cần xác minh danh tính và liên kết UID trong Authentication → Users với students.auth_user_id của đúng sinh viên.

[Tài liệu Supabase Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google)

## 4. Bật Cloudflare Turnstile sau cùng

1. Tạo widget Managed trong [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile). Thêm hostname `ktxsmarthub.id.vn`, `mvdzvcl.github.io` và `localhost` nếu thử tại máy.
2. Thêm `VITE_TURNSTILE_SITE_KEY=khóa_công_khai` vào .env.local và môi trường chạy npm run build. Khởi động lại Vite hoặc build và đưa bản mới lên Pages. Nếu dùng CI, truyền biến vào bước build.
3. Kiểm tra widget hiện trên đăng nhập, đăng ký và quên mật khẩu. Cập nhật mọi ứng dụng khác dùng chung Supabase Auth trước khi bật bắt buộc.
4. Trong Supabase Authentication → Bot and Abuse Protection, chọn Turnstile, nhập secret và bật CAPTCHA. Thử đăng nhập bằng mật khẩu, đăng ký, gửi lại thư và khôi phục mật khẩu. Nếu widget lỗi làm gián đoạn đăng nhập, tắt yêu cầu CAPTCHA ở Supabase trước khi gỡ site key và build lại.

CAPTCHA này áp dụng cho Supabase Auth. Các biểu mẫu ghi trực tiếp vào cơ sở dữ liệu cần cơ chế bảo vệ riêng.

[Supabase CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) · [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)

## Theo dõi

Trong bảng điều khiển quản trị, mở Supabase và chọn Kiểm tra kết nối. Thời gian phản hồi đo một lần đọc danh mục phòng từ trình duyệt. Xem CPU, kết nối và tài nguyên thực tế trong [Supabase Dashboard](https://supabase.com/dashboard/project/ggpgslyjadrpofyhtrfk). Khi thay đổi API Max Rows, giữ tối thiểu 500 để phù hợp kích thước trang dữ liệu.
